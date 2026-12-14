/* ============================================================
 * API 适配层：把业务后端 /api/state 映射成与 data.js 相同的 DB 接口
 * 仅当通过 http(s) 访问时生效；file:// 打开仍用 data.js 的演示数据
 * ============================================================ */
(function () {
  'use strict';
  if (location.protocol === 'file:') return;

  const F = {
    num: (v, d = 0) => (v === null || v === undefined || isNaN(v)) ? '—'
      : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d }),
    pct: v => (v === null || v === undefined || isNaN(v)) ? '—'
      : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%',
    addM: (s, n) => { const [y, m] = s.split('-').map(Number); const v = y * 12 + (m - 1) + n; return Math.floor(v / 12) + '-' + String(v % 12 + 1).padStart(2, '0'); },
    diffM: (a, b) => { const p = s => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); }; return p(a) - p(b); },
    parseM: s => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); },
    mKey: (y, m) => y + '-' + String(m).padStart(2, '0')
  };

  const state = { metrics: [], warnings: [], skus: [], targets: [], plans: [], months: [], cats: [],
                  series: {}, history: {}, catStat: {}, bySku: {}, cutoff: null, config: {}, batches: [] };

  function install(st) {
    state.cutoff = st.cutoff;
    state.months = st.months || [];
    state.skus = st.skus || [];
    state.targets = st.targets || [];
    state.plans = st.plans || [];
    state.metrics = st.metrics || [];
    state.warnings = st.warnings || [];
    state.series = st.series || {};
    state.history = st.history || {};
    state.catStat = st.catStat || {};
    state.config = st.config || {};
    state.batches = st.batches || [];
    state.bySku = {};
    state.metrics.forEach(m => { state.bySku[m.code] = m; });
    state.skuByCode = {};
    state.skus.forEach(s => { state.skuByCode[s.code] = s; });
  }

  async function getState(cutoff) {
    const r = await fetch('/api/state' + (cutoff ? '?cutoff=' + encodeURIComponent(cutoff) : ''));
    if (!r.ok) throw new Error('载入状态失败：' + r.status);
    const st = await r.json();
    install(st);
    return st;
  }

  async function post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.detail || j.msg || ('请求失败：' + r.status));
    return j;
  }

  window.DB = {
    get CUTOFF() { return state.cutoff; },
    get MONTHS() { return state.months; },
    get CATS() { return state.cats; },
    get skus() { return state.skus; },
    get targets() { return state.targets; },
    get plans() { return state.plans; },
    get metrics() { return state.metrics; },
    get batches() { return state.batches; },
    get warnings() { return state.warnings; },
    fmt: F,
    metricsOf: code => state.bySku[code] || null,
    stageOf: code => state.bySku[code] || null,
    seriesOf: code => state.series[code] || [],
    historyOf: code => state.history[code] || [],
    targetOf: code => state.targets.find(t => t.code === code) || null,
    peersOf: code => {
      const s = state.skuByCode[code];
      return s ? state.skus.filter(x => x.cat3 === s.cat3 && x.code !== code) : [];
    },
    catStatAtAge: (cat3, age) => {
      const any = state.skus.find(s => s.cat3 === cat3);
      const map = any ? (state.catStat[any.code] || {}) : {};
      return map[String(age)] || { n: 0, median: null, p25: null, p75: null };
    },
    setCutoff: async (m) => { const st = await getState(m); return { metrics: st.metrics, warnings: st.warnings }; },
    refresh: async () => { const st = await getState(state.cutoff); return { metrics: st.metrics, warnings: st.warnings }; },
    setWarningStatus: (id, status, note) => post('/api/warnings/' + encodeURIComponent(id), { status, note }).then(async () => {
      const w = state.warnings.find(x => x.id === id);
      if (w) { w.status = status; w.note = note; }
      return { ok: true };
    }),
    addPlan: (p) => post('/api/plans', p).then(async () => { await getState(state.cutoff); return { ok: true }; }),
    upsertTarget: (t) => post('/api/targets', { ...t, cutoff: state.cutoff }).then(async () => { await getState(state.cutoff); return { ok: true }; }),
    importValidate: async (file, month) => {
      const fd = new FormData();
      fd.append('file', file); fd.append('month', month);
      const r = await fetch('/api/import/validate', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || '校验失败');
      return j;
    },
    importCommit: async (file, month) => {
      const fd = new FormData();
      fd.append('file', file); fd.append('month', month); fd.append('by', '朱俊');
      const r = await fetch('/api/import/commit', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || j.msg || '入账失败');
      await getState(state.cutoff);
      return j;
    },
    recompute: (cutoff) => post('/api/recompute', { cutoff: cutoff || state.cutoff })
  };

  window.__dbReady = getState(null).catch(e => {
    console.error(e);
    document.body.insertAdjacentHTML('afterbegin',
      '<div style="padding:10px 16px;background:#FDF2F2;color:#A81425;font-size:13px;border-bottom:1px solid #F5C6CB">' +
      '数据载入失败：' + e.message + '（请确认服务已启动）</div>');
  });
})();
