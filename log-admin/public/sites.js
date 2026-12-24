/**
 * 我的全部网址。后台页面和服务器都读这一份：新增网站时在这里加一项，
 * 再把 `<script async src="https://log.cooperliang.top/visit.js"></script>` 放进那个网站。
 */
export const HOME = "https://cooperliang.top/";

export const SITES = [
  { key: "cooper", name: "个人网站", url: HOME, hosts: ["cooperliang.top", "www.cooperliang.top"] },
  { key: "niuniu", name: "牛牛运动", url: "https://cooper1122.ccwu.cc/niuniu/", hosts: ["cooper1122.ccwu.cc", "cooperliang.top", "www.cooperliang.top"], path: "/niuniu" },
  { key: "aquarium", name: "大邱水族馆", url: "https://daeguaqua-site.pages.dev/", hosts: ["daeguaqua-site.pages.dev", "daegu-aquarium.pages.dev"], mark: "#" },
  { key: "glasses", name: "CJ Smart Glass", url: "https://cj-smart-glass.pages.dev/", hosts: ["cj-smart-glass.pages.dev"] },
  { key: "dolsot", name: "首尔石锅", url: "https://seoul-dolsot.pages.dev/", hosts: ["seoul-dolsot.pages.dev"] },
  { key: "hangzhou", name: "盒子里的杭州", url: "https://hz-box.pages.dev/", hosts: ["hz-box.pages.dev"] },
  { key: "burger", name: "首尔碎压汉堡店", url: "https://burger.cooper-github-com.pages.dev/", hosts: ["burger.cooper-github-com.pages.dev", "burger-azure-rho.vercel.app"] },
  { key: "aurora", name: "AURORA 座舱", url: "https://cooperliang.top/aurora/", hosts: ["cooperliang.top", "www.cooperliang.top"], path: "/aurora" },
  { key: "xinggui", name: "星轨", url: "https://cooper1122.ccwu.cc/xinggui/", hosts: ["cooper1122.ccwu.cc"], path: "/xinggui" },
];

/**
 * 在网址后面带上编号或 off，由那个网站的 visit.js 读走并去掉。
 * 水族馆的服务器会拒绝带 ? 的陌生地址（403），所以放在 # 后面，这部分不会发给服务器。
 */
export const markedUrl = (site, value) => `${site.url}${site.mark ?? "?"}cv=${value}`;

/** 网址属于哪个网站；不是自己的网站就返回 undefined。同一个域名下，写了 path 的先对：cooperliang.top/niuniu/ 是牛牛，不是个人网站。 */
export function siteFor(host, path = "/") {
  const here = SITES.filter((site) => site.hosts.includes(host));
  return here.find((site) => site.path && (path === site.path || path.startsWith(`${site.path}/`))) ?? here.find((site) => !site.path);
}

/** 点击记录里的网址没有开头的 https://，例如 "hz-box.pages.dev/"。 */
export function siteForClick(url) {
  const cut = url.indexOf("/");
  return cut < 0 ? siteFor(url) : siteFor(url.slice(0, cut), url.slice(cut));
}
