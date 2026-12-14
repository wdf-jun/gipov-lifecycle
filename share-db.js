/* 只读分享版：数据来自 state.js 快照，所有写操作被拒绝 */
(function () {
  'use strict';
  window.__SHARE__ = true;
  const ALL = window.__SHARE_STATE || {};
  const CUTS = Object.keys(ALL).sort().reverse();
  const F = (window.DB && window.DB.fmt) || {};

  let st = ALL[CUTS[0]] || { metrics: [], warnings: [], skus: [], targets: [], plans: [],
                             months: [], cats: [], series: {}, history: {}, catStat: {}, batches: [] };
  const bySku = () => { const m = {}; (st.metrics || []).forEach(x => m[x.code] = x); return m; };

  function readOnly() {
    if (window.Vue && Vue.prototype.$message) Vue.prototype.$message.warning('只读分享版：请在本地系统内操作');
    return Promise.reject(new Error('只读分享版'));
  }

  window.DB = {
    get CUTOFF() { return st.cutoff; },
    get MONTHS() { return st.months || []; },
    get CATS() { return st.cats || []; },
    get skus() { return st.skus || []; },
    get targets() { return st.targets || []; },
    get plans() { return st.plans || []; },
    get metrics() { return st.metrics || []; },
    get warnings() { return st.warnings || []; },
    get batches() { return st.batches || []; },
    fmt: F,
    metricsOf: code => bySku()[code] || null,
    stageOf: code => bySku()[code] || null,
    seriesOf: code => (st.series || {})[code] || [],
    historyOf: code => (st.history || {})[code] || [],
    targetOf: code => (st.targets || []).find(t => t.code === code) || null,
    peersOf: code => {
      const s = (st.skus || []).find(x => x.code === code);
      return s ? (st.skus || []).filter(x => x.cat3 === s.cat3 && x.code !== code) : [];
    },
    catStatAtAge: (cat3, age) => {
      const any = (st.skus || []).find(s => s.cat3 === cat3);
      const map = any ? ((st.catStat || {})[any.code] || {}) : {};
      return map[String(age)] || { n: 0, median: null, p25: null, p75: null };
    },
    setCutoff: (m) => {
      if (ALL[m]) { st = ALL[m]; return Promise.resolve({ metrics: st.metrics, warnings: st.warnings }); }
      return Promise.resolve({ metrics: st.metrics, warnings: st.warnings });
    },
    refresh: () => Promise.resolve({ metrics: st.metrics, warnings: st.warnings }),
    setWarningStatus: readOnly,
    addPlan: readOnly,
    upsertTarget: readOnly,
    importValidate: readOnly,
    importCommit: readOnly,
    recompute: readOnly
  };

  // 只读横幅
  document.addEventListener('DOMContentLoaded', function () {
    const hdr = document.querySelector('.hdr');
    if (!hdr) return;
    const bar = document.createElement('div');
    bar.textContent = '只读分享版 · 演示数据快照 ' + st.cutoff + ' · 上传 / 改目标 / 关预警请在本地系统操作';
    bar.style.cssText = 'background:#FFF7E6;color:#8A5A00;font-size:12px;line-height:28px;' +
      'padding:0 16px;border-bottom:1px solid #F0D9A8;position:sticky;top:0;z-index:50';
    hdr.parentNode.insertBefore(bar, hdr.nextSibling);
  });
})();
