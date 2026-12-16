'use strict';

const draftKey = 'xinggui.preview.draft.v1';
const draftForm = document.querySelector('#draft-form');
const draftTitle = document.querySelector('#draft-heading');
const draftBody = document.querySelector('#draft-body');
const draftStatus = document.querySelector('#draft-status');
const draftCount = document.querySelector('#draft-count');
const number = new Intl.NumberFormat('zh-CN');

function status(output, message, error = false) {
  output.textContent = message;
  output.dataset.error = String(error);
}

function countDraft() {
  draftCount.value = `正文 ${number.format(Array.from(draftBody.value).length)} 字符`;
}

function readDraft() {
  try {
    const value = JSON.parse(localStorage.getItem(draftKey));
    if (value && typeof value.title === 'string' && typeof value.body === 'string') {
      draftTitle.value = value.title.slice(0, draftTitle.maxLength);
      draftBody.value = value.body.slice(0, draftBody.maxLength);
      status(draftStatus, '已打开此浏览器保存的草稿。');
    }
  } catch {
    status(draftStatus, '无法读取本地草稿，当前内容仍可编辑和导出。', true);
  }
  countDraft();
}

function download(contents, type, filename) {
  const url = URL.createObjectURL(new Blob([contents], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

draftForm.addEventListener('input', () => {
  countDraft();
  status(draftStatus, '草稿有未保存的修改。');
});

draftForm.addEventListener('submit', event => {
  event.preventDefault();
  try {
    localStorage.setItem(draftKey, JSON.stringify({title: draftTitle.value, body: draftBody.value}));
    status(draftStatus, '草稿已保存到此浏览器。');
  } catch {
    status(draftStatus, '浏览器无法保存。可以导出 Markdown 保留当前内容。', true);
  }
});

document.querySelector('#draft-example').addEventListener('click', () => {
  if (draftTitle.value || draftBody.value) {
    status(draftStatus, '草稿已有内容。清空标题和正文后可填入示例。');
    return;
  }
  draftTitle.value = '【示例草稿】社区读书会招募';
  draftBody.value = '这是虚构的示例内容。\n\n周六下午，一起带一本最近喜欢的书来社区活动室。\n\n- 时间：周六 14:00\n- 地点：社区活动室\n- 分享：选一段文字，聊聊它为什么打动你';
  status(draftStatus, '已填入示例，可以编辑后保存。');
  countDraft();
  draftTitle.focus();
});

document.querySelector('#draft-download').addEventListener('click', () => {
  const title = draftTitle.value.trim();
  const body = draftBody.value.trim();
  if (!title && !body) {
    status(draftStatus, '写点内容后再导出草稿。', true);
    draftTitle.focus();
    return;
  }
  download(`${title ? `# ${title}\n\n` : ''}${body}\n`, 'text/markdown;charset=utf-8', 'xinggui-draft.md');
  status(draftStatus, '已生成 Markdown 下载。');
});

const metricNames = {reads: '阅读量', likes: '点赞数'};
const rankingExample = [
  {name: '街角阅读社', reads: 6420, likes: 380},
  {name: '小岛生活录', reads: 4270, likes: 189},
  {name: '山间周刊', reads: 9810, likes: 246},
  {name: '书桌计划', reads: 1820, likes: 93},
];
const rankingMetric = document.querySelector('#ranking-metric');
const rankingRows = document.querySelector('#ranking-rows');
const rankingStatus = document.querySelector('#ranking-status');

function sortedExamples(metric) {
  return rankingExample.toSorted((left, right) => right[metric] - left[metric]);
}

function showRanking() {
  const metric = rankingMetric.value;
  document.querySelector('#ranking-metric-heading').textContent = metricNames[metric];
  rankingRows.replaceChildren(...sortedExamples(metric).map((account, index) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('th');
    const rank = document.createElement('span');
    const valueCell = document.createElement('td');
    nameCell.scope = 'row';
    rank.className = 'rank-number';
    rank.textContent = String(index + 1);
    nameCell.append(rank, account.name);
    valueCell.textContent = number.format(account[metric]);
    row.append(nameCell, valueCell);
    return row;
  }));
}

rankingMetric.addEventListener('change', () => {
  showRanking();
  status(rankingStatus, `已按${metricNames[rankingMetric.value]}排序。`);
});

document.querySelector('#ranking-download').addEventListener('click', () => {
  const metric = rankingMetric.value;
  const rows = sortedExamples(metric).map((account, index) => [index + 1, account.name, account.reads, account.likes, '虚构示例']);
  const data = [['名次', '示例账号', '阅读量', '点赞数', '数据类型'], ...rows];
  download(`\uFEFF${data.map(row => row.join(',')).join('\r\n')}\r\n`, 'text/csv;charset=utf-8', 'xinggui-ranking-example.csv');
  status(rankingStatus, '已生成当前排序的示例 CSV 下载。');
});

readDraft();
showRanking();

const catalogExamples = {
  shopee: [
    {market: '新加坡', category: '电脑配件', title: '轻巧无线鼠标', price: 'SGD 24'},
    {market: '新加坡', category: '桌面收纳', title: '层叠桌面收纳盒', price: 'SGD 15'},
    {market: '菲律宾', category: '电脑配件', title: '静音无线鼠标', price: 'PHP 790'},
  ],
  tiktok: [
    {market: '美国', category: '家居', title: '折叠收纳箱', price: 'USD 23', rank: 1},
    {market: '美国', category: '厨房', title: '硅胶料理夹', price: 'USD 9', rank: 2},
    {market: '美国', category: '家居', title: '简约桌面托盘', price: 'USD 16', rank: 4},
  ],
  etsy: [
    {market: '美国', category: '家居', title: '手工木质搁板', price: 'USD 52'},
    {market: '美国', category: '个性礼品', title: '定制宠物插画', price: 'USD 31'},
  ],
};

const catalogPlatform = document.querySelector('#catalog-platform');
const catalogMarket = document.querySelector('#catalog-market');
const catalogCategory = document.querySelector('#catalog-category');
const catalogQuery = document.querySelector('#catalog-query');
const catalogRows = document.querySelector('#catalog-rows');
const catalogRank = document.querySelector('#catalog-rank');
const catalogStatus = document.querySelector('#catalog-status');

function catalogChoices(select, entries) {
  select.replaceChildren(new Option('全部', ''), ...[...new Set(entries)].map(value => new Option(value, value)));
}

function catalogMarketRows() {
  return catalogExamples[catalogPlatform.value].filter(item => !catalogMarket.value || item.market === catalogMarket.value);
}

function renderCatalog() {
  const terms = catalogQuery.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const ranked = catalogPlatform.value === 'tiktok';
  catalogRank.hidden = !ranked;
  const rows = catalogMarketRows().filter(item => (!catalogCategory.value || item.category === catalogCategory.value)
    && terms.every(term => item.title.toLocaleLowerCase().includes(term)));
  catalogRows.replaceChildren(...rows.map(item => {
    const row = document.createElement('tr');
    const values = [item.title, item.category, item.price];
    if (ranked) values.unshift(String(item.rank));
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  }));
  status(catalogStatus, rows.length ? `显示 ${rows.length} 条虚构示例。` : '没有匹配的示例商品。');
}

function updateCatalogCategories() {
  catalogChoices(catalogCategory, catalogMarketRows().map(item => item.category));
  renderCatalog();
}

function updateCatalogPlatform() {
  catalogQuery.value = '';
  catalogChoices(catalogMarket, catalogExamples[catalogPlatform.value].map(item => item.market));
  updateCatalogCategories();
}

catalogPlatform.addEventListener('change', updateCatalogPlatform);
catalogMarket.addEventListener('change', updateCatalogCategories);
catalogCategory.addEventListener('change', renderCatalog);
catalogQuery.addEventListener('input', renderCatalog);
updateCatalogPlatform();
