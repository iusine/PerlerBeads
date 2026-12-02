/**
 * 公开配置：仓库所有者、仓库名、分支、App ID 与数据文件路径直接内置在程序里，
 * 不再依赖 .env.local 或浏览器本地存储。appId 属于公开信息；
 * GitHub App 私钥仍只放在服务器环境变量 GITHUB_APP_PRIVATE_KEY。
 */
export const GITHUB_CONFIG = {
  owner: 'iusine',
  repo: 'PerlerBeads',
  branch: 'main',
  path: 'data/community.json',
  appId: '5776856',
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
