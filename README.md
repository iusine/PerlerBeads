# 拼豆（Next.js 版）

单文件 HTML 已重构为 Next.js + React + TypeScript + Zustand 项目，方便后续继续扩展。
项目根目录即为本文件夹 `F:\小工具\PerlerBeads`（原单文件目录与 `bead-studio/` 子目录均已清理）。

## 界面布局

- **左侧**：参考图导入、缩略图、叠加 / 像素化 / 透明度，支持拖拽图片。
- **中间**：画布；常用工具坞悬浮在画布**正下方**的最上层（画笔、橡皮、填充、吸色、圆形/方形豆、撤销重做、缩放、颜色、导出 PNG），所有按钮统一为与当前颜色块相同的 34×34 等边方形（只显示图标，功能鼠标悬停可见），画布滚动时始终可见。
- **右侧**：拼豆桌工具栏——最上方是「清空画布 / 发布到社区」，其后是网格尺寸、图片转拼豆、调色板、颜色统计、图纸导出、图库预设。
- **品牌**：顶部品牌为「拼豆」（罗小黑图片 logo），主导航为「拼豆桌 / 图库 / 社区」。
- **图片压缩**：导入 / 拖入的图片超过 1MB 时自动压缩到 1MB 以内（WebP，保留透明），并显示压缩前后大小，减少画布与草稿的压力。
- 桌面端左右面板**默认展开**，点击画布标题栏两侧的面板按钮（或按 `L` / `R`）隐藏，再点一次显示；面板内的 `×` 也可收起。窄屏下两侧为抽屉，默认收起。

## 画布操作

- **滚轮缩放**：在画布区域滚动鼠标滚轮，以指针位置为中心放大 / 缩小（40% ~ 600%）。
- **平移画布**：按压鼠标滚轮（中键）直接拖动，或按住空格拖动；画布可直接被拖走，不必先放大。点缩放区的「适应窗口」可复位。
- **删除一颗豆**：在豆子上**双击鼠标左键**即可删除，支持撤销。
- **豆子形状**：工具坞的圆形 / 方形按钮切换的是「当前笔刷豆形」，圆豆和方豆可以在同一张画布上混拼；每颗豆子的形状会随草稿、社区作品和导出的 PNG 一起保存。方豆填满整个网格格点，和圆豆一样在中心带小圆点。
- **导出 PNG**：只输出拼豆，背景、网格、坐标和图例全部透明，颜色和每颗豆子的形状都与画布一致。
- 工具快捷键：`B` 画笔、`E` 橡皮、`G` 填充、`I` 吸色、`Ctrl+Z` 撤销、`Ctrl+Shift+Z` 重做、`+` / `-` 缩放。

## 本地运行

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

打开 <http://localhost:2026>。

没有配置 `.env.local` 也能直接使用：社区数据保存在 `data/community.json`，方便本地开发。

## 连接到 GitHub 仓库（与 Blog-Yihe 相同的方式）

1. 创建一个专用仓库（例如 `bead-community`），只用来放社区数据。
2. 创建 GitHub App，权限勾选 **Contents: Read and write**，安装到这个仓库。
3. 记下 **App ID**，下载 `.pem` 私钥。
4. 在 `.env.local` 填写：

```env
NEXT_PUBLIC_GITHUB_OWNER=你的用户名
NEXT_PUBLIC_GITHUB_REPO=bead-community
NEXT_PUBLIC_GITHUB_BRANCH=main
NEXT_PUBLIC_GITHUB_PATH=community.json
NEXT_PUBLIC_GITHUB_APP_ID=你的AppID
NEXT_PUBLIC_BEAD_ENCRYPT_KEY=一个随机长字符串

GITHUB_APP_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
GITHUB_OWNER=你的用户名
GITHUB_REPO=bead-community
GITHUB_BRANCH=main
```

`.pem` 内容可以写成带 `\n` 的单行，也可以直接粘贴多行文本。私钥只放在服务器环境变量里，不会进浏览器。

### 认证方式

- **站长入口密码**：顶栏初始显示「站长认证」，点击输入密码，成功后才变为「站长设置」并打开设置面板。密码只以「固定盐 + 加盐摘要」形式保存在 `src/lib/owner-gate.ts`，源码中没有明文；解锁状态存于 sessionStorage，关闭标签页后自动上锁；设置面板里的「重新上锁」可立即回到认证状态。
- **游客上传**：POST `/api/community`，服务端用 `GITHUB_APP_PRIVATE_KEY` 签发 installation token 后提交，浏览器拿不到任何写令牌。
- **站长审核**：在「站长设置」里导入同一个 App 的 `.pem` 私钥 → 浏览器用 RS256 签发 JWT → 换取 installation token → 隐藏 / 删除作品、发布站点公钥。私钥 AES-GCM 加密后在本机缓存 2 小时，安装令牌只存 sessionStorage。
- 未配置 `NEXT_PUBLIC_BEAD_ENCRYPT_KEY` 时私钥只在当前标签页内存中有效，不写入 localStorage。

## 主要目录

```
src/
  app/                 页面与 /api/community 接口
  components/          工作室、图库、社区、弹窗等界面组件
  data/                调色板与图案数据（从原 HTML 提取）
  hooks/use-auth.ts    站长认证状态
  lib/                 画布渲染、编码、GitHub App 认证、路由等
  stores/              工作室 / 社区 Zustand 状态
data/community.json    本地演示模式的数据文件
```

## 命令

- `pnpm dev` 开发服务器（端口 2026）
- `pnpm build` 生产构建
- `pnpm start` 启动生产服务
- `pnpm typecheck` 类型检查
