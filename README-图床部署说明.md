# Liranqing ImageBed 部署说明

这是一个给现有 Cloudflare Pages + GitHub 静态站点添加的个人图床模块。
它只新增 `imagebed/`、`functions/` 和 `_routes.json`，不覆盖原有 `index.html`、`css/`、`img/`。

## 功能与安全边界

- 管理员通过 Cloudflare Secret `ADMIN_PASSWORD` 登录。
- 密码不写入仓库；前端仅在当前标签页的 `sessionStorage` 中暂存。
- 上传、列表、删除 API 都要求 `Authorization: Bearer <密码>`。
- 图片读取 `/uploads/<随机文件名>` 是公开的。
- 图片存入 R2，不会提交到 Git 仓库。
- 支持 PNG、JPG/JPEG、GIF、WebP，单张最大 10 MB。
- 当前版本故意不接收 SVG，避免把可能含脚本的 SVG 放在网站同源域名下公开执行。

## 1. 合并文件到现有仓库

将压缩包内的文件解压到仓库根目录，保持目录结构，然后提交到 `master`：

- `imagebed/`
- `functions/`
- `_routes.json`

不要删除或替换原来的 `index.html`、`css/`、`img/`。
部署后访问：`https://liranqing.cc.cd/imagebed/`

## 2. 创建 R2 bucket

在 Cloudflare Dashboard：
1. 打开 **R2 Object Storage**。
2. 创建 bucket，名称建议：`liranqing-imagebed`。
3. 不要开启 bucket 的公开开发域名访问；本项目通过 Pages Function 读取 R2。

## 3. 绑定 R2 到 Pages

打开 Cloudflare Dashboard → **Workers & Pages** → 你的 Pages 项目 → **Settings → Bindings → Add → R2 bucket**：
- Variable name：`BUCKET`
- R2 bucket：`liranqing-imagebed`
- 保存。

然后在 **Settings → Variables and Secrets**（或项目的 Environment variables）添加 Secret：
- Name：`ADMIN_PASSWORD`
- Value：设置一个足够长、独一无二的随机密码（建议 24 位以上）。

生产环境和 Preview 环境要分别检查绑定与 Secret。保存后重新部署。

## 4. Cloudflare Pages 项目设置

- Framework preset：None
- Build command：留空
- Build output directory：`/`（如果界面不接受 `/`，按项目当前 Pages 配置使用仓库根目录 `.`）
- Root directory：留空/仓库根目录

Pages Functions 要求 `functions/` 目录位于项目根目录，并且部署时必须包含 Functions。不要用仅上传静态文件的 Direct Upload 流程替代 Git 集成部署。

`_routes.json` 限定只有 `/api/*` 和 `/uploads/*` 请求进入 Functions，普通静态资源继续由 Pages 静态托管。

## 5. 域名

在 Pages 项目 → Custom domains 中添加 `liranqing.cc.cd`。
确保该域名 DNS 已按 Cloudflare Pages 的提示指向当前 Pages 项目。若该域名目前指向其他托管商，切换前先确认你希望整个域名由此 Pages 项目接管，避免原站中断。

## 6. 验收

部署完成后：
1. 打开 `https://liranqing.cc.cd/imagebed/`。
2. 输入 `ADMIN_PASSWORD`。
3. 上传一张 PNG/JPG/WebP 图片。
4. 确认页面显示 Markdown、HTML 和直链。
5. 在无痕窗口打开生成的图片直链，确认图片可公开访问。
6. 退出登录后，尝试调用 `/api/list` 应返回 401。

## API

- `POST /api/upload`：multipart/form-data，字段名 `file`，需要管理员 Bearer 密码。
- `GET /api/list`：管理员图片列表，需要管理员 Bearer 密码。
- `POST /api/delete`：JSON `{ "key": "uploads/<32位随机名>.png" }`，需要管理员 Bearer 密码。
- `GET /uploads/<32位随机名>.<ext>`：公开图片读取。

## 重要说明

- R2 对象不会因 GitHub 仓库变更而自动备份；建议定期备份重要图片。
- 图片链接长期可用的前提是 Cloudflare 账户、R2 bucket、Pages 域名和对象均持续保留。
- 管理员密码泄露时请立即在 Cloudflare Secret 中更换并重新部署。
- 本项目没有开放匿名上传；不要把管理员密码分享给他人。
