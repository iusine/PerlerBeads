import { KJUR, KEYUTIL } from 'jsrsasign';
import { encodeRepoPath, GITHUB_CONFIG, type SiteConfig } from './config';

export const GH_API = 'https://api.github.com';

const HEADERS: Record<string, string> = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};

export class GitHubApiError extends Error {
  status: number;
  constructor(action: string, status: number, detail: string, hint?: string) {
    super(`${action} 失败：${status}${detail ? ` · ${detail}` : ''}${hint ? `（${hint}）` : ''}`);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

function b64utf8(input: string): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(input, 'utf8').toString('base64');
  return btoa(unescape(encodeURIComponent(input)));
}

function decodeB64(content: string): string {
  const clean = String(content || '').replace(/\s/g, '');
  if (typeof Buffer !== 'undefined') return Buffer.from(clean, 'base64').toString('utf8');
  return decodeURIComponent(escape(atob(clean)));
}

export async function apiFetch(path: string, token?: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GH_API}${path}`, {
    ...init,
    headers: {
      ...HEADERS,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  });
}

async function fail(action: string, res: Response, hint?: string): Promise<never> {
  let detail = '';
  try {
    const data = await res.json();
    if (typeof data?.message === 'string') detail = data.message;
  } catch {
    /* 非 JSON 响应 */
  }
  throw new GitHubApiError(action, res.status, detail, hint);
}

/** 用 GitHub App 私钥签发 8 分钟有效的 RS256 JWT。 */
export function signAppJwt(appId: string, privateKeyPem: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = { iat: now - 60, exp: now + 8 * 60, iss: appId };
  const key = KEYUTIL.getKey(privateKeyPem) as unknown as string;
  return KJUR.jws.JWS.sign('RS256', JSON.stringify(header), JSON.stringify(payload), key);
}

export async function getInstallationId(jwt: string, owner: string, repo: string): Promise<number> {
  const res = await apiFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/installation`, jwt);
  if (!res.ok) await fail('查找 App 安装', res, '请确认 GitHub App 已安装到该仓库');
  const data = await res.json();
  return Number(data.id);
}

export async function createInstallationToken(jwt: string, installationId: number): Promise<string> {
  const res = await apiFetch(`/app/installations/${installationId}/access_tokens`, jwt, { method: 'POST' });
  if (!res.ok) await fail('签发安装令牌', res);
  const data = await res.json();
  return String(data.token);
}

export type RemoteFile = { content: unknown; sha: string | null };

export async function readFile(
  cfg: Pick<SiteConfig, 'owner' | 'repo' | 'branch' | 'path'>,
  token?: string,
): Promise<RemoteFile> {
  const res = await apiFetch(
    `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeRepoPath(cfg.path)}?ref=${encodeURIComponent(cfg.branch)}`,
    token,
  );
  if (res.status === 404) return { content: null, sha: null };
  if (!res.ok) await fail('读取社区文件', res);
  const data = await res.json();
  if (Array.isArray(data) || !data.content) return { content: null, sha: String(data.sha || '') };
  try {
    return { content: JSON.parse(decodeB64(data.content)), sha: String(data.sha || '') };
  } catch {
    return { content: null, sha: String(data.sha || '') };
  }
}

export async function writeFile(
  cfg: Pick<SiteConfig, 'owner' | 'repo' | 'branch' | 'path'>,
  content: unknown,
  sha: string | null,
  token: string,
  message: string,
): Promise<string | null> {
  const res = await apiFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeRepoPath(cfg.path)}`, token, {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: b64utf8(JSON.stringify(content, null, 2)),
      branch: cfg.branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) await fail('写入社区文件', res);
  const data = await res.json();
  return data?.content?.sha ? String(data.content.sha) : sha;
}

/** 从私钥推导 App 公钥（SPKI DER 的 base64），用于对外公布站点身份。 */
export function publicKeyFromPem(privateKeyPem: string): string {
  const key = KEYUTIL.getKey(privateKeyPem);
  const jwk = KEYUTIL.getJWKFromKey(key as never) as unknown as { kty: string; n: string; e: string };
  const publicKey = KEYUTIL.getKey({ kty: jwk.kty, n: jwk.n, e: jwk.e } as never);
  const spki = (KEYUTIL as unknown as { getPEM: (k: unknown, format: string) => string }).getPEM(publicKey, 'PKCS8PUB');
  return String(spki).replace(/-----(BEGIN|END)[^-]+-----/g, '').replace(/\s/g, '');
}

export const DEFAULT_CONFIG = GITHUB_CONFIG;
