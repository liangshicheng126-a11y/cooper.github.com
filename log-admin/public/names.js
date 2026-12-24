/** 把后台里的代号换成看得懂的中文名。 */
import { siteForClick } from "./sites.js";

export const PAGES = {
  home: "首页",
  portfolio: "作品集",
  about: "关于我",
  xiaocoo: "小coo",
  contact: "联系我",
  "portfolio/p1": "平面设计",
  "portfolio/p2": "UI/UX 设计",
  "portfolio/p3": "生活摄影",
  "portfolio/p4": "视频创作",
  "portfolio/p2/daegu-aquarium": "案例：大邱水族馆",
  "portfolio/p2/smart-glasses": "案例：智能眼镜",
  "portfolio/p2/personal-website": "案例：个人网站",
};
export const pageName = (key) => PAGES[key] ?? `/${key}/`;

/** 从个人网站点进的其他网址。自己的网站在 sites.js 里，这里只写别的。 */
const LINKS = [
  [/douyin\.com/, "抖音视频"],
  [/xiaohongshu\.com/, "小红书视频"],
  [/bilibili\.com/, "哔哩哔哩视频"],
  [/^mailto:/, "给你写邮件"],
  [/^tel:/, "给你打电话"],
];
export const linkName = (url) =>
  siteForClick(url)?.name ?? LINKS.find(([pattern]) => pattern.test(url))?.[1] ?? url.replace(/\/$/, "");
export const linkAddress = (url) => (/^(mailto|tel):/.test(url) ? "" : url.replace(/\/$/, ""));

export const DEVICES = {
  iphone: "iPhone", ipad: "iPad", android: "安卓手机", "android-tablet": "安卓平板", harmony: "鸿蒙手机",
  windows: "Windows 电脑", mac: "Mac 电脑", chromebook: "Chromebook", linux: "Linux 电脑", other: "其他设备",
};
export const APPS = {
  wechat: "微信", wecom: "企业微信", feishu: "飞书", dingtalk: "钉钉", qq: "QQ", weibo: "微博", xiaohongshu: "小红书",
  douyin: "抖音", kakaotalk: "KakaoTalk", naver: "Naver", line: "LINE", instagram: "Instagram", facebook: "Facebook",
  linkedin: "领英", edge: "Edge", samsung: "三星浏览器", whale: "Whale", opera: "Opera", quark: "夸克", uc: "UC 浏览器",
  qqbrowser: "QQ 浏览器", huawei: "华为浏览器", miui: "小米浏览器", firefox: "火狐", chrome: "Chrome", safari: "Safari",
  other: "其他浏览器",
};

/** 用什么看的：手机、平板、电脑。 */
export const SCREENS = [
  { key: "phone", name: "手机", devices: ["iphone", "android", "harmony"] },
  { key: "tablet", name: "平板", devices: ["ipad", "android-tablet"] },
  { key: "computer", name: "电脑", devices: ["windows", "mac", "chromebook", "linux"] },
  { key: "other", name: "其他设备", devices: ["other"] },
];

const REFERRERS = [
  [/(^|\.)google\./, "谷歌搜索"], [/(^|\.)baidu\.com$/, "百度搜索"], [/(^|\.)bing\.com$/, "必应搜索"],
  [/(^|\.)sogou\.com$/, "搜狗搜索"], [/(^|\.)so\.com$/, "360 搜索"], [/(^|\.)naver\.com$/, "Naver"],
  [/(^|\.)daum\.net$/, "Daum"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)linkedin\.com$|^lnkd\.in$|com\.linkedin/, "领英"],
  [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)zhipin\.com$/, "BOSS 直聘"], [/(^|\.)liepin\.com$/, "猎聘"],
  [/(^|\.)lagou\.com$/, "拉勾"], [/(^|\.)zhaopin\.com$/, "智联招聘"], [/(^|\.)51job\.com$/, "前程无忧"],
  [/(^|\.)saramin\.co\.kr$/, "Saramin"], [/(^|\.)jobkorea\.co\.kr$/, "JobKorea"], [/(^|\.)zcool\.com\.cn$/, "站酷"],
  [/(^|\.)behance\.net$/, "Behance"], [/(^|\.)dribbble\.com$/, "Dribbble"], [/(^|\.)figma\.com$/, "Figma"],
  [/(^|\.)xiaohongshu\.com$/, "小红书"], [/(^|\.)douyin\.com$/, "抖音"], [/(^|\.)bilibili\.com$/, "哔哩哔哩"],
  [/(^|\.)weibo\.(com|cn)$/, "微博"], [/(^|\.)zhihu\.com$/, "知乎"], [/(^|\.)mail\.|^mail\.|com\.google\.android\.gm/, "邮件"],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "ChatGPT"], [/(^|\.)claude\.ai$/, "Claude"], [/(^|\.)perplexity\.ai$/, "Perplexity"],
  [/ccwu\.cc$/, "你的演示页"], [/^(daegu-aquarium|daeguaqua-site)\.pages\.dev$/, "大邱水族馆"],
];
export function sourceName(source) {
  if (source === "direct") return "直接打开";
  if (source === "site") return "从个人网站点进";
  const [type, value] = [source.slice(0, 3), source.slice(4)];
  if (type === "app") return `在${APPS[value] ?? value}里打开`;
  return REFERRERS.find(([pattern]) => pattern.test(value))?.[1] ?? value;
}

const countries = new Intl.DisplayNames(["zh-CN"], { type: "region" });
const SPECIAL = { HK: "中国香港", MO: "中国澳门", TW: "中国台湾", XX: "未知地区", T1: "匿名网络", "": "未知地区" };
export function countryName(code) {
  if (code in SPECIAL) return SPECIAL[code];
  try {
    return countries.of(code) ?? code;
  } catch {
    return code;
  }
}

/** 英文地名 → 中文；同名城市用「省|市」区分。 */
const CITIES = Object.fromEntries(
  `Beijing 北京,Shanghai 上海,Tianjin 天津,Chongqing 重庆,Guangzhou 广州,Shenzhen 深圳,Dongguan 东莞,Foshan 佛山,Zhuhai 珠海,Huizhou 惠州,Zhongshan 中山,Shantou 汕头,Jiangmen 江门,Zhanjiang 湛江,Hangzhou 杭州,Ningbo 宁波,Wenzhou 温州,Jiaxing 嘉兴,Huzhou 湖州,Shaoxing 绍兴,Jinhua 金华,Yiwu 义乌,Quzhou 衢州,Zhoushan 舟山,Lishui 丽水,Zhejiang|Taizhou 台州,Jiangsu|Taizhou 泰州,Linhai 临海,Wenling 温岭,Yuhuan 玉环,Jiaojiang 椒江,Huangyan 黄岩,Nanjing 南京,Suzhou 苏州,Anhui|Suzhou 宿州,Wuxi 无锡,Changzhou 常州,Nantong 南通,Xuzhou 徐州,Yangzhou 扬州,Zhenjiang 镇江,Yancheng 盐城,Lianyungang 连云港,Huaian 淮安,Kunshan 昆山,Hefei 合肥,Wuhu 芜湖,Bengbu 蚌埠,Fuyang 阜阳,Anqing 安庆,Fuzhou 福州,Jiangxi|Fuzhou 抚州,Xiamen 厦门,Quanzhou 泉州,Zhangzhou 漳州,Putian 莆田,Longyan 龙岩,Nanchang 南昌,Ganzhou 赣州,Jiujiang 九江,Shangrao 上饶,Jinan 济南,Qingdao 青岛,Yantai 烟台,Weifang 潍坊,Weihai 威海,Linyi 临沂,Zibo 淄博,Jining 济宁,Taian 泰安,Zhengzhou 郑州,Luoyang 洛阳,Kaifeng 开封,Nanyang 南阳,Xinxiang 新乡,Wuhan 武汉,Yichang 宜昌,Xiangyang 襄阳,Changsha 长沙,Zhuzhou 株洲,Hengyang 衡阳,Yueyang 岳阳,Chengdu 成都,Mianyang 绵阳,Guiyang 贵阳,Zunyi 遵义,Kunming 昆明,Dali 大理,Nanning 南宁,Guilin 桂林,Liuzhou 柳州,Haikou 海口,Sanya 三亚,Xi'an 西安,Xian 西安,Xianyang 咸阳,Lanzhou 兰州,Xining 西宁,Yinchuan 银川,Urumqi 乌鲁木齐,Hohhot 呼和浩特,Baotou 包头,Taiyuan 太原,Datong 大同,Shijiazhuang 石家庄,Tangshan 唐山,Baoding 保定,Langfang 廊坊,Qinhuangdao 秦皇岛,Shenyang 沈阳,Dalian 大连,Anshan 鞍山,Changchun 长春,Jilin 吉林,Yanji 延吉,Harbin 哈尔滨,Daqing 大庆,Lhasa 拉萨,Hong Kong 香港,Central 中环,Kowloon 九龙,Tsuen Wan 荃湾,Macao 澳门,Macau 澳门,Taipei 台北,New Taipei 新北,Taichung 台中,Kaohsiung 高雄,Tainan 台南,Taoyuan 桃园,Hsinchu 新竹,Seoul 首尔,Busan 釜山,Daegu 大邱,Incheon 仁川,Gwangju 光州,Gyeonggi-do|Gwangju 京畿道光州,Daejeon 大田,Ulsan 蔚山,Sejong 世宗,Suwon 水原,Seongnam 城南,Yongin 龙仁,Goyang 高阳,Bucheon 富川,Ansan 安山,Anyang 安养,Hwaseong 华城,Pyeongtaek 平泽,Uijeongbu 议政府,Siheung 始兴,Paju 坡州,Gimpo 金浦,Gimhae 金海,Changwon 昌原,Jinju 晋州,Yangsan 梁山,Geoje 巨济,Gyeongsan 庆山,Gyeongju 庆州,Pohang 浦项,Gumi 龟尾,Andong 安东,Yeongcheon 永川,Cheonan 天安,Asan 牙山,Cheongju 清州,Chungju 忠州,Jeonju 全州,Iksan 益山,Gunsan 群山,Mokpo 木浦,Yeosu 丽水（韩国）,Suncheon 顺天,Chuncheon 春川,Wonju 原州,Gangneung 江陵,Sokcho 束草,Jeju 济州,Jeju City 济州,Seogwipo 西归浦,Gangnam-gu 首尔江南区,Tokyo 东京,Osaka 大阪,Kyoto 京都,Yokohama 横滨,Nagoya 名古屋,Fukuoka 福冈,Sapporo 札幌,Kobe 神户,Hiroshima 广岛,Sendai 仙台,Saitama 埼玉,Chiba 千叶,Nara 奈良,Singapore 新加坡,Kuala Lumpur 吉隆坡,Bangkok 曼谷,Jakarta 雅加达,Manila 马尼拉,Hanoi 河内,Ho Chi Minh City 胡志明市,New Delhi 新德里,Mumbai 孟买,Dubai 迪拜,London 伦敦,Paris 巴黎,Berlin 柏林,Frankfurt am Main 法兰克福,Munich 慕尼黑,Amsterdam 阿姆斯特丹,Dublin 都柏林,Madrid 马德里,Barcelona 巴塞罗那,Milan 米兰,Rome 罗马,Zurich 苏黎世,Stockholm 斯德哥尔摩,Helsinki 赫尔辛基,Moscow 莫斯科,Istanbul 伊斯坦布尔,New York 纽约,New York City 纽约,Los Angeles 洛杉矶,San Francisco 旧金山,San Jose 圣何塞,Seattle 西雅图,Chicago 芝加哥,Boston 波士顿,Washington 华盛顿,Ashburn 阿什本,Dallas 达拉斯,Houston 休斯敦,Austin 奥斯汀,Atlanta 亚特兰大,Miami 迈阿密,Denver 丹佛,Phoenix 菲尼克斯,Las Vegas 拉斯维加斯,San Diego 圣迭戈,Santa Clara 圣克拉拉,Columbus 哥伦布,Boardman 博德曼,Council Bluffs 康瑟尔布拉夫斯,Toronto 多伦多,Vancouver 温哥华,Montreal 蒙特利尔,Sydney 悉尼,Melbourne 墨尔本,Brisbane 布里斯班,Auckland 奥克兰`
    .split(",")
    .map((pair) => {
      const cut = pair.lastIndexOf(" ");
      return [pair.slice(0, cut), pair.slice(cut + 1)];
    }),
);
const REGIONS = Object.fromEntries(
  `Zhejiang 浙江,Jiangsu 江苏,Guangdong 广东,Fujian 福建,Shandong 山东,Henan 河南,Hebei 河北,Hubei 湖北,Hunan 湖南,Anhui 安徽,Jiangxi 江西,Sichuan 四川,Guizhou 贵州,Yunnan 云南,Shaanxi 陕西,Shanxi 山西,Gansu 甘肃,Qinghai 青海,Liaoning 辽宁,Jilin 吉林,Heilongjiang 黑龙江,Hainan 海南,Guangxi 广西,Inner Mongolia 内蒙古,Ningxia 宁夏,Xinjiang 新疆,Tibet 西藏,Beijing 北京,Shanghai 上海,Tianjin 天津,Chongqing 重庆,Seoul 首尔,Busan 釜山,Daegu 大邱,Incheon 仁川,Gwangju 光州,Daejeon 大田,Ulsan 蔚山,Sejong 世宗,Gyeonggi-do 京畿道,Gangwon-do 江原道,Chungcheongbuk-do 忠清北道,Chungcheongnam-do 忠清南道,Jeollabuk-do 全罗北道,Jeollanam-do 全罗南道,Gyeongsangbuk-do 庆尚北道,North Gyeongsang 庆尚北道,Gyeongsangnam-do 庆尚南道,South Gyeongsang 庆尚南道,Jeju-do 济州岛,Tokyo 东京,Osaka 大阪,Kyoto 京都,Kanagawa 神奈川,Aichi 爱知,Fukuoka 福冈,Hokkaido 北海道,California 加利福尼亚,New York 纽约州,Washington 华盛顿州,Texas 得克萨斯,Virginia 弗吉尼亚,Illinois 伊利诺伊,Oregon 俄勒冈,Ohio 俄亥俄,England 英格兰`
    .split(",")
    .map((pair) => {
      const cut = pair.lastIndexOf(" ");
      return [pair.slice(0, cut), pair.slice(cut + 1)];
    }),
);

const landed = ({ country = "", region = "", city = "" }) => {
  const plain = (city ?? "").replace(/-(si|gun|gu)$/, "");
  const known = CITIES[`${region}|${plain}`] ?? CITIES[city] ?? CITIES[plain];
  return { land: countryName(country ?? ""), town: known ?? [REGIONS[region], plain].filter(Boolean).join(" ") };
};
/** 只有城市名，地方小的时候用：「大邱」。 */
export function townName(place) {
  const { land, town } = landed(place);
  return !town || ["HK", "MO"].includes(place.country) ? land.replace(/^中国/, "") : town;
}
/** 城市名在前、国家在后：「大邱，韩国」。没有中文名的城市，用省份的中文名加原文。 */
export function placeName(place) {
  const { land, town } = landed(place);
  return !town || town === land || ["HK", "MO"].includes(place.country) ? land : `${town}，${land}`;
}
export const placeKey = ({ country, region, city }) => [country, region, city].map((part) => part ?? "").join("|");

/** 早期的记录没有经纬度：几个已有的城市单独写，其余用国家的中心位置。 */
const SPOTS = { "KR|Gyeongsangbuk-do|Gyeongsan-si": [35.8, 128.7], "ES|Madrid|Madrid": [40.4, -3.7], "US|California|San Jose": [37.3, -121.9] };
const LANDS = Object.fromEntries(
  `KR 36.4 127.9,CN 34 109,JP 36.2 138.3,TW 23.8 121,HK 22.3 114.2,MO 22.2 113.5,SG 1.4 103.8,MY 3.9 102,TH 15.1 101,VN 16.2 107.6,PH 12.9 121.8,ID -2.5 118,IN 22.4 79.1,AE 24.4 54.4,SA 24.1 45.1,TR 39 35.2,RU 58 60,UA 48.4 31.2,PL 52 19.4,DE 51.2 10.4,NL 52.2 5.3,BE 50.6 4.6,FR 46.6 2.4,GB 53.5 -1.9,IE 53.2 -8.1,ES 40.2 -3.6,PT 39.6 -8,IT 42.8 12.1,CH 46.8 8.2,AT 47.6 14.1,SE 62 16.7,NO 61.5 9,FI 64.3 26.3,DK 56 10,US 39.8 -98.6,CA 56 -96,MX 23.6 -102.5,BR -10.8 -52.9,AR -35.4 -65.2,CL -33.5 -70.7,CO 3.9 -73.1,AU -25.3 134.5,NZ -41.8 172.8,ZA -29 25.1,EG 26.5 29.9,NG 9.6 8.1,KE .5 37.9,IL 31.4 35`
    .split(",")
    .map((row) => row.split(" "))
    .map(([code, lat, lng]) => [code, [Number(lat), Number(lng)]]),
);
/** 地点在地球上的位置；完全不知道在哪里就返回 null。 */
export function spotOf(place) {
  if (Number.isFinite(place.lat) && Number.isFinite(place.lng) && place.lat !== null) return { lat: place.lat, lng: place.lng };
  const [lat, lng] = SPOTS[placeKey(place)] ?? LANDS[place.country] ?? [];
  return lat === undefined ? null : { lat, lng };
}
