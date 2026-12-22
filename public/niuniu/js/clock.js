/* =========================================================
   日期时间：演示里的「今天」= 打开页面时手机上的真实日期
   - 所有示例日期都写成「今天起第几天」「下一个周六」，打开时现算，不会过期
   - 想固定停在某一天（录屏、对设计稿）：网址后面加 ?today=2026-12-08，还可以再加 &time=14:30
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function noon(y, m, d) { return new Date(y, m, d, 12); }           // 用中午 12 点算日期，换夏令时也不会差一天
  function str(t) { return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); }
  function obj(s) { var a = s.split('-'); return noon(+a[0], a[1] - 1, +a[2]); }

  var real = new Date();
  var fd = /[?&]today=(\d{4})-(\d{1,2})-(\d{1,2})/.exec(location.search), ft = /[?&]time=(\d{1,2}):(\d{2})/.exec(location.search);
  var start = new Date(real.getTime());
  if (fd) start.setFullYear(+fd[1], fd[2] - 1, +fd[3]);
  if (ft) start.setHours(+ft[1], +ft[2], 0, 0);
  var shift = start.getTime() - real.getTime();
  var TODAY = str(start);

  function now() { return new Date(Date.now() + shift); }
  function add(s, n) { var t = obj(s); t.setDate(t.getDate() + n); return str(t); }
  function at(n) { return add(TODAY, n); }                            // 今天起第 n 天（负数 = 过去）
  function diff(s) { return Math.round((obj(s) - obj(TODAY)) / 864e5); }
  function wd(s) { return obj(s).getDay(); }                          // 0 = 周日 … 6 = 周六
  function hit(list, s) { return [].concat(list).indexOf(wd(s)) >= 0; }
  function next(list, from) { var n = from; while (!hit(list, at(n))) n++; return at(n); }   // 从第 from 天起，下一个周几
  function prev(list, from) { var n = from; while (!hit(list, at(n))) n--; return at(n); }   // 从第 from 天起往前，上一个周几
  function week(s) { return WEEK[wd(s)]; }
  function md(s) { return s.slice(5).replace('-', '.'); }             // 12.22
  function cn(s) { var a = s.split('-'); return +a[1] + '月' + +a[2] + '日'; }   // 12月22日
  function rel(s) { return { '0': '今天', '1': '明天', '2': '后天', '-1': '昨天' }[diff(s)] || ''; }
  function when(s, hm) { var t = obj(s), a = (hm || '00:00').split(':'); t.setHours(+a[0], +a[1], 0, 0); return t; }
  function left(s, hm) {                                              // 距某个时刻还剩多久
    var m = Math.floor((when(s, hm) - now()) / 6e4);
    if (m <= 0) return '已开始';
    var d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
    return '还剩 ' + (d ? d + ' 天' + (h ? ' ' + h + ' 小时' : '') : h ? h + ' 小时' : m + ' 分钟');
  }

  NN.clock = {
    WEEK: WEEK, today: TODAY, now: now, at: at, add: add, diff: diff, wd: wd, week: week,
    next: next, prev: prev,
    work: function (from) { return next([1, 2, 3, 4, 5], from); },    // 下一个工作日
    weekend: function (from) { return next([6, 0], from); },          // 下一个周末
    md: md, cn: cn, rel: rel, left: left, when: when,
    full: function (s) { return s.replace(/-/g, '.'); },              // 2026.12.22
    day: function (s) { return md(s) + ' ' + week(s); },              // 12.22 周二
    long: function (s) { return cn(s) + ' ' + week(s); },             // 12月22日 周二
    short: function (s) { return s.slice(0, 4) === TODAY.slice(0, 4) ? md(s) : s.replace(/-/g, '.'); },   // 今年只写月日，去年写全
    past: function (s, hm) { return when(s, hm) <= now(); },          // 这个时刻是不是已经过了
    ago: function (hm) { return (when(TODAY, hm) <= now() ? '今天 ' : '昨天 ') + hm; },   // 消息时间：还没到这个点就算昨天的
    list: function (hm) { return when(TODAY, hm) <= now() ? hm : '昨天'; }                // 会话列表右边的时间
  };

  // 页面隔夜没关：第二天再切回来时重新打开，日期跟着换到当天
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !fd && str(new Date()) !== TODAY) location.reload();
  });
})();
