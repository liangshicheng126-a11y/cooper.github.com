/* =========================================================
   支付：订场、报名、团购、订单里「继续支付」都走这里
   NN.pay({ amount: 90, title: '牛牛运动', onOk: 付好以后做什么, onCancel: 关掉支付弹层以后做什么 })
   纯前端演示：不会真的扣款，不会唤起微信
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var job = null, timer = 0;
  var load = $('wxload');

  function loading(on) {
    load.classList.toggle('is-on', on);
    load.setAttribute('aria-hidden', String(!on));
  }
  /* 换页、返回时调用：把「支付中」收掉。付款已经点过、但还没出结果就离开的，按没付成处理 */
  NN.hideLoading = function () {
    clearTimeout(timer);
    loading(false);
  };
  NN.pay = function (opt) {
    job = opt;
    if (!(opt.amount > 0)) { finish(); return; }          // 免费的不用付款，直接成功
    $('wxMch').textContent = opt.title || '牛牛运动';
    $('wxAmt').textContent = Number(opt.amount).toFixed(2);
    NN.openSheet('wxpay');
  };
  function finish() {
    var j = job;
    job = null;
    if (j && j.onOk) j.onOk();
  }
  $('wxPay').addEventListener('click', function () {
    var j = job;
    job = null;                                           // 先拿走，避免关弹层时被当成「取消」
    NN.closeSheet(true);
    job = j;
    loading(true);
    clearTimeout(timer);
    timer = setTimeout(function () { loading(false); finish(); }, 1500);
  });
  NN.hooks['sheet-wxpay'] = {
    leave: function () {                                  // 点 × 或暗处关掉：没付款
      var j = job;
      job = null;
      if (j && j.onCancel) j.onCancel();
    }
  };
})();
