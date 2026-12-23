# 网站日志后台

地址：<https://log.cooperliang.top>（要输密码）。Cloudflare Pages 项目 `cooper-log` + D1 数据库 `cooper-log`，和个人网站、牛牛演示分开部署。

- **访问记录**：谁（匿名编号）、在哪里、用什么设备、看了哪些页面、每页停留多久、点进了哪些其他网址。
- **更新记录**：从 GitHub 的上线记录自动整理，每天一条，没有改动的日子不显示。

## 组成

| 位置 | 作用 |
| --- | --- |
| `../src/lib/visitLog.ts`、`../src/components/VisitLogger.tsx` | 个人网站里的记录程序，只在 cooperliang.top 上工作 |
| `functions/api/[[path]].js`、`lib/` | 接收记录、登录、出报表 |
| `public/` | 后台页面，不需要构建 |
| `public/names.js` | 页面、网址、城市的中文名；新增作品或外链时在这里加一行 |

## 记录规则

- 不保存 IP、姓名等个人信息；城市由 Cloudflare 按网络位置判断，用 VPN 的人会显示 VPN 所在地。
- 停留时间只算页面真的在屏幕上的时间；2 分钟没有任何操作就暂停。滑过不到 1 秒的板块不算看过。
- 离开超过 30 分钟再回来，算新的一次访问。
- 登录过后台的浏览器打开网站，自动算作「我自己」，默认不计入。

## Cloudflare 设置

连接本仓库，根目录 `log-admin`，不填构建命令，输出目录 `public`，监视路径 `log-admin/*`。数据库表在第一次使用时自动建立。

忘记密码：在 D1 控制台运行 `DELETE FROM settings WHERE key = 'password'`，再换一个新的设置码（`lib/auth.js` 里的 `SETUP_CODE_HASH`，填新设置码的 SHA-256）。

本地测试：在 `log-admin/` 里运行 `npx wrangler pages dev --d1 DB=cooper-log`；网站构建时设 `NEXT_PUBLIC_VISIT_LOG_URL=http://localhost:8788/api/hit`。
