# 汉堡店网站在国内能打开的地址

- 网址：https://burger.cooper-github-com.pages.dev
- 原网址不变：https://burger-azure-rho.vercel.app （国内打不开）

这个分支只有一个转接程序（`functions/[[path]].js`），没有网站的副本：每次打开都去原网站取最新内容，
所以改汉堡店网站时不用动这里。Cloudflare 会在推送到这个分支后自动发布。

不要把这个分支合并到 main，也不要删除，删除后上面的网址就不再更新。
