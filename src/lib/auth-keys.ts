/** 认证缓存键名与有效期（无依赖模块，避免循环引用）。 */

/** 安装令牌只缓存在 sessionStorage，关闭标签页即失效。 */
export const GH_TOKEN_KEY = 'pb.githubToken';

/** AES-GCM 加密后的 App 私钥，存 localStorage。 */
export const GH_PEM_KEY = 'pb.pemEncrypted';

/** 私钥缓存到期时间戳。 */
export const GH_PEM_EXP_KEY = 'pb.pemExpiresAt';

/** 与 Blog-Yihe 一致：导入一次私钥后本机缓存 2 小时。 */
export const PEM_CACHE_TTL = 2 * 60 * 60 * 1000;
