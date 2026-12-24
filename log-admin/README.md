# 网站日志后台

地址：<https://log.cooperliang.top>（要输密码）。Cloudflare Pages 项目 `cooper-log` + D1 数据库 `cooper-log`，和个人网站、牛牛演示分开部署。

一页四章，顶栏跟着滚动位置亮起：

- **总览**：一屏看完重点。访客人数和一句话小结、访客地球（可展开成平面图）、最近访问的人、每天的访客、浏览路径、我的网址、最近更新。
- **我的网址**：每个网站能不能打开、从个人网站点进几次、谁来过、在里面停留多久。
- **访问记录**：谁（匿名编号）、在哪里、用什么设备、看了哪些页面、每页停留多久、点进了哪些网址。
- **更新记录**：从 GitHub 的上线记录自动整理成月历，可以搜索。

## 组成

| 位置 | 作用 |
| --- | --- |
| `../src/lib/visitLog.ts`、`../src/components/VisitLogger.tsx` | 个人网站里的记录程序，只在 cooperliang.top 上工作 |
| `public/visit.js` | 其他网站里的记录程序，只记停留时间 |
| `functions/api/[[path]].js`、`lib/` | 接收记录、登录、出报表；数据库表和新增的列在第一次使用时自动补上 |
| `public/` | 后台页面，不需要构建。`app.js` 装配，`overview.js`、`sites-view.js`、`visits-view.js`、`updates-view.js` 各管一章 |
| `public/globe.js`、`public/cobe.js` | 访客地球：移植自 cobe-globe 组件，`cobe.js` 是原库（MIT） |
| `public/motion.js` | 动效的时长和曲线，来自「基础动效库」 |
| `public/names.js` | 页面、链接、城市的中文名 |
| `public/sites.js` | 我的全部网址，页面和服务器共用 |

## 新增一个网站

1. 在 `public/sites.js` 加一项，`key` 用英文短名。
2. 放一张 640×400 的封面：`public/covers/<key>.webp`。
3. 在那个网站的页面里加一行：`<script async src="https://log.cooperliang.top/visit.js"></script>`
4. 把网址的域名加进 `../src/lib/visitLog.ts` 的 `SISTER_SITES`，从个人网站点过去的人才能对上号。
   先打开 `网址/?cv=off` 试一下：打不开的话，说明那个服务器不接受带 `?` 的地址，要改用 `#`（水族馆就是这样，`sites.js` 里写 `mark: "#"`）。

那个网站如果设了内容安全策略（CSP），`script-src` 和 `connect-src` 都要允许 `https://log.cooperliang.top`。
重新上传其他网站时，别漏掉第 3 步那一行，否则停留时间会断。

## 记录规则

- 不保存 IP、姓名等个人信息；城市由 Cloudflare 按网络位置判断，经纬度只留到 0.1 度（约一座城市大小），用 VPN 的人会显示 VPN 所在地。
- 停留时间只算页面真的在屏幕上的时间；2 分钟没有任何操作就暂停。滑过不到 1 秒的板块不算看过。
- 离开超过 30 分钟再回来，算新的一次访问。
- **自己不记录也不显示**：登录过后台的浏览器打开个人网站，什么都不记；其他浏览器可以在记录里点「这是我自己」。从「我的网址」点开的网站，那台设备以后也不记（地址后面带 `cv=off`，打开后自动去掉）。
- **可能是机器**：从来没动过鼠标、键盘或屏幕，而且用 Linux 电脑或服务器网络。默认不算进人数，可以在访问记录里打开看，判断错了点「这是真人」。
- 从个人网站点进其他网站时，链接会带上匿名编号（`cv=编号`，打开后自动去掉），这样才知道是同一位访客。浏览器开了「不要跟踪我」就不带。

## Cloudflare 设置

连接本仓库，根目录 `log-admin`，不填构建命令，输出目录 `public`，监视路径 `log-admin/*`。

忘记密码：在 D1 控制台运行 `DELETE FROM settings WHERE key = 'password'`，再换一个新的设置码（`lib/auth.js` 里的 `SETUP_CODE_HASH`，填新设置码的 SHA-256）。

本地测试：在 `log-admin/` 里运行 `npx wrangler pages dev --d1 DB=cooper-log`；网站构建时设 `NEXT_PUBLIC_VISIT_LOG_URL=http://localhost:8788/api/hit`。
