/* ============================================================
 * 原型交互层（Vue 2 + Element UI）
 * ============================================================ */
(function () {
  'use strict';
  const DB = window.DB;
  const F = DB.fmt;
  const STAGES = ['导入期', '成长期', '成熟期', '衰退观察期', '退市评估期', '待判定'];
  const STAGE_COLOR = { 导入期: '#5B7A99', 成长期: '#2E9C6B', 成熟期: '#2B6CB0', 衰退观察期: '#E08B2E', 退市评估期: '#D7192C', 待判定: '#B9C0C9' };
  const LEVEL_RANK = { 红: 3, 黄: 2, 蓝: 1 };
  const levelType = l => l === '红' ? 'danger' : l === '黄' ? 'warning' : 'info';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const monthsDesc = (DB.MONTHS || []).slice().reverse();

  function chart(el, option) {
    const inst = echarts.init(el);
    inst.setOption(option);
    return inst;
  }
  const axisCommon = {
    axisLine: { lineStyle: { color: '#E4E7ED' } },
    axisTick: { show: false },
    axisLabel: { fontSize: 10, color: '#8A94A0' }
  };

  /* ══════════════════════ P1 概览 ══════════════════════ */
  Vue.component('page-overview', {
    props: ['metrics', 'warnings', 'cutoff', 'role'],
    data() {
      return {
        F: F,
        f: { cat3: [], stage: [], level: [], kw: '' },
        sort: { prop: 'level', order: 'descending' },
        page: 1, size: 20,
        stages: STAGES
      };
    },
    computed: {
      cat3Options() { return DB.CATS.map(c => c.cat3); },
      warnMap() { const m = {}; this.warnings.forEach(w => { (m[w.code] = m[w.code] || []).push(w); }); return m; },
      newCount() {
        const cut = this.cutoff;
        return this.metrics.filter(x => { const s = DB.seriesOf(x.code); return s.length && s[0].month === cut; }).length;
      },
      stopped() { return this.metrics.filter(x => x.stage === '退市评估期').length; },
      lastBatch() {
        const bs = (DB.batches || []).filter(b => b.month === this.cutoff && b.status !== '已回滚');
        return bs.length ? bs[0] : null;
      },
      counts() {
        const c = { stage: {}, level: { 红: 0, 黄: 0, 蓝: 0 } };
        STAGES.forEach(s => c.stage[s] = 0);
        this.metrics.forEach(m => { c.stage[m.stage] = (c.stage[m.stage] || 0) + 1; });
        this.warnings.forEach(w => { if (w.status !== '已关闭') c.level[w.level]++; });
        return c;
      },
      rows() {
        let list = this.metrics.slice();
        if (this.f.cat3.length) list = list.filter(m => this.f.cat3.includes(m.cat3));
        if (this.f.stage.length) list = list.filter(m => this.f.stage.includes(m.stage));
        if (this.f.kw) { const k = this.f.kw.toLowerCase(); list = list.filter(m => (m.code + m.name).toLowerCase().includes(k)); }
        if (this.f.level.length) list = list.filter(m => {
          const ws = (this.warnMap[m.code] || []).filter(w => w.status !== '已关闭');
          return ws.some(w => this.f.level.includes(w.level));
        });
        const p = this.sort.prop, o = this.sort.order === 'ascending' ? 1 : -1;
        list.sort((a, b) => {
          if (p === 'level') {
            const ra = Math.max(0, ...((this.warnMap[a.code] || []).filter(w => w.status !== '已关闭').map(w => LEVEL_RANK[w.level]))) ;
            const rb = Math.max(0, ...((this.warnMap[b.code] || []).filter(w => w.status !== '已关闭').map(w => LEVEL_RANK[w.level]))) ;
            if (ra !== rb) return (ra - rb) * o;
            return ((b.progress || 999) - (a.progress || 999));
          }
          if (p === 'age') return (a.age - b.age) * o;
          if (p === 'cum') return (a.cum - b.cum) * o;
          if (p === 'progress') {
            const av = a.progress === null ? -999 : a.progress, bv = b.progress === null ? -999 : b.progress;
            return (av - bv) * o;
          }
          return 0;
        });
        return list;
      },
      paged() { const s = (this.page - 1) * this.size; return this.rows.slice(s, s + this.size); }
    },
    template: `
    <div>
      <div class="page-hd">
        <h2>生命周期概览 <small>{{ cutoff }} 快照 · {{ metrics.length }} 个在跟踪 SKU</small></h2>
        <div class="acts">
          <el-button size="small" icon="el-icon-download" @click="exportCsv">导出列表</el-button>
          <el-button size="small" type="primary" icon="el-icon-upload2" @click="$emit('nav','upload')">上传本月数据</el-button>
        </div>
      </div>

      <div class="filters">
        <el-select v-model="f.cat3" multiple collapse-tags clearable placeholder="三级分类" size="small" style="width:210px">
          <el-option v-for="c in cat3Options" :key="c" :label="c" :value="c"></el-option>
        </el-select>
        <el-select v-model="f.stage" multiple collapse-tags clearable placeholder="当前阶段" size="small" style="width:170px">
          <el-option v-for="s in stages" :key="s" :label="s" :value="s"></el-option>
        </el-select>
        <el-select v-model="f.level" multiple collapse-tags clearable placeholder="预警级别" size="small" style="width:140px">
          <el-option v-for="l in ['红','黄','蓝']" :key="l" :label="l + '级'" :value="l"></el-option>
        </el-select>
        <el-input v-model="f.kw" size="small" placeholder="搜索 SKU / 名称" prefix-icon="el-icon-search" style="width:190px" clearable></el-input>
        <el-button size="small" type="text" @click="reset">重置</el-button>
        <span style="margin-left:auto;font-size:11.5px;color:#8A94A0">共 {{ rows.length }} 条 · 排序：预警级别 → 目标进度</span>
      </div>

      <div class="cards">
        <div class="card">
          <div class="k">在跟踪 SKU</div>
          <div class="v">{{ metrics.length }}<small>个</small></div>
          <div class="lg"><em>本月新增 {{ newCount }}</em><em>停跟 {{ stopped }} 个</em><em>待判 {{ counts.stage['待判定'] || 0 }} 个</em></div>
        </div>
        <div class="card">
          <div class="k">阶段分布</div>
          <div class="bars">
            <div class="bar" v-for="s in stages" :key="s" :style="{height: Math.max(6, counts.stage[s]/metrics.length*100) + '%'}"
                 :title="s + ' ' + counts.stage[s] + ' 个'" @click="pickStage(s)" style="cursor:pointer">
              <i :style="{background: stageColor(s)}"></i>
            </div>
          </div>
          <div class="lg">
            <em v-for="s in stages" :key="s"><span class="dot" :style="{background: stageColor(s)}"></span>{{ s }} {{ counts.stage[s] }}</em>
          </div>
        </div>
        <div class="card">
          <div class="k">预警（未关闭）</div>
          <div class="v">{{ counts.level['红'] + counts.level['黄'] + counts.level['蓝'] }}<small>条</small></div>
          <div class="lg">
            <em @click="pickLevel('红')" style="cursor:pointer"><span class="dot" style="background:#D7192C"></span>红 {{ counts.level['红'] }}</em>
            <em @click="pickLevel('黄')" style="cursor:pointer"><span class="dot" style="background:#E08B2E"></span>黄 {{ counts.level['黄'] }}</em>
            <em @click="pickLevel('蓝')" style="cursor:pointer"><span class="dot" style="background:#2B6CB0"></span>蓝 {{ counts.level['蓝'] }}</em>
          </div>
        </div>
        <div class="card">
          <div class="k">本月数据状态</div>
          <div class="v">已入账<small>{{ cutoff }}</small></div>
          <div class="lg">
            <em v-if="lastBatch">批次 {{ lastBatch.id }}</em><em v-else>暂无批次</em>
            <em>{{ metrics.length }} 个 SKU</em>
            <em>阻断 {{ lastBatch ? lastBatch.rows_blocked : 0 }}</em>
          </div>
        </div>
      </div>

      <div class="panel">
        <el-table :data="paged" size="small" @sort-change="onSort" :default-sort="{prop:'level',order:'descending'}"
                  @row-click="row => $emit('open-sku', row.code)" row-class-name="row-hover" style="width:100%">
          <el-table-column label="SKU / 名称" min-width="168" sortable="custom" prop="code">
            <template slot-scope="s">
              <div class="cell-sku"><b class="num">{{ s.row.code }}</b><span>{{ s.row.name }}</span></div>
            </template>
          </el-table-column>
          <el-table-column label="品类" width="150">
            <template slot-scope="s">
              <div class="muted" style="font-size:11px;line-height:1.3">{{ s.row.cat2 }}</div>
              <div style="line-height:1.35;white-space:nowrap">{{ s.row.cat3 }}</div>
            </template>
          </el-table-column>
          <el-table-column label="上市 / 月龄" width="128" sortable="custom" prop="age">
            <template slot-scope="s">
              <div class="num">{{ s.row.launch }}</div>
              <div class="muted">{{ s.row.age }} 月龄</div>
            </template>
          </el-table-column>
          <el-table-column label="当前阶段" width="112">
            <template slot-scope="s">
              <el-tooltip :content="s.row.rule" placement="top" :open-delay="200">
                <span class="st" :class="stClass(s.row.stage)"><i></i>{{ s.row.stage }}</span>
              </el-tooltip>
            </template>
          </el-table-column>
          <el-table-column label="目标 / 累计" width="128" align="right">
            <template slot-scope="s">
              <div class="num" v-if="s.row.target !== null"><span class="muted" style="font-size:11px">目标 </span>{{ s.row.target }}</div>
              <div class="num" v-else><span class="muted" style="font-size:11px">目标 </span><span class="muted">未提供</span></div>
              <div class="num"><span class="muted" style="font-size:11px">累计 </span>{{ s.row.cum }} 件</div>
            </template>
          </el-table-column>
          <el-table-column label="目标进度" width="150" sortable="custom" prop="progress">
            <template slot-scope="s">
              <template v-if="s.row.progress !== null">
                <el-progress :percentage="Math.min(100, s.row.progress)" :stroke-width="6"
                             :color="s.row.progress >= 80 ? '#2E9C6B' : s.row.progress >= 60 ? '#2B6CB0' : '#E08B2E'" :show-text="false"></el-progress>
                <div class="num" style="font-size:11.5px;margin-top:2px">
                  {{ s.row.progress }}%
                  <span v-if="s.row.progress >= 100" style="color:#227A54">达标</span>
                  <span v-else class="muted">差 {{ s.row.gap }} 件</span>
                </div>
              </template>
              <span v-else class="muted">目标未提供</span>
            </template>
          </el-table-column>
          <el-table-column label="同品类" width="120">
            <template slot-scope="s">
              <template v-if="s.row.catN < 3"><span class="muted">样本不足（{{ s.row.catN }}）</span></template>
              <template v-else>
                <span v-if="s.row.dev === null" class="muted">—</span>
                <span v-else :class="s.row.dev >= 0 ? 'tr-up' : 'tr-dn'" class="num">
                  {{ s.row.dev >= 0 ? '快于' : '慢于' }} {{ Math.abs(s.row.dev) }}%
                </span>
                <div class="muted" style="font-size:10.5px">样本 {{ s.row.catN }}</div>
              </template>
            </template>
          </el-table-column>
          <el-table-column label="预警" width="126">
            <template slot-scope="s">
              <el-tooltip v-if="firstWarn(s.row.code)" :content="firstWarn(s.row.code).cond + '｜' + firstWarn(s.row.code).evidence" placement="top">
                <el-tag size="mini" :type="firstWarn(s.row.code).level === '红' ? 'danger' : firstWarn(s.row.code).level === '黄' ? 'warning' : ''"
                        :effect="firstWarn(s.row.code).level === '蓝' ? 'plain' : 'light'">{{ firstWarn(s.row.code).level }}级</el-tag>
              </el-tooltip>
              <span v-else class="muted">—</span>
              <span v-if="warnList(s.row.code).length > 1" class="muted" style="margin-left:4px">+{{ warnList(s.row.code).length - 1 }}</span>
            </template>
          </el-table-column>
          <el-table-column label="建议动作（供人工评估）" min-width="240" show-overflow-tooltip>
            <template slot-scope="s"><span class="muted">{{ firstWarn(s.row.code) ? firstWarn(s.row.code).advice : '—' }}</span></template>
          </el-table-column>
        </el-table>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-top:1px solid #E6E9EE">
          <span style="font-size:11.5px;color:#8A94A0">点击行进入 SKU 详情 · 阶段标签悬浮可看命中规则</span>
          <el-pagination background layout="sizes, prev, pager, next" :total="rows.length" :page-size="size" :page-sizes="[20,50,100]"
                         :current-page.sync="page" @size-change="v => {size = v; page = 1}"></el-pagination>
        </div>
      </div>

      <div class="foot-note">
        <b>口径</b>：只按当期销售数（件）判断；「源」字段原样展示、「算」字段由系统计算。
        <b>待判定</b>表示数据不足或口径未验证，不等于任何阶段结论。
      </div>
    </div>`,
    methods: {
      stageColor(s) { return STAGE_COLOR[s] || '#B9C0C9'; },
      stClass(s) { return 'st-' + s; },
      firstWarn(code) {
        const ws = (this.warnings || []).filter(w => w.code === code && w.status !== '已关闭');
        if (!ws.length) return null;
        return ws.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level])[0];
      },
      warnList(code) { return (this.warnings || []).filter(w => w.code === code && w.status !== '已关闭'); },
      onSort({ prop, order }) { this.sort = { prop: prop || 'level', order: order || 'descending' }; },
      reset() { this.f = { cat3: [], stage: [], level: [], kw: '' }; this.page = 1; },
      pickLevel(l) { this.f.level = (this.f.level.length === 1 && this.f.level[0] === l) ? [] : [l]; this.page = 1; },
      pickStage(s) { this.f.stage = (this.f.stage.length === 1 && this.f.stage[0] === s) ? [] : [s]; this.page = 1; },
      exportCsv() {
        const head = ['SKU', '产品名称', '二级分类', '三级分类', '上市时间', '月龄', '当前阶段', '首销目标', '累计实际', '目标进度%', '同品类偏差%', '预警', '建议动作'];
        const lines = this.rows.map(m => {
          const w = this.firstWarn(m.code);
          return [m.code, m.name, m.cat2, m.cat3, m.launch, m.age, m.stage, m.target || '', m.cum,
            m.progress === null ? '' : m.progress, m.dev === null ? '' : m.dev,
            w ? w.level + '级：' + w.cond : '', w ? w.advice : ''].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',');
        });
        const csv = '\ufeff' + [head.join(','), ...lines].join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'SKU生命周期_' + this.cutoff + '.csv';
        a.click();
        this.$message.success('已导出 ' + this.rows.length + ' 行');
      }
    }
  });

  /* ══════════════════════ P2 详情 ══════════════════════ */
  Vue.component('page-detail', {
    props: ['metrics', 'warnings', 'cutoff', 'role', 'skuCode'],
    data() { return { F: F, closeDlg: false, closeNote: '', curWarn: null, exitDlg: false, exitNote: '', planDlg: false, planForm: { type: '促销', date: '2026-12-08', content: '' }, chartInst: null }; },
    computed: {
      m() { return (this.metrics || []).find(x => x.code === this.skuCode) || null; },
      sku() { return DB.skus.find(s => s.code === this.skuCode); },
      ws() { return (this.warnings || []).filter(w => w.code === this.skuCode && w.status !== '已关闭'); },
      plans() { return DB.plans.filter(p => p.code === this.skuCode).sort((a, b) => a.date < b.date ? 1 : -1); },
      history() { return this.sku ? DB.historyOf(this.sku) : []; },
      series() { return this.sku ? DB.seriesOf(this.sku.code) : []; },
      peers() { return this.sku ? DB.peersOf(this.sku.code) : []; }
    },
    watch: {
      m() { this.draw(); },
      cutoff() { this.draw(); }
    },
    mounted() {
      this.$nextTick(this.draw);
      window.addEventListener('resize', this.onResize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(() => { if (this.chartInst) this.chartInst.resize(); });
        this.ro.observe(this.$el);
      }
    },
    beforeDestroy() {
      window.removeEventListener('resize', this.onResize);
      if (this.ro) this.ro.disconnect();
      if (this.chartInst) this.chartInst.dispose();
    },
    methods: {
      onResize() { if (this.chartInst) this.chartInst.resize(); },
      stClass(s) { return 'st-' + s; },
      stageColor(s) { return STAGE_COLOR[s] || '#B9C0C9'; },
      draw() {
        const el = this.$refs.chart; if (!el || !this.m) return;
        const months = this.series.map(r => r.month);
        const own = this.series.map(r => r.qty);
        const med = [], p25 = [], p75 = [];
        this.series.forEach(r => {
          const st = DB.catStatAtAge(this.sku.cat3, r.age);
          med.push(st.n >= 3 ? st.median : null);
          p25.push(st.n >= 3 ? st.p25 : null);
          p75.push(st.n >= 3 ? st.p75 : null);
        });
        const opt = {
          grid: { left: 46, right: 34, top: 30, bottom: 26 },
          tooltip: {
            trigger: 'axis', textStyle: { fontSize: 11 },
            formatter: ps => {
              const i = ps[0].dataIndex;
              const st = DB.catStatAtAge(this.sku.cat3, this.series[i].age);
              return months[i] + '<br/>本品 <b>' + F.num(own[i]) + '</b> 件<br/>品类中位 ' + (st.n >= 3 ? F.num(st.median) : '数据不足') + '<br/>样本 ' + st.n + ' 个';
            }
          },
          legend: { data: ['本品销量', '同品类中位'], right: 0, top: 0, itemWidth: 10, itemHeight: 6, textStyle: { fontSize: 11, color: '#5A6572' } },
          xAxis: Object.assign({ type: 'category', data: months, boundaryGap: false,
            axisLabel: { fontSize: 10, color: '#8A94A0', hideOverlap: true, margin: 10, formatter: v => String(v).slice(2) } }, axisCommon),
          yAxis: Object.assign({ type: 'value', splitLine: { lineStyle: { color: '#F2F4F7' } } }, { axisLabel: axisCommon.axisLabel }),
          series: [
            { name: 'P25', type: 'line', data: p25, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
            { name: 'P75', type: 'line', data: p75.map((v, i) => v === null ? null : v - (p25[i] || 0)), stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(43,108,176,.08)' }, tooltip: { show: false } },
            { name: '同品类中位', type: 'line', data: med, symbol: 'none', lineStyle: { type: 'dashed', width: 1.2, color: '#9AA5B2' }, itemStyle: { color: '#9AA5B2' } },
            { name: '本品销量', type: 'line', data: own, symbol: 'circle', symbolSize: 5, connectNulls: false, lineStyle: { width: 2, color: '#2B6CB0' }, itemStyle: { color: '#2B6CB0' }, areaStyle: { color: 'rgba(43,108,176,.05)' } }
          ]
        };
        if (this.chartInst) { this.chartInst.setOption(opt, true); this.chartInst.resize(); }
        else this.chartInst = chart(el, opt);
        setTimeout(() => { if (this.chartInst) this.chartInst.resize(); }, 80);
      },
      openClose(w) { this.curWarn = w; this.closeNote = ''; this.closeDlg = true; },
      async doClose() {
        if (!this.closeNote.trim()) { this.$message.warning('请填写关闭原因'); return; }
        try {
          await DB.setWarningStatus(this.curWarn.id, '已关闭', this.closeNote);
          this.closeDlg = false;
          if (this.$root.applyDb) this.$root.applyDb();
          this.$emit('refresh');
          this.$message.success('预警已关闭（记录保留，可追溯）');
        } catch (e) { this.$message.error(e.message); }
      },
      doExit() {
        if (!this.exitNote.trim()) { this.$message.warning('请填写评估说明'); return; }
        this.exitDlg = false;
        this.$message.success('已提交退出评估（原型演示：决策记录留痕）');
      },
      async savePlan() {
        if (!this.planForm.content.trim()) { this.$message.warning('请填写方案内容'); return; }
        try {
          await DB.addPlan({ code: this.skuCode, type: this.planForm.type, date: this.planForm.date,
                             content: this.planForm.content, by: '朱俊', link: '' });
          this.planDlg = false; this.planForm.content = '';
          if (this.$root.applyDb) this.$root.applyDb();
          this.$message.success('方案已录入，可在「方案观察」查看实施后速率');
        } catch (e) { this.$message.error(e.message); }
      },
      exportPdf() { this.$message.success('已生成 PDF（原型演示，未真实导出）'); }
    },
    template: `
    <div v-if="m">
      <div class="d-head">
        <div class="d-title">
          <h2><el-button type="text" icon="el-icon-back" @click="$emit('nav','overview')" style="margin-right:6px"></el-button>{{ m.code }} · {{ m.name }}</h2>
          <div class="meta">
            <span><b>{{ m.cat2 }} · {{ m.cat3 }}</b></span>
            <span>上市 <b class="num">{{ m.launch }}</b></span>
            <span>月龄 <b class="num">{{ m.age }}</b></span>
            <span>数据截止 <b class="num">{{ cutoff }}</b></span>
            <span class="st" :class="stClass(m.stage)"><i></i>{{ m.stage }}</span>
          </div>
        </div>
        <div class="acts">
          <el-button size="small" icon="el-icon-edit" @click="$emit('nav','target')">编辑目标</el-button>
          <el-button size="small" icon="el-icon-plus" @click="planDlg = true">录入方案</el-button>
          <el-button size="small" type="danger" plain icon="el-icon-warning-outline" :disabled="role === '操作员' ? false : false" @click="exitDlg = true">发起退出评估</el-button>
          <el-button size="small" icon="el-icon-download" @click="exportPdf">导出 PDF</el-button>
        </div>
      </div>

      <div class="grid-2">
        <div>
          <div class="panel" style="margin-bottom:12px">
            <div class="panel-hd">月销量与同品类对照 <span class="sub">件/月 · 断点表示该月未上传数据</span>
              <span style="font-weight:400;font-size:11.5px;color:#8A94A0">口径：当期销售数（件）</span>
            </div>
            <div class="panel-bd"><div class="chart" ref="chart"></div></div>
          </div>

          <div class="panel" style="margin-bottom:12px">
            <div class="panel-hd">判定证据 <span class="sub">可回查到 SKU、月份、阈值与对照样本</span></div>
            <div class="panel-bd">
              <div class="ev-rule">{{ m.rule }}</div>
              <div class="ev-kv">
                <div><span>判定月</span><b class="num">{{ cutoff }}</b></div>
                <div><span>数据充分性</span><b>{{ m.missing.length ? '部分（缺 ' + m.missing.length + ' 项）' : '充分' }}</b></div>
                <div><span>首销目标</span><b class="num">{{ m.target === null ? '未提供' : m.target + ' 件' }}</b></div>
                <div><span>导入期累计</span><b class="num">{{ m.cum }} 件</b></div>
                <div><span>近 3 月环比</span><b class="num">{{ m.growth === null ? '—' : F.pct(m.growth) }}</b></div>
                <div><span>同品类同期</span><b class="num">{{ m.catGrowth === null ? '—' : F.pct(m.catGrowth) }}</b></div>
              </div>
              <div style="margin-top:10px;font-size:11.5px;color:#8A94A0">
                对照范围：{{ m.cat3 }} · 同类 {{ peers.length + 1 }} 个 SKU，本品月龄可用样本 <b>{{ m.catN }}</b> 个（按各自上市月龄对齐）
                <div v-if="peers.length" style="margin-top:2px">对照 SKU：{{ peers.map(p => p.code).join('、') }}</div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-hd">阶段变更历史 <span class="sub">回退会标注依据</span></div>
            <div class="panel-bd">
              <el-timeline>
                <el-timeline-item v-for="h in history" :key="h.month" :timestamp="h.month"
                                  :color="h.back ? '#E08B2E' : stageColor(h.stage)">
                  <b>{{ h.stage }}</b><span v-if="h.back" style="color:#A96517;margin-left:6px;font-size:11.5px">回退/变更</span>
                  <div class="muted" style="font-size:11.5px">{{ h.rule }}</div>
                </el-timeline-item>
              </el-timeline>
            </div>
          </div>
        </div>

        <div>
          <div class="panel" style="margin-bottom:12px">
            <div class="panel-hd">目标进度 <span class="sub">导入期内</span></div>
            <div class="panel-bd">
              <template v-if="m.progress !== null">
                <el-progress :percentage="Math.min(100, m.progress)" :stroke-width="10"
                             :color="m.progress >= 80 ? '#2E9C6B' : m.progress >= 60 ? '#2B6CB0' : '#E08B2E'"></el-progress>
                <div style="margin-top:8px;font-size:12px">
                  累计 <b class="num">{{ m.cum }}</b> / 目标 <b class="num">{{ m.target }}</b> 件
                  <span v-if="m.gap > 0" class="tr-dn">· 差 {{ m.gap }} 件</span>
                </div>
                <div class="form-note">首销目标是导入期累计件数，不是月目标，也不是首批下单量。</div>
              </template>
              <template v-else>
                <el-alert type="info" :closable="false" title="目标未提供" description="不显示进度与达成率，仅展示月销与同品类趋势。"></el-alert>
                <el-button size="small" style="margin-top:8px" @click="$emit('nav','target')">去录入目标</el-button>
              </template>
            </div>
          </div>

          <div class="panel" style="margin-bottom:12px">
            <div class="panel-hd">预警 <span class="sub">{{ ws.length }} 条未关闭</span></div>
            <div class="panel-bd" style="padding-top:4px">
              <div v-if="!ws.length" class="muted" style="font-size:12px;padding:6px 0">当前无未关闭预警</div>
              <div class="side-item" v-for="w in ws" :key="w.id">
                <div class="t">
                  <b><el-tag size="mini" :type="w.level==='红'?'danger':w.level==='黄'?'warning':''">{{ w.level }}级</el-tag> {{ w.cond }}</b>
                  <el-button type="text" size="mini" @click="openClose(w)">关闭</el-button>
                </div>
                <div class="d">{{ w.evidence }}</div>
                <div class="d" v-if="w.missing">缺项：{{ w.missing }}</div>
                <div class="d" style="color:#3A4653">{{ w.advice }}<span class="muted">（供人工评估）</span></div>
              </div>
            </div>
          </div>

          <div class="panel" style="margin-bottom:12px">
            <div class="panel-hd">数据缺口</div>
            <div class="panel-bd" style="padding-top:4px">
              <div v-if="!m.missing.length" class="muted" style="font-size:12px;padding:6px 0">无缺口，结论可判定</div>
              <div class="miss" v-for="(x, i) in m.missing" :key="i">
                <span>{{ x }}</span>
                <el-button type="text" size="mini" @click="$emit('nav','upload')">补录</el-button>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-hd">处理方案 <span class="sub">{{ plans.length }} 条</span>
              <el-button type="text" size="mini" @click="planDlg = true">+ 新增</el-button></div>
            <div class="panel-bd" style="padding-top:4px">
              <div v-if="!plans.length" class="muted" style="font-size:12px;padding:6px 0">还没有处理方案</div>
              <div class="side-item" v-for="p in plans" :key="p.id">
                <div class="t"><b>{{ p.type }}</b><span class="muted num">{{ p.date }}</span></div>
                <div class="d">{{ p.content }}</div>
                <div class="d"><el-button type="text" size="mini" @click="$emit('nav','observe')">看实施后速率</el-button></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 关闭预警 -->
      <el-dialog title="关闭预警" :visible.sync="closeDlg" width="440px">
        <div v-if="curWarn" class="modal-kv">
          <div><b>{{ curWarn.level }}级</b> · {{ curWarn.cond }}</div>
          <div class="muted">{{ curWarn.evidence }}</div>
        </div>
        <el-input type="textarea" :rows="3" v-model="closeNote" placeholder="关闭原因（必填，例：已核查为促销结束，非产品问题）" style="margin-top:10px"></el-input>
        <div class="form-note">关闭不删除记录，可在历史中追溯。</div>
        <div slot="footer"><el-button size="small" @click="closeDlg=false">取消</el-button>
          <el-button size="small" type="primary" @click="doClose">确认关闭</el-button></div>
      </el-dialog>

      <!-- 退出评估 -->
      <el-dialog title="发起退出评估" :visible.sync="exitDlg" width="480px">
        <el-alert type="warning" :closable="false" title="系统不自动退市"
                  description="首版不采集保本量、库存周转、退货率与新品承接率，只汇总已具备的销售事实，由负责人决定。"></el-alert>
        <el-input type="textarea" :rows="3" v-model="exitNote" placeholder="评估说明（必填）" style="margin-top:10px"></el-input>
        <div slot="footer"><el-button size="small" @click="exitDlg=false">取消</el-button>
          <el-button size="small" type="danger" @click="doExit">提交评估</el-button></div>
      </el-dialog>

      <!-- 方案录入 -->
      <el-dialog title="录入处理方案" :visible.sync="planDlg" width="480px">
        <el-form label-width="82px" size="small">
          <el-form-item label="方案类型">
            <el-select v-model="planForm.type" style="width:100%">
              <el-option v-for="t in ['促销','渠道','价格','迭代','陈列','培训','其他']" :key="t" :label="t" :value="t"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="实施日期">
            <el-date-picker v-model="planForm.date" type="date" value-format="yyyy-MM-dd" style="width:100%"></el-date-picker>
          </el-form-item>
          <el-form-item label="方案内容">
            <el-input type="textarea" :rows="3" v-model="planForm.content" placeholder="做了什么，例如：门店买赠、下调 8%、新增县域门店上样"></el-input>
          </el-form-item>
        </el-form>
        <div slot="footer"><el-button size="small" @click="planDlg=false">取消</el-button>
          <el-button size="small" type="primary" @click="savePlan">保存</el-button></div>
      </el-dialog>
    </div>`,
  });

  window.__componentsReady = true;
})();
