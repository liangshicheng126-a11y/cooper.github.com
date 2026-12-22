/* 只在地址带 ?debug=1 时加载：在页面顶部显示底部白边排查信息，不影响正常访问 */
(function () {
  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;right:8px;top:110px;z-index:9999;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.78);color:#fff;font:12px/1.5 -apple-system,monospace;white-space:pre-wrap;pointer-events:auto';
  var btn = document.createElement('button');
  btn.textContent = '隐藏底部导航';
  btn.style.cssText = 'margin-top:6px;padding:6px 12px;border-radius:999px;border:0;background:#cff434;color:#111;font-size:13px';
  var txt = document.createElement('div');
  box.appendChild(txt); box.appendChild(btn);
  document.body.appendChild(box);
  var tab = document.getElementById('tabbar');
  btn.addEventListener('click', function () {
    var hide = tab.style.display !== 'none';
    tab.style.display = hide ? 'none' : '';
    btn.textContent = hide ? '显示底部导航' : '隐藏底部导航';
  });
  function nearBottom() {
    var out = [], ih = window.innerHeight;
    document.querySelectorAll('body *').forEach(function (e) {
      if (e === box || box.contains(e)) return;
      var cs = getComputedStyle(e);
      if ((cs.position !== 'fixed' && cs.position !== 'sticky') || cs.display === 'none') return;
      var r = e.getBoundingClientRect();
      if (r.bottom > ih - 120 && r.top < ih && r.height > 0) out.push((e.id || String(e.className).split(' ')[0]) + '(' + Math.round(r.width) + 'x' + Math.round(r.height) + ',底' + Math.round(ih - r.bottom) + ')');
    });
    return out.join(' ') || '无';
  }
  function tick() {
    var h = document.documentElement, v = window.visualViewport;
    txt.textContent =
      '整页滚动: ' + (h.hasAttribute('data-document-scroll') ? '开' : '关') +
      '  模式: ' + h.getAttribute('data-mode') + '\n' +
      '窗口高 ' + window.innerHeight + '  可见高 ' + (v ? Math.round(v.height) : '-') + '  屏幕高 ' + screen.height + '\n' +
      '滚动 ' + Math.round(window.scrollY) + ' / ' + document.scrollingElement.scrollHeight + '\n' +
      '靠近底部的固定元素: ' + nearBottom() + '\n' +
      'app.js 版本: ' + ((document.querySelector('script[src*="app.js"]') || {}).src || '').split('v=')[1];
  }
  tick();
  setInterval(tick, 500);
  window.addEventListener('scroll', tick, { passive: true });
})();
