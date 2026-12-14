/* ============================================================
 * 原型交互层 · 第二部（P3 上传 / P4 目标与方案 / P5 方案观察 + 根实例）
 * ============================================================ */
(function () {
  'use strict';
  const DB = window.DB;
  const F = DB.fmt;
  const LEVEL = { 红: 'danger', 黄: 'warning', 蓝: '' };

  /* ══════════════════════ P4 目标与方案 ══════════════════════ */
  Vue.component('page-target', {
    props: ['metrics', 'role'],
    data() {
      return {
        tab: 'target',
        tForm: { code: '', value: 500, memo: '', reason: '' },
        pForm: { code: '', type: '促销', date: '2026-12-08', content: '', link: '' },
        tRules: {
          code: [{ required: true, message: '请选择 SKU', trigger: 'change' }],
          value: [{ required: true, message: '请填写目标值', trigger: 'blur' },
                  { validator: (r, v, cb) => v > 0 ? cb() : cb(new Error('目标值需大于 0')), trigger: 'blur' }],
          memo: [{ required: true, message: '请填写目标口径，便于回查', trigger: 'blur' }]
        },
        pRules: {
          code: [{ required: true, message: '请选择 SKU', trigger: 'change' }],
          date: [{ required: true, message: '请选择实施日期', trigger: 'change' }],
          content: [{ required: true, message: '请填写方案内容', trigger: 'blur' }]
        },
        planTypes: ['促销', '渠道', '价格', '迭代', '陈列', '培训', '其他']
      };
    },
    computed: {
      skuOptions() { return (this.metrics || []).map(m => ({ value: m.code, label: m.code + ' · ' + m.name })); },
      targets() {
        return DB.targets.map(t => {
          const m = (this.metrics || []).find(x => x.code === t.code) || {};
          return { ...t, name: m.name || '', progress: m.progress };
        });
      },
      plans() {
        return DB.plans.map(p => {
          const m = (this.metrics || []).find(x => x.code === p.code) || {};
          return { ...p, name: m.name || '' };
        });
      },
      editingTarget() { return DB.targets.find(t => t.code === this.tForm.code) || null; }
    },
    watch: {
      'tForm.code'(c) {
        const t = DB.targets.find(x => x.code === c);
        if (t) { this.tForm.value = t.value; this.tForm.memo = t.memo; }
        else { this.tForm.value = 500; this.tForm.memo = '按首批备货与订货计划设定'; }
      }
    },
    methods: {
      saveTarget() {
        this.$refs.tForm.validate(async ok => {
          if (!ok) return;
          if (this.editingTarget && !this.tForm.reason.trim()) { this.$message.warning('修订目标需填写原因'); return; }
          try {
            await DB.upsertTarget({ code: this.tForm.code, type: '首销', value: +this.tForm.value,
                                     memo: this.tForm.memo, reason: this.tForm.reason });
            if (this.$root.applyDb) this.$root.applyDb();
            this.$emit('refresh');
            this.$message.success('目标已保存（版本 +1，历史版本保留）');
          } catch (e) { this.$message.error(e.message); }
        });
      },
      resetT() { this.$refs.tForm.resetFields(); },
      savePlan() {
        this.$refs.pForm.validate(async ok => {
          if (!ok) return;
          try {
            await DB.addPlan({ code: this.pForm.code, type: this.pForm.type, date: this.pForm.date,
                               content: this.pForm.content, by: '朱俊', link: this.pForm.link || '' });
            if (this.$root.applyDb) this.$root.applyDb();
            this.$emit('refresh');
            this.pForm.content = '';
            this.$message.success('方案已录入');
          } catch (e) { this.$message.error(e.message); }
        });
      },
      viewObserve() { this.$emit('nav', 'observe'); }
    },
    template: `
    <div>
      <div class="page-hd"><h2>目标与方案 <small>首销目标 · 处理方案</small></h2></div>

      <el-tabs v-model="tab" class="tabs-line">
        <el-tab-pane label="首销目标" name="target">
          <div class="grid-2">
            <div class="panel">
              <div class="panel-hd">录入 / 修订目标</div>
              <div class="panel-bd">
                <el-form ref="tForm" :model="tForm" :rules="tRules" label-width="92px" size="small">
                  <el-form-item label="SKU" prop="code">
                    <el-select v-model="tForm.code" filterable placeholder="选择 SKU" style="width:100%">
                      <el-option v-for="o in skuOptions" :key="o.value" :label="o.label" :value="o.value"></el-option>
                    </el-select>
                  </el-form-item>
                  <el-form-item label="首销目标" prop="value">
                    <el-input-number v-model="tForm.value" :min="1" :step="10" style="width:160px"></el-input-number>
                    <span class="muted" style="margin-left:6px">件（导入期累计）</span>
                  </el-form-item>
                  <el-form-item label="口径说明" prop="memo">
                    <el-input v-model="tForm.memo" placeholder="例：按首批备货与订货计划设定"></el-input>
                  </el-form-item>
                  <el-form-item label="修订原因" v-if="editingTarget">
                    <el-input v-model="tForm.reason" placeholder="修订需填写原因，仅影响修订月及之后"></el-input>
                  </el-form-item>
                  <el-form-item>
                    <el-button type="primary" size="small" @click="saveTarget">{{ editingTarget ? '保存修订' : '保存目标' }}</el-button>
                    <el-button size="small" @click="resetT">重置</el-button>
                    <span class="form-note" style="margin-left:8px" v-if="editingTarget">当前版本 v{{ editingTarget.version }} · 录入 {{ editingTarget.at }}</span>
                  </el-form-item>
                </el-form>
                <el-alert type="info" :closable="false" title="首销目标是导入期预期累计销售量，不是月目标，也不是首批下单数量。"></el-alert>
              </div>
            </div>

            <div class="panel">
              <div class="panel-hd">目标清单 <span class="sub">{{ targets.length }} 个 SKU</span></div>
              <div class="panel-bd" style="padding:0">
                <el-table :data="targets" size="small" max-height="420">
                  <el-table-column label="SKU" min-width="150">
                    <template slot-scope="s"><div class="num"><b>{{ s.row.code }}</b></div><div class="muted" style="font-size:11px">{{ s.row.name }}</div></template>
                  </el-table-column>
                  <el-table-column prop="value" label="目标(件)" width="90" align="right"></el-table-column>
                  <el-table-column label="进度" width="90" align="right">
                    <template slot-scope="s"><span class="num">{{ s.row.progress === null ? '—' : s.row.progress + '%' }}</span></template>
                  </el-table-column>
                  <el-table-column prop="version" label="版本" width="66" align="center"></el-table-column>
                  <el-table-column prop="at" label="更新时间" width="100"></el-table-column>
                </el-table>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="处理方案" name="plan">
          <div class="grid-2">
            <div class="panel">
              <div class="panel-hd">录入方案</div>
              <div class="panel-bd">
                <el-form ref="pForm" :model="pForm" :rules="pRules" label-width="92px" size="small">
                  <el-form-item label="SKU" prop="code">
                    <el-select v-model="pForm.code" filterable placeholder="选择 SKU" style="width:100%">
                      <el-option v-for="o in skuOptions" :key="o.value" :label="o.label" :value="o.value"></el-option>
                    </el-select>
                  </el-form-item>
                  <el-form-item label="方案类型">
                    <el-radio-group v-model="pForm.type" size="mini">
                      <el-radio-button v-for="t in planTypes" :key="t" :label="t"></el-radio-button>
                    </el-radio-group>
                  </el-form-item>
                  <el-form-item label="实施日期" prop="date">
                    <el-date-picker v-model="pForm.date" type="date" value-format="yyyy-MM-dd" style="width:180px"></el-date-picker>
                    <span class="form-note" style="margin-left:6px">不得晚于今天，不得早于上市日期</span>
                  </el-form-item>
                  <el-form-item label="方案内容" prop="content">
                    <el-input type="textarea" :rows="3" v-model="pForm.content" placeholder="做了什么：门店买赠 / 下调 8% / 新增县域门店上样"></el-input>
                  </el-form-item>
                  <el-form-item label="关联预警">
                    <el-select v-model="pForm.link" clearable placeholder="可选：选择未关闭预警" style="width:100%">
                      <el-option v-for="w in $root.warnings.filter(x=>x.status!=='已关闭')" :key="w.id"
                                 :label="w.id + ' · ' + w.code + ' · ' + w.cond" :value="w.id"></el-option>
                    </el-select>
                  </el-form-item>
                  <el-form-item>
                    <el-button type="primary" size="small" @click="savePlan">保存方案</el-button>
                    <el-button size="small" @click="$emit('nav','observe')">去方案观察</el-button>
                  </el-form-item>
                </el-form>
              </div>
            </div>

            <div class="panel">
              <div class="panel-hd">方案清单 <span class="sub">{{ plans.length }} 条</span></div>
              <div class="panel-bd" style="padding:0">
                <el-table :data="plans" size="small" max-height="440">
                  <el-table-column label="SKU" min-width="130">
                    <template slot-scope="s"><div class="num"><b>{{ s.row.code }}</b></div><div class="muted" style="font-size:11px">{{ s.row.name }}</div></template>
                  </el-table-column>
                  <el-table-column prop="type" label="类型" width="70"></el-table-column>
                  <el-table-column prop="date" label="实施" width="104"></el-table-column>
                  <el-table-column prop="content" label="内容" show-overflow-tooltip></el-table-column>
                  <el-table-column label="" width="72" align="right">
                    <template slot-scope="s"><el-button type="text" size="mini" @click="$emit('nav','observe')">观察</el-button></template>
                  </el-table-column>
                </el-table>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>`
  });

  /* ══════════════════════ P5 方案观察 ══════════════════════ */
  Vue.component('page-observe', {
    props: ['metrics', 'cutoff'],
    data() { return { planId: (DB.plans.find(p => p.id === 'P-004') || DB.plans[0]).id, inst: null }; },
    computed: {
      plans() { return DB.plans; },
      plan() { return DB.plans.find(p => p.id === this.planId) || DB.plans[0]; },
      sku() { return DB.skus.find(s => s.code === this.plan.code); },
      sales() { return this.sku ? DB.seriesOf(this.sku.code) : []; },
      baseMonths() {
        if (!this.plan) return [];
        const pm = this.plan.date.slice(0, 7);
        const before = this.sales.filter(r => F.parseM(r.month) < F.parseM(pm)).slice(-3);
        return before;
      },
      baseline() {
        if (!this.baseMonths.length) return null;
        return +(this.baseMonths.reduce((a, b) => a + b.qty, 0) / this.baseMonths.length).toFixed(1);
      },
      after() {
        if (!this.plan) return [];
        const pm = this.plan.date.slice(0, 7);
        return this.sales.filter(r => F.parseM(r.month) >= F.parseM(pm)).slice(0, 3);
      },
      rows() {
        if (this.baseline === null) return [];
        return this.after.map(r => ({ ...r, vs: +(((r.qty - this.baseline) / this.baseline) * 100).toFixed(1) }));
      },
      insufficient() { return this.baseMonths.length < 3 || this.after.length < 1; }
    },
    watch: { planId() { this.$nextTick(this.draw); } },
    mounted() {
      this.$nextTick(this.draw);
      window.addEventListener('resize', this.onResize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(() => { if (this.inst) this.inst.resize(); });
        this.ro.observe(this.$el);
      }
    },
    beforeDestroy() {
      window.removeEventListener('resize', this.onResize);
      if (this.ro) this.ro.disconnect();
      if (this.inst) this.inst.dispose();
    },
    methods: {
      onResize() { if (this.inst) this.inst.resize(); },
      draw() {
        const el = this.$refs.chart; if (!el || this.insufficient) return;
        const months = this.baseMonths.concat(this.after).map(r => r.month);
        const data = this.baseMonths.concat(this.after).map(r => r.qty);
        const pmIdx = this.baseMonths.length;
        const opt = {
          grid: { left: 46, right: 34, top: 30, bottom: 26 },
          tooltip: { trigger: 'axis', textStyle: { fontSize: 11 } },
          xAxis: Object.assign({ type: 'category', data: months, boundaryGap: false }, { axisLine: { lineStyle: { color: '#E4E7ED' } }, axisTick: { show: false }, axisLabel: { fontSize: 10, color: '#8A94A0', hideOverlap: true, margin: 10, formatter: v => String(v).slice(2) } }),
          yAxis: { type: 'value', splitLine: { lineStyle: { color: '#F2F4F7' } }, axisLabel: { fontSize: 10, color: '#8A94A0' } },
          series: [{
            name: '月销量', type: 'line', data, symbol: 'circle', symbolSize: 6,
            lineStyle: { width: 2, color: '#2B6CB0' }, itemStyle: { color: '#2B6CB0' },
            areaStyle: { color: 'rgba(43,108,176,.06)' },
            markLine: {
              symbol: 'none', silent: true,
              lineStyle: { type: 'dashed', color: '#E08B2E' },
              label: { formatter: '基线 ' + this.baseline + ' 件/月', fontSize: 10, color: '#A96517' },
              data: [{ yAxis: this.baseline }]
            },
            markArea: {
              silent: true, itemStyle: { color: 'rgba(43,108,176,.04)' },
              label: { show: true, position: 'insideTop', fontSize: 10, color: '#5A6572', formatter: '实施前' },
              data: [[{ xAxis: months[0] }, { xAxis: months[pmIdx - 1] || months[0] }]]
            }
          }, {
            name: '实施月', type: 'scatter', symbolSize: 0, data: [],
            markLine: {
              symbol: 'none', silent: true,
              lineStyle: { color: '#D7192C', width: 1 },
              label: { formatter: this.plan.date.slice(0, 7), fontSize: 10, color: '#A81425' },
              data: [{ xAxis: months[pmIdx] }]
            }
          }]
        };
        if (this.inst) { this.inst.setOption(opt, true); this.inst.resize(); }
        else { this.inst = echarts.init(el); this.inst.setOption(opt); }
        setTimeout(() => { if (this.inst) this.inst.resize(); }, 80);
      }
    },
    template: `
    <div>
      <div class="page-hd"><h2>方案观察 <small>实施后 1–3 个月销售速率 · 只报数值</small></h2></div>

      <div class="filters" style="margin-bottom:12px">
        <span class="lbl" style="font-size:11.5px;color:#8A94A0">选择方案</span>
        <el-select v-model="planId" size="small" style="width:420px">
          <el-option v-for="p in plans" :key="p.id" :label="p.id + ' · ' + p.code + ' · ' + p.type + ' · ' + p.date" :value="p.id"></el-option>
        </el-select>
        <el-tag size="mini" type="info" v-if="plan">{{ plan.status }}</el-tag>
        <span style="margin-left:auto;font-size:11.5px;color:#8A94A0">基线口径：实施前 3 个完整月平均（待验证 V-04）</span>
      </div>

      <div class="cards" style="grid-template-columns:repeat(4,1fr)">
        <div class="card"><div class="k">方案</div><div class="v" style="font-size:16px">{{ plan.type }}<small>{{ plan.date }}</small></div><div class="lg"><em>{{ plan.content }}</em></div></div>
        <div class="card"><div class="k">基线（实施前 3 月均）</div><div class="v">{{ baseline === null ? '—' : baseline }}<small>件/月</small></div><div class="lg"><em>{{ baseMonths.map(b=>b.month).join(' / ') || '数据不足' }}</em></div></div>
        <div class="card"><div class="k">实施后最新月{{ rows.length ? '（' + rows[rows.length-1].month + '）' : '' }}</div><div class="v">{{ rows.length ? rows[rows.length-1].qty : '—' }}<small>件</small></div><div class="lg"><em v-if="rows.length">相对基线 {{ rows[rows.length-1].vs > 0 ? '+' : '' }}{{ rows[rows.length-1].vs }}%</em></div></div>
        <div class="card"><div class="k">观察月数</div><div class="v">{{ after.length }}<small>月</small></div><div class="lg"><em>系统不判定成败与因果</em></div></div>
      </div>

      <div class="panel" style="margin-bottom:12px">
        <div class="panel-hd">销售速率 <span class="sub">件/月 · 实施前 3 月 + 实施后逐月</span></div>
        <div class="panel-bd">
          <div v-if="insufficient" style="padding:24px 0;text-align:center">
            <i class="el-icon-warning-outline" style="font-size:26px;color:#E08B2E"></i>
            <div style="margin-top:8px;font-size:13px">数据不足，无法计算</div>
            <div class="muted" style="font-size:12px;margin-top:4px">
              缺少 {{ baseMonths.length < 3 ? '实施前 3 个完整月' : '' }}{{ baseMonths.length < 3 && after.length < 1 ? '、' : '' }}{{ after.length < 1 ? '实施后月份' : '' }}；原始月份数据仍可查看。
            </div>
          </div>
          <div v-else class="chart" ref="chart" style="height:260px"></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-hd">逐月明细</div>
        <div class="panel-bd" style="padding:0">
          <el-table :data="rows" size="small">
            <el-table-column prop="month" label="月份" width="110"></el-table-column>
            <el-table-column prop="qty" label="销量（件）" width="110" align="right"></el-table-column>
            <el-table-column label="相对基线" width="120" align="right">
              <template slot-scope="s"><span :class="s.row.vs >= 0 ? 'tr-up' : 'tr-dn'" class="num">{{ s.row.vs > 0 ? '+' : '' }}{{ s.row.vs }}%</span></template>
            </el-table-column>
            <el-table-column label="数据状态" min-width="160">
              <template slot-scope="s"><el-tag size="mini" effect="plain" type="success">已入账</el-tag></template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <div class="foot-note">系统只把速率变化告诉你：不判定"明显上升"、不评成功/失败、不宣称变化由该方案导致。</div>
    </div>`
  });

  /* ══════════════════════ 根实例 ══════════════════════ */
  function boot() {
  window.__app = new Vue({
    el: '#app',
    data() {
      return {
        page: 'overview',
        skuCode: DB.metrics[0].code,
        cutoff: DB.CUTOFF,
        role: '操作员',
        metrics: DB.metrics,
        warnings: DB.warnings,
        cutoffOptions: DB.MONTHS.slice(-6).reverse()
      };
    },
    computed: {
      pageComp() {
        return { overview: 'page-overview', detail: 'page-detail', upload: 'page-upload', target: 'page-target', observe: 'page-observe' }[this.page];
      }
    },
    methods: {
      go(p) { this.page = p; if (p !== 'detail') window.scrollTo(0, 0); },
      openSku(code) { this.skuCode = code; this.page = 'detail'; },
      applyDb() {
        this.metrics = DB.metrics.slice();
        this.warnings = DB.warnings.slice();
        this.cutoff = DB.CUTOFF || this.cutoff;
      },
      async refresh() {
        try { await DB.refresh(); this.applyDb(); } catch (e) { /* 离线演示无需刷新 */ }
      },
      async onCutoff(m) {
        try {
          const r = await DB.setCutoff(m);
          this.metrics = r.metrics.slice();
          this.warnings = r.warnings.slice();
          this.$message.success('已切换到 ' + m + ' 快照，整页重算完成');
        } catch (e) { this.$message.error(e.message); }
      }
    },
    mounted() {
      document.body.setAttribute('data-ready', '1');
    }
  });
  }
  if (window.__dbReady) window.__dbReady.then(boot); else boot();
})();
