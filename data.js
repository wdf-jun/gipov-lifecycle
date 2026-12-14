/* ============================================================
 * G-IPO-V 单 SKU 生命周期跟踪 · 原型数据与规则引擎
 * 口径：需求文档 V0.1（阈值可回测，统计量为占位实现）
 * ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 基础工具 ---------- */
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const mKey = (y, m) => y + '-' + pad(m);
  const parseM = s => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); };
  const fmtM = v => mKey(Math.floor(v / 12), (v % 12) + 1);
  const addM = (s, n) => fmtM(parseM(s) + n);
  const diffM = (a, b) => parseM(a) - parseM(b);           // a - b（月）
  const num = (v, d = 0) => (v === null || v === undefined || isNaN(v)) ? '—'
    : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const absPct = v => (v === null || v === undefined || isNaN(v)) ? '—' : Math.abs(v).toFixed(1) + '%';
  const pct = v => (v === null || v === undefined || isNaN(v)) ? '—'
    : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';

  /* ---------- 目录与 SKU 主数据 ---------- */
  let CUTOFF = '2026-11';                                   // 数据截止月（原型固定）
  const MONTHS = [];
  for (let i = 23; i >= 0; i--) MONTHS.push(addM(CUTOFF, -i));

  const CATS = [
    { cat2: '陶瓷洁具', cat3: '智能马桶' },
    { cat2: '陶瓷洁具', cat3: '普通马桶' },
    { cat2: '浴室柜', cat3: '金钢木浴室柜' },
    { cat2: '浴室柜', cat3: '实木浴室柜' },
    { cat2: '卫浴大五金', cat3: '淋浴花洒' },
    { cat2: '卫浴大五金', cat3: '厨房龙头' },
    { cat2: '卫浴大五金', cat3: '手工水槽' }
  ];

  /* 每行：编码, 名称, 三级分类, 上市月, 趋势, 首销目标(件), 备注 */
  const RAW = [
    ['RF-7126', '智能马桶 · 一体机 Pro', '智能马桶', '2026-02', 'grow', 420],
    ['RF-7128', '智能马桶 · 一体机 标准版', '智能马桶', '2025-11', 'stable', 900],
    ['RF-7120', '智能马桶 · 轻智能', '智能马桶', '2026-06', 'ramp', 900],
    ['RF-7115', '智能马桶 · 老款', '智能马桶', '2024-09', 'decline', 1200],
    ['RF-7101', '智能马桶 · 无水箱', '智能马桶', '2026-08', 'ramp', null],

    ['RF-T230', '普通马桶 · 虹吸式', '普通马桶', '2025-03', 'stable', 1500],
    ['RF-T210', '普通马桶 · 节水型', '普通马桶', '2024-11', 'decline', 1800],

    ['50011', '金钢木浴室柜 800', '金钢木浴室柜', '2025-05', 'grow', 600],
    ['50013', '金钢木浴室柜 1000', '金钢木浴室柜', '2025-07', 'stable', 520],
    ['50016', '金钢木浴室柜 1200', '金钢木浴室柜', '2026-01', 'ramp', 380],
    ['50018', '金钢木浴室柜 900 左盆', '金钢木浴室柜', '2024-12', 'decline', 700],

    ['RF-W301', '实木浴室柜 900', '实木浴室柜', '2026-03', 'ramp', 780],
    ['RF-W305', '实木浴室柜 1000', '实木浴室柜', '2025-09', 'stable', 300],

    ['RF-S1800', '恒温花洒套装', '淋浴花洒', '2026-04', 'grow', 500],
    ['RF-S1750', '增压花洒套装', '淋浴花洒', '2025-06', 'stable', 800],
    ['RF-S1600', '基础花洒', '淋浴花洒', '2024-08', 'collapse', 1200],

    ['RF-K30', '厨房抽拉龙头', '厨房龙头', '2026-05', 'grow', 450],
    ['RF-K28', '厨房龙头 · 高抛', '厨房龙头', '2025-10', 'stable', 620],
    ['RF-K20', '厨房龙头 · 基础', '厨房龙头', '2024-10', 'decline', 900],

    ['RF-S1', '手工单槽 680', '手工水槽', '2026-07', 'ramp', 760],
    ['RF-S3', '手工双槽 800', '手工水槽', '2025-12', 'stable', 350],
    ['RF-S5', '手工单槽 750 加厚', '手工水槽', '2026-09', 'ramp', 560],
    ['RF-7105', '智能马桶 · 语音款', '智能马桶', '2025-04', 'stable', 760],
    ['RF-7108', '智能马桶 · 座圈加热', '智能马桶', '2025-08', 'grow', 640],
    ['RF-T220', '普通马桶 · 小户型', '普通马桶', '2025-08', 'stable', 900],
    ['RF-T205', '普通马桶 · 工程款', '普通马桶', '2026-02', 'ramp', 1100],
    ['50015', '金钢木浴室柜 1100', '金钢木浴室柜', '2025-10', 'stable', 420],
    ['50019', '金钢木浴室柜 600 小户型', '金钢木浴室柜', '2026-03', 'ramp', 700],
    ['RF-W310', '实木浴室柜 1200', '实木浴室柜', '2025-06', 'stable', 360],
    ['RF-W302', '实木浴室柜 800', '实木浴室柜', '2026-06', 'ramp', 620],
    ['RF-S1720', '花洒套装 · 恒温基础', '淋浴花洒', '2025-12', 'stable', 560],
    ['RF-S1850', '花洒 · 智能数显', '淋浴花洒', '2026-07', 'ramp', 640],
    ['RF-K25', '厨房龙头 · 抽拉基础', '厨房龙头', '2025-04', 'stable', 580],
    ['RF-K32', '厨房龙头 · 感应款', '厨房龙头', '2026-08', 'ramp', 520],
    ['RF-S2', '手工双槽 780', '手工水槽', '2025-08', 'stable', 300],
    ['RF-S4', '手工单槽 600', '手工水槽', '2026-04', 'ramp', 620]
  ];

  const cat2Of = cat3 => (CATS.find(c => c.cat3 === cat3) || {}).cat2 || '未分类';

  /* 确定性伪随机（同一数据每次刷新一致） */
  function rnd(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

  const skus = RAW.map((r, i) => ({
    code: r[0], name: r[1], cat3: r[2], cat2: cat2Of(r[2]),
    launch: r[3] + '-15', trend: r[4],
    status: '在跟', seq: i
  }));

  /* ---------- 月度销量生成 ---------- */
  function genSales(sku) {
    const months = [];
    const start = parseM(sku.launch.slice(0, 7));
    const end = parseM(CUTOFF);
    let base = 40 + (sku.seq % 5) * 18;
    for (let m = start; m <= end; m++) {
      const age = m - start;
      let q = base;
      if (sku.trend === 'ramp') q = base * (0.55 + age * 0.22);
      else if (sku.trend === 'grow') q = base * (1 + age * 0.075);
      else if (sku.trend === 'stable') q = base * (1 + Math.sin(age / 2.2) * 0.06);
      else if (sku.trend === 'decline') q = base * Math.pow(0.93, age);
      else if (sku.trend === 'collapse') q = base * Math.pow(0.80, Math.max(0, age - 4));
      q = Math.max(0, Math.round(q * (0.92 + rnd(sku.seq * 7 + age) * 0.16)));
      const amount = +(q * (0.085 + rnd(sku.seq + age) * 0.03)).toFixed(1); // 万元
      months.push({
        sku: sku.code, month: fmtM(m), age,
        qty: q, amount,
        // 源表字段（原样保留，不重算）
        srcAmountPrev: +(amount * (0.9 + rnd(age + 3) * 0.2)).toFixed(1),
        srcInc: +(amount * (rnd(age + 5) * 0.2 - 0.08)).toFixed(1),
        srcYoy: +(rnd(age + 9) * 40 - 12).toFixed(1),
        srcQtyPrev: Math.max(0, Math.round(q * (0.9 + rnd(age + 11) * 0.2))),
        srcIncQty: Math.round(q * (rnd(age + 13) * 0.2 - 0.08)),
        srcQtyGrowth: +(rnd(age + 17) * 40 - 12).toFixed(1),
        batch: 'B20261101'
      });
    }
    return months;
  }

  const sales = [];
  skus.forEach(s => { s.sales = genSales(s); sales.push.apply(sales, s.sales); });

  /* ---------- 目标 ---------- */
  const targets = skus.filter(s => {
    const r = RAW.find(x => x[0] === s.code); return r[5] !== null;
  }).map(s => {
    const r = RAW.find(x => x[0] === s.code);
    return { code: s.code, type: '首销', value: r[5], memo: '按首批备货与订货计划设定', version: 1, at: '2026-01-05', by: '朱俊' };
  });

  /* ---------- 处理方案 ---------- */
  const plans = [
    { id: 'P-001', code: 'RF-S1600', type: '促销', date: '2026-08-10', content: '门店买赠（购花洒赠毛巾套）', by: '朱俊', linkedWarning: 'W-101' },
    { id: 'P-002', code: 'RF-7115', type: '价格', date: '2026-07-01', content: '老款下调 8%，清库存期间执行', by: '朱俊', linkedWarning: '' },
    { id: 'P-003', code: 'RF-K20', type: '渠道', date: '2026-09-15', content: '新增 3 家县域门店上样', by: '岳峦', linkedWarning: '' },
    { id: 'P-004', code: 'RF-S1800', type: '迭代', date: '2026-10-01', content: '顶喷升级为 300mm，替换旧包装', by: '朱俊', linkedWarning: '' }
  ].map(p => ({ ...p, status: '已生效' }));

  /* 手动置为"退市评估"的 SKU（人工发起） */
  const manualStage = { 'RF-7115': '退市评估期' };

  /* ---------- 计算：系列与同品类 ---------- */
  function seriesOf(code) { return sales.filter(s => s.sku === code && s.month <= CUTOFF).sort((a, b) => a.month < b.month ? -1 : 1); }
  function peersOf(code) {
    const sku = skus.find(s => s.code === code);
    return skus.filter(s => s.cat3 === sku.cat3 && s.code !== code);
  }
  function median(arr) {
    if (!arr.length) return null;
    const a = arr.slice().sort((x, y) => x - y), m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function qtl(arr, p) {
    if (!arr.length) return null;
    const a = arr.slice().sort((x, y) => x - y);
    const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
    return lo === hi ? a[lo] : a[lo] + (a[hi] - a[lo]) * (i - lo);
  }
  /* 同品类在"同月龄"上的中位数与分位（原型口径） */
  function catStatAtAge(cat3, age) {
    const vals = [];
    skus.filter(s => s.cat3 === cat3).forEach(s => {
      let rec = s.sales.find(x => x.month === addM(s.launch.slice(0, 7), age));
      if (!rec) rec = s.sales.find(x => Math.abs(x.age - age) <= 1);
      if (rec) vals.push(rec.qty);
    });
    return { n: vals.length, median: median(vals), p25: qtl(vals, 0.25), p75: qtl(vals, 0.75) };
  }

  /* ---------- 判定引擎 ---------- */
  function targetOf(code) { return targets.find(t => t.code === code) || null; }

  function judge(sku, cutoff) {
    const s = sku.sales.filter(x => x.month <= cutoff);
    const age = diffM(cutoff, sku.launch.slice(0, 7));
    const t = targetOf(sku.code);
    const cum = s.filter(x => x.age < 6).reduce((a, b) => a + b.qty, 0);   // 导入期累计
    const progress = (t && t.value) ? +(cum / t.value * 100).toFixed(1) : null;
    const peers = peersOf(sku.code);
    const stat = catStatAtAge(sku.cat3, Math.max(0, age));
    const statPrev = catStatAtAge(sku.cat3, Math.max(0, age - 1));
    const out = { stage: '导入期', rule: '', dev: null, missing: [], stat };

    /* 缺项判断 */
    if (!s.length) { out.stage = '待判定'; out.missing.push('该 SKU 无月度数据'); out.rule = '无数据，暂不判定'; return out; }
    if (!t) out.missing.push('首销目标');
    if (stat.n < 3) out.missing.push('同品类样本不足（' + stat.n + ' 个）');

    /* 近 3 月 vs 前 3 月 */
    const last3 = s.filter(x => diffM(cutoff, x.month) <= 2);
    const prev3 = s.filter(x => { const d = diffM(cutoff, x.month); return d >= 3 && d <= 5; });
    const avg = a => a.length ? a.reduce((x, y) => x + y.qty, 0) / a.length : null;
    const l3 = avg(last3), p3 = avg(prev3);
    const growth = (l3 !== null && p3) ? +((l3 - p3) / p3 * 100).toFixed(1) : null;
    const catGrowth = (stat.median !== null && statPrev.median) ? +((stat.median - statPrev.median) / statPrev.median * 100).toFixed(1) : null;
    if (stat.median) out.dev = +((25 * 0 + (l3 || 0) - stat.median) / stat.median * 100).toFixed(1);

    const owners = [];
    /* 导入期（0–6 月龄） */
    if (age < 3) {
      out.stage = '导入期'; out.rule = '上市 ' + age + ' 月龄，未到 3 月节点'; return out;
    }
    if (age <= 6) {
      if (!t) { out.stage = '待判定'; out.rule = '缺首销目标，3/6 月节点无法判断'; return out; }
      if (age >= 3 && progress !== null && progress >= 80 && growth !== null && catGrowth !== null && growth > catGrowth) {
        out.stage = '成长期';
        out.rule = '3 月节点：累计 ' + num(cum) + ' 件（' + progress + '%）≥ 目标 80%，且本品 ' + pct(growth) + ' > 同品类 ' + pct(catGrowth);
        return out;
      }
      if (age >= 6) {
        const dev = (progress !== null && growth !== null && catGrowth !== null) ? growth - catGrowth : null;
        if (progress !== null && progress >= 60 && dev !== null && Math.abs(dev) <= 10) {
          out.stage = '成熟期';
          out.rule = '6 月节点：累计 ' + progress + '% ≥ 60%，与同品类相差 ' + pct(dev) + '（在 ±10% 内）';
          return out;
        }
        if (progress !== null && progress < 60 && dev !== null && dev < -10) {
          out.stage = '衰退观察期';
          out.rule = '6 月节点：累计 ' + progress + '% < 60%，且低于同品类 ' + absPct(dev) + '（>10%）';
          return out;
        }
      }
      out.stage = '导入期';
      out.rule = '导入期内，3 月节点条件未满足；累计 ' + (progress !== null ? progress + '%' : '—') + '，距目标 ' + (progress !== null ? (t.value - cum) + ' 件' : '—');
      return out;
    }

    /* 6 月龄以上：按趋势 + 同品类 */
    if (stat.n < 3 && age <= 12) {
      out.stage = '待判定';
      out.rule = '同品类对照仅 ' + stat.n + ' 个样本（<3），不作阶段判定';
      return out;
    }
    const lowSample = stat.n < 3;
    const dev = (growth !== null && catGrowth !== null) ? growth - catGrowth : null;
    if (growth !== null && growth > 10 && (catGrowth === null || growth > catGrowth)) {
      out.stage = '成长期';
      out.rule = '近 3 月均值 ' + num(l3) + ' 件，较前 3 月 ' + pct(growth) + '（>10%）' + (lowSample ? '；同品类样本不足，仅按自身趋势' : '，同品类 ' + pct(catGrowth));
      if (lowSample) out.missing.push('同品类样本不足（' + stat.n + ' 个），趋势结论仅参考');
      return out;
    }
    if (growth !== null && growth >= -10 && growth <= 10) {
      out.stage = '成熟期';
      out.rule = '近 3 月环比 ' + pct(growth) + '（在 −10%~+10% 内），同品类 ' + pct(catGrowth);
      return out;
    }
    if (growth !== null && growth < -10) {
      if (dev !== null && dev < -10) {
        out.stage = '衰退观察期';
        out.rule = '近 3 月 ' + pct(growth) + '，低于同品类 ' + absPct(dev) + '（>10%）';
        return out;
      }
      out.stage = '成熟期';
      out.rule = '近 3 月 ' + pct(growth) + '，但同品类同步下滑，未偏离';
      return out;
    }
    out.stage = '待判定';
    out.rule = '数据窗口不足，暂不判定';
    return out;
  }

  /* 覆盖：人工发起退市评估 */
  function stageOf(sku) {
    const auto = judge(sku, CUTOFF);
    if (manualStage[sku.code]) {
      return { ...auto, stage: manualStage[sku.code], rule: auto.rule + '；负责人已于 2026-10 发起退出评估' };
    }
    return auto;
  }

  /* 阶段历史（逐月判定，压缩连续） */
  function historyOf(sku) {
    const list = [];
    sku.sales.forEach(rec => {
      const j = judge(sku, rec.month);
      if (!list.length || list[list.length - 1].stage !== j.stage) {
        list.push({ month: rec.month, stage: j.stage, rule: j.rule, back: list.length > 0 });
      }
    });
    return list;
  }

  /* 预警生成 */
  let wSeq = 100;
  function buildWarnings(list) {
    const out = [];
    list.forEach(sku => {
      const m = metricsOf(sku);
      if (!m) return;
      const st = m.stage;
      if (st === '退市评估期') {
        out.push({ id: 'W-' + (++wSeq), code: sku.code, name: sku.name, level: '红', month: CUTOFF,
          cond: '负责人发起退出评估', evidence: '近 3 月环比 ' + pct(m.growth) + '，同品类 ' + pct(m.catGrowth),
          missing: '保本量/库存/退货率（首版不采集）', advice: '核对经营结论，决定继续观察或停止经营', status: '未处理' });
      } else if (st === '衰退观察期') {
        out.push({ id: 'W-' + (++wSeq), code: sku.code, name: sku.name, level: '红', month: CUTOFF,
          cond: '连续低于同品类 10% 以上', evidence: '近 3 月 ' + pct(m.growth) + '，低于同品类 ' + absPct(m.dev || 0),
          missing: '', advice: '核查促销结束/迭代替代/渠道铺货；3 个月内持续恶化则发起退出评估', status: '未处理' });
      }
      if (m.progress !== null && m.progress < 60 && st === '导入期') {
        out.push({ id: 'W-' + (++wSeq), code: sku.code, name: sku.name, level: '黄', month: CUTOFF,
          cond: '导入期目标进度不足 60%', evidence: '累计 ' + num(m.cum) + ' 件 / 目标 ' + num(m.target) + ' 件（' + m.progress + '%）',
          missing: '', advice: '评估首批订货节奏与铺货进度，供人工判断', status: '未处理' });
      }
      if (st === '待判定' && m.missing.length) {
        out.push({ id: 'W-' + (++wSeq), code: sku.code, name: sku.name, level: '蓝', month: CUTOFF,
          cond: '数据不足，暂不判定', evidence: '当前阶段：待判定', missing: m.missing.join('；'),
          advice: '补齐缺项后自动重算，不影响其他展示', status: '未处理' });
      }
    });
    return out;
  }

  /* 汇总指标 */
  let metricsCache = {};
  function metricsOf(sku) {
    if (metricsCache[sku.code]) return metricsCache[sku.code];
    const j = stageOf(sku);
    const t = targetOf(sku.code);
    const s = sku.sales;
    const cum = s.filter(x => x.age < 6).reduce((a, b) => a + b.qty, 0);   // 导入期累计
    const totalCum = s.reduce((a, b) => a + b.qty, 0);                     // 全周期累计
    const last = s[s.length - 1] || {};
    const last3 = s.filter(x => diffM(CUTOFF, x.month) <= 2);
    const prev3 = s.filter(x => { const d = diffM(CUTOFF, x.month); return d >= 3 && d <= 5; });
    const avg = a => a.length ? a.reduce((x, y) => x + y.qty, 0) / a.length : null;
    const l3 = avg(last3), p3 = avg(prev3);
    const growth = (l3 !== null && p3) ? +((l3 - p3) / p3 * 100).toFixed(1) : null;
    const cat = catStatAtAge(sku.cat3, Math.max(0, diffM(CUTOFF, sku.launch.slice(0, 7))));
    const catPrev = catStatAtAge(sku.cat3, Math.max(0, diffM(CUTOFF, sku.launch.slice(0, 7)) - 1));
    const catGrowth = (cat.median !== null && catPrev.median) ? +((cat.median - catPrev.median) / catPrev.median * 100).toFixed(1) : null;
    const m = {
      ...j,
      code: sku.code, name: sku.name, cat2: sku.cat2, cat3: sku.cat3, launch: sku.launch,
      age: diffM(CUTOFF, sku.launch.slice(0, 7)),
      cum, totalCum, lastQty: last.qty || 0,
      target: t ? t.value : null,
      progress: (t && t.value) ? +(cum / t.value * 100).toFixed(1) : null,
      gap: t ? t.value - cum : null,
      growth, catGrowth, catN: cat.n, catMed: cat.median,
      dev: (cat.median && growth !== null && catGrowth !== null) ? +(growth - catGrowth).toFixed(1) : null,
      missing: j.missing,
      lastMonth: last.month || CUTOFF
    };
    metricsCache[sku.code] = m;
    return m;
  }

  let METRICS = skus.map(metricsOf);
  let WARNINGS = buildWarnings(skus);

  function recomputeAll() {
    metricsCache = {};
    METRICS = skus.map(metricsOf);
    WARNINGS = buildWarnings(skus);
  }

  /* ---------- 导出 ---------- */
  global.DB = {
    get CUTOFF() { return CUTOFF; },
    MONTHS, CATS, skus, sales, targets, plans,
    get metrics() { return METRICS; },
    get warnings() { return WARNINGS; },
    setCutoff(m) { CUTOFF = m; recomputeAll(); return { metrics: METRICS, warnings: WARNINGS }; },
    metricsOf, seriesOf, peersOf, catStatAtAge, judge, stageOf, historyOf, targetOf,
    fmt: { num, pct, addM, diffM, parseM, mKey },
    setWarningStatus(id, status, note) {
      const w = WARNINGS.find(x => x.id === id);
      if (w) { w.status = status; w.note = note; w.handledAt = '2026-12-08'; }
    },
    addPlan(p) {
      p.id = 'P-' + String(plans.length + 1).padStart(3, '0');
      p.status = '已生效';
      plans.unshift(p);
      return p;
    },
    upsertTarget(t) {
      const old = targets.find(x => x.code === t.code);
      if (old) { old.value = t.value; old.memo = t.memo; old.version++; old.at = '2026-12-08'; }
      else targets.push({ ...t, version: 1, at: '2026-12-08' });
      delete metricsCache[t.code];
      const s = skus.find(x => x.code === t.code);
      if (s) { const nm = metricsOf(s); const i = METRICS.findIndex(m => m.code === t.code); if (i >= 0) METRICS.splice(i, 1, nm); }
    },
    addBatchMeta(b) { /* 原型不落库，仅提示 */ return b; },
    recomputeAll
  };
})(window);
