/**
 * 站长认证（与 Blog-Yihe 同样的使用方式）：
 * 1. 站长在本机导入 GitHub App 的 .pem 私钥；
 * 2. 私钥 AES-GCM 加密后缓存 2 小时，安装令牌只缓存到 sessionStorage；
 * 3. 需要写仓库时用私钥签发 JWT，换取 installation token；
 * 4. 游客上传不接触任何令牌，由服务端用 GITHUB_APP_PRIVATE_KEY 提交。
 */
import { decrypt, encrypt } from './aes256-util';
import { GH_PEM_EXP_KEY, GH_PEM_KEY, GH_TOKEN_KEY, PEM_CACHE_TTL } from './auth-keys';
import { GITHUB_CONFIG, type SiteConfig } from './config';
import { createInstallationToken, getInstallationId, publicKeyFromPem, signAppJwt } from './github-client';
import { getPrivateKey, setPrivateKeyValue } from './private-key-store';

export { PEM_CACHE_TTL };

function ls(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function ss(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function getCachedToken(): string | null {
  return ss()?.getItem(GH_TOKEN_KEY) || null;
}

function saveToken(token: string): void {
  ss()?.setItem(GH_TOKEN_KEY, token);
}

function pemExpired(): boolean {
  const store = ls();
  if (!store) return true;
  const exp = Number(store.getItem(GH_PEM_EXP_KEY) || 0);
  return !exp || exp <= Date.now();
}

function clearPemCache(): void {
  const store = ls();
  if (!store) return;
  store.removeItem(GH_PEM_KEY);
  store.removeItem(GH_PEM_EXP_KEY);
}

export async function getPemFromCache(): Promise<string | null> {
  const store = ls();
  if (!store || !GITHUB_CONFIG.encryptKey || pemExpired()) {
    if (store && pemExpired()) clearPemCache();
    return null;
  }
  try {
    const raw = store.getItem(GH_PEM_KEY);
    if (!raw) return null;
    return await decrypt(raw, GITHUB_CONFIG.encryptKey);
  } catch {
    clearPemCache();
    return null;
  }
}

export async function savePemToCache(pem: string): Promise<boolean> {
  setPrivateKeyValue(pem);
  const store = ls();
  if (!store || !GITHUB_CONFIG.encryptKey) return false;
  try {
    const encrypted = await encrypt(pem, GITHUB_CONFIG.encryptKey);
    store.setItem(GH_PEM_KEY, encrypted);
    store.setItem(GH_PEM_EXP_KEY, String(Date.now() + PEM_CACHE_TTL));
    return true;
  } catch {
    return false;
  }
}

export function getPemCacheRemaining(): number {
  const store = ls();
  if (!store) return 0;
  const exp = Number(store.getItem(GH_PEM_EXP_KEY) || 0);
  return exp > Date.now() ? exp - Date.now() : 0;
}

export function clearAllAuthCache(): void {
  ss()?.removeItem(GH_TOKEN_KEY);
  clearPemCache();
  setPrivateKeyValue(null);
}

export async function hasAuth(): Promise<boolean> {
  return !!getCachedToken() || !!(await getPemFromCache()) || !!getPrivateKey();
}

export type TokenProgress = (message: string) => void;

/** 统一取得 installation token：缓存 → 内存私钥 → 本地缓存 → 重新签发。 */
export async function getAuthToken(
  cfg: Pick<SiteConfig, 'owner' | 'repo' | 'branch' | 'path' | 'appId'> = GITHUB_CONFIG,
  onProgress?: TokenProgress,
): Promise<string> {
  const cached = getCachedToken();
  if (cached) return cached;

  let pem = getPrivateKey();
  if (!pem) {
    pem = await getPemFromCache();
    if (pem) setPrivateKeyValue(pem);
  }
  if (!pem) throw new Error('请先导入 GitHub App 的 .pem 私钥');
  if (!cfg.appId) throw new Error('缺少 GitHub App ID，请检查站点配置');

  onProgress?.('正在签发 JWT…');
  const jwt = signAppJwt(cfg.appId, pem);
  onProgress?.('正在查找 App 安装…');
  const installationId = await getInstallationId(jwt, cfg.owner, cfg.repo);
  onProgress?.('正在创建安装令牌…');
  const token = await createInstallationToken(jwt, installationId);
  saveToken(token);
  return token;
}

/** 用 App 私钥导出对外公开的公钥字符串，供站长发布到社区文件。 */
export function derivePublicKey(): string | null {
  const pem = getPrivateKey();
  if (!pem) return null;
  try {
    return publicKeyFromPem(pem);
  } catch {
    return null;
  }
}
