/**
 * 公开配置：这些值会出现在浏览器里，只能放仓库标识和 App ID。
 * 真正的私钥只存在于「站长本机导入」或「服务端环境变量」。
 */
export const GITHUB_CONFIG = {
  owner: process.env.NEXT_PUBLIC_GITHUB_OWNER || 'iusine',
  repo: process.env.NEXT_PUBLIC_GITHUB_REPO || 'bead-community',
  branch: process.env.NEXT_PUBLIC_GITHUB_BRANCH || 'main',
  path: process.env.NEXT_PUBLIC_GITHUB_PATH || 'community.json',
  appId: process.env.NEXT_PUBLIC_GITHUB_APP_ID || '',
  encryptKey: process.env.NEXT_PUBLIC_BEAD_ENCRYPT_KEY || '',
} as const;

export type SiteConfig = {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  appId: string;
};

const CFG_KEY = 'pb.siteConfig';

export function getSiteConfig(): SiteConfig {
  const base: SiteConfig = {
    owner: GITHUB_CONFIG.owner,
    repo: GITHUB_CONFIG.repo,
    branch: GITHUB_CONFIG.branch,
    path: GITHUB_CONFIG.path,
    appId: GITHUB_CONFIG.appId,
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(CFG_KEY);
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return base;
  }
}

export function saveSiteConfig(next: SiteConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CFG_KEY, JSON.stringify(next));
}

export function encodeRepoPath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}
