import { promises as fs } from 'node:fs';
import path from 'node:path';
import { findPattern, PATTERNS } from '@/data/patterns';
import { encodePattern, uid } from '@/lib/bead-core';
import { GITHUB_CONFIG } from '@/lib/config';
import type { Bead, CommunityDoc, CommunityResponse } from '@/lib/community-types';
import { emptyDoc } from '@/lib/community-types';
import { createInstallationToken, getInstallationId, readFile, signAppJwt, writeFile } from '@/lib/github-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_KEY = (process.env.GITHUB_APP_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
const OWNER = process.env.GITHUB_OWNER || GITHUB_CONFIG.owner;
const REPO = process.env.GITHUB_REPO || GITHUB_CONFIG.repo;
const BRANCH = process.env.GITHUB_BRANCH || GITHUB_CONFIG.branch;
const APP_ID = process.env.GITHUB_APP_ID || GITHUB_CONFIG.appId;
const CFG = { owner: OWNER, repo: REPO, branch: BRANCH, path: GITHUB_CONFIG.path };
const LOCAL_FILE = path.join(process.cwd(), 'data', 'community.json');

type Remote = { doc: CommunityDoc; sha: string | null };

/** 本地文件模式下串行化读改写，避免并发上传丢作品。 */
let queue: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

function seedDoc(): CommunityDoc {
  const doc = emptyDoc();
  doc.publicKey = '';
  const demos = [
    { id: 'demo1', title: '薄荷小心', author: '阿柚', at: '2026-11-10T09:20:00+08:00', pattern: 'classic/heart' },
    { id: 'demo2', title: '给小侄女的蘑菇', author: '林间', at: '2026-11-12T20:05:00+08:00', pattern: 'game/mushroom' },
    { id: 'demo3', title: '第一次拼的兔子', author: '盒子', at: '2026-11-15T14:32:00+08:00', pattern: 'animal/rabbit' },
  ];
  for (const d of demos) {
    const p = findPattern(d.pattern);
    if (!p) continue;
    doc.beads.push({ id: d.id, title: d.title, author: d.author, createdAt: d.at, ...encodePattern(p) });
  }
  return doc;
}

function normalizeDoc(input: unknown): CommunityDoc {
  const raw = input as Partial<CommunityDoc> | null;
  const base = emptyDoc();
  if (!raw || !Array.isArray(raw.beads)) return base;
  return {
    v: 1,
    publicKey: typeof raw.publicKey === 'string' ? raw.publicKey : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
    beads: raw.beads.filter((b): b is Bead => !!b && typeof b.id === 'string' && Array.isArray(b.rows)),
    hidden: Array.isArray(raw.hidden) ? raw.hidden : [],
    deleted: Array.isArray(raw.deleted) ? raw.deleted : [],
  };
}

async function serverToken(): Promise<string> {
  if (!PRIVATE_KEY) throw new Error('服务端尚未配置 GITHUB_APP_PRIVATE_KEY');
  if (!APP_ID) throw new Error('缺少 GITHUB_APP_ID');
  const now = Math.floor(Date.now() / 1000);
  const jwt = signAppJwt(APP_ID, PRIVATE_KEY);
  const installationId = await getInstallationId(jwt, OWNER, REPO);
  return createInstallationToken(jwt, installationId);
}

async function readRemote(token?: string): Promise<Remote> {
  const r = await readFile(CFG, token);
  return { doc: normalizeDoc(r.content), sha: r.sha };
}

async function readLocal(): Promise<Remote> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf8');
    return { doc: normalizeDoc(JSON.parse(raw)), sha: null };
  } catch {
    return { doc: seedDoc(), sha: null };
  }
}

async function readCurrent(): Promise<Remote> {
  if (PRIVATE_KEY) return readRemote(await serverToken());
  return readLocal();
}

async function writeCurrent(doc: CommunityDoc, sha: string | null, token?: string): Promise<string | null> {
  doc.updatedAt = new Date().toISOString();
  if (PRIVATE_KEY) return writeFile(CFG, doc, sha, token || (await serverToken()), 'chore: update bead community');
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
  return null;
}

function fail(message: string, status = 400) {
  return Response.json({ ok: false, error: message }, { status });
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, max);
}

export async function GET(): Promise<Response> {
  try {
    const { doc, sha } = await readCurrent();
    const body: CommunityResponse = { doc, sha, mode: PRIVATE_KEY ? 'github' : 'local', configured: !!PRIVATE_KEY };
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const body: CommunityResponse = { doc: seedDoc(), sha: null, mode: 'github', configured: true, message };
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: { action?: string; bead?: Partial<Bead>; id?: string; publicKey?: string };
  try {
    body = await request.json();
  } catch {
    return fail('请求格式不正确');
  }

  const action = body.action;
  if (!['publish', 'hide', 'delete', 'config'].includes(String(action))) return fail('不支持的操作');

  // 站长操作必须带本站认证后签发的 installation token；游客上传不需要任何令牌。
  const ownerToken = request.headers.get('x-owner-token') || '';
  if (action !== 'publish' && !ownerToken) return fail('请先导入 GitHub App 私钥完成站长认证', 401);

  try {
    const result = await withLock(async () => {
      const { doc, sha } = await readCurrent();
      const token = ownerToken || undefined;
      if (action === 'publish') {
        const raw = body.bead;
        if (!raw || !Array.isArray(raw.rows) || !Array.isArray(raw.pal)) {
          throw new Error('作品数据不完整');
        }
        const w = Number(raw.w);
        const h = Number(raw.h);
        if (!Number.isInteger(w) || !Number.isInteger(h)) throw new Error('作品数据不完整');
        if (raw.rows.length !== h || raw.rows.some((r) => typeof r !== 'string' || r.length !== w)) {
          throw new Error('作品网格尺寸不一致');
        }
        if (w < 1 || h < 1 || w > 120 || h > 120) throw new Error('网格尺寸超出范围');
        const shapeRows = Array.isArray(raw.shapeRows) && raw.shapeRows.length === h
          && raw.shapeRows.every((r: unknown) => typeof r === 'string' && r.length === w && /^[os.]+$/.test(r))
          ? raw.shapeRows.slice(0, 120)
          : undefined;
        const bead: Bead = {
          id: uid(),
          title: cleanText(raw.title, 60) || '未命名作品',
          author: cleanText(raw.author, 40) || '游客',
          createdAt: new Date().toISOString(),
          w,
          h,
          pal: raw.pal.slice(0, 36).map((c) => String(c).toUpperCase()),
          rows: raw.rows.slice(0, 120),
          ...(shapeRows ? { shapeRows } : {}),
        };
        doc.beads = Array.isArray(doc.beads) ? doc.beads : [];
        doc.beads.unshift(bead);
        if (doc.beads.length > 200) doc.beads.length = 200;
        await writeCurrent(doc, sha, token);
        return { bead };
      }

      if (!doc || !Array.isArray(doc.beads)) throw new Error('社区数据格式不正确');
      if (action === 'hide') {
        const id = String(body.id || '');
        doc.hidden = Array.isArray(doc.hidden) ? doc.hidden : [];
        const i = doc.hidden.indexOf(id);
        if (i >= 0) doc.hidden.splice(i, 1);
        else doc.hidden.push(id);
      } else if (action === 'delete') {
        const id = String(body.id || '');
        doc.deleted = Array.isArray(doc.deleted) ? doc.deleted : [];
        if (!doc.deleted.includes(id)) doc.deleted.push(id);
        doc.beads = doc.beads.filter((b) => b.id !== id);
      } else if (action === 'config') {
        doc.publicKey = cleanText(body.publicKey, 4000);
      }
      await writeCurrent(doc, sha, token);
      return {};
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fail(`操作失败：${message}`, 500);
  }
}
