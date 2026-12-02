/**
 * 公开配置：仓库所有者、仓库名、分支、App ID 与数据文件路径全部从环境变量读取，
 * 键名与 .env.example 一一对应，不在代码里内置任何仓库信息。
 * 真正的私钥只存在于「站长本机导入」或「服务端环境变量」。
 */
export const GITHUB_CONFIG = {
  owner: process.env.NEXT_PUBLIC_GITHUB_OWNER || '',
  repo: process.env.NEXT_PUBLIC_GITHUB_REPO || '',
  branch: process.env.NEXT_PUBLIC_GITHUB_BRANCH || '',
  path: process.env.NEXT_PUBLIC_GITHUB_PATH || '',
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

export function encodeRepoPath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}
