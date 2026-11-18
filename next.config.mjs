/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 允许在验证时用独立目录构建，避免清理已有缓存
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
