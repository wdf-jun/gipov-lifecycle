/* ============================================================
 * P3 数据上传（真实接口版）
 * ============================================================ */
(function () {
  'use strict';
  const DB = window.DB;

  Vue.component('page-upload', {
    props: ['cutoff', 'role'],
    data() {
      return {
        step: 0, vtab: 'b', month: DB.CUTOFF || '2026-11',
        file: null, fileName: '', loading: false, confirmVisible: false, result: null,
        validation: { total: 0, blocked: [], warnings: [], notices: [], can_commit: false },
        mapping: [
          { sys: '数据所属月份', sample: '2026-11', src: '月份' },
          { sys: '二级分类', sample: '陶瓷洁具', src: '二级分类' },
          { sys: '三级分类', sample: '智能马桶', src: '三级分类' },
          { sys: '产品名称（含 SKU）', sample: 'RF-7126 智能马桶一体机', src: '产品名称' },
          { sys: '当期销售数（源）', sample: '486', src: '当期销售数' },
          { sys: '当期销售额(万)（源）', sample: '42.6', src: '当期销售额(万)' },
          { sys: '上期销售额(万)（源）', sample: '38.2', src: '上期销售额(万)' },
          { sys: '同比增长率（源）', sample: '+12.4', src: '同比增长率' }
        ]
      };
    },
    computed: {
      blocked() { return this.validation.blocked || []; },
      warn() { return this.validation.warnings || []; },
      notice() { return this.validation.notices || []; },
      canPost() { return !!this.file && this.validation.can_commit; },
      totalRows() { return this.validation.total || 0; },
      monthOptions() { return (DB.MONTHS || []).slice(-8).reverse(); },
      DB_CUTOFF() { return DB.CUTOFF; },
      DB() { return DB; }
    },
    watch: { month(v) { if (this.file) this.doValidate(); } },
    methods: {
      chooseFile() {
        if (window.__SHARE__) { this.$message.warning('只读分享版：上传请在本地系统操作'); return; }
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv';
        inp.onchange = () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          this.file = f; this.fileName = f.name; this.step = 1;
          this.doValidate();
        };
        inp.click();
      },
      async doValidate() {
        if (!this.file) { this.$message.warning('请先选择文件'); return; }
        this.loading = true;
        try {
          const res = await DB.importValidate(this.file, this.month);
          this.validation = res;
          this.step = 2;
          this.vtab = (res.blocked && res.blocked.length) ? 'b' : 'w';
          this.$message.success(`校验完成：有效 ${res.total} 行，阻断 ${(res.blocked || []).length} 条`);
        } catch (e) {
          this.$message.error(e.message);
        } finally {
          this.loading = false;
        }
      },
      async doCommit() {
        this.loading = true;
        try {
          const res = await DB.importCommit(this.file, this.month);
          this.result = {
            batch: res.batch, added: res.added, skipped: (res.warnings || 0),
            sku: res.skus, recomputed: res.skus
          };
          this.confirmVisible = false;
          this.step = 3;
          if (this.$root.applyDb) this.$root.applyDb();
          this.$message.success(`入账完成，批次 ${res.batch}`);
        } catch (e) {
          this.$message.error(e.message);
        } finally {
          this.loading = false;
        }
      },
      resetFlow() {
        this.step = 0; this.file = null; this.fileName = '';
        this.validation = { total: 0, blocked: [], warnings: [], notices: [], can_commit: false };
        this.result = null;
      },
      downloadTemplate() { window.open('/api/template', '_blank'); },
      downloadErrors() {
        const rows = this.blocked.concat(this.warn).map(r =>
          [r.row, r.col, r.type, r.msg].map(v => '"' + String(v === undefined ? '' : v).replace(/"/g, '""') + '"').join(','));
        const csv = '\ufeff' + ['行号,位置,类型,问题'].concat(rows).join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = '错误行_' + this.month + '.csv';
        a.click();
      }
    },
    template: `
    <div>
      <div class="page-hd"><h2>数据上传 <small>月度销售表 → 校验 → 入账 → 重算</small></h2>
        <div class="acts"><el-button size="small" type="text" icon="el-icon-download" @click="downloadTemplate">下载模板</el-button></div>
      </div>

      <el-steps :active="step" align-center finish-status="success" class="steps">
        <el-step title="选择月份" description="与表内月份核对"></el-step>
        <el-step title="预览与字段映射" description="不猜列，可人工指认"></el-step>
        <el-step title="校验结果" description="阻断 / 警告 / 提示"></el-step>
        <el-step title="入账结果" description="触发重算"></el-step>
      </el-steps>

      <div class="panel" v-loading="loading" element-loading-text="正在校验数据…">
        <div class="panel-bd">
          <!-- 步骤 1 -->
          <div v-if="step === 0">
            <el-form label-width="96px" size="small" style="max-width:620px">
              <el-form-item label="数据所属月份">
                <el-select v-model="month" style="width:200px">
                  <el-option v-for="m in monthOptions" :key="m" :label="m" :value="m"></el-option>
                </el-select>
                <div class="form-note">库内最新月份：{{ DB_CUTOFF }}（已有 {{ (DB.MONTHS || []).length }} 个月数据）</div>
              </el-form-item>
              <el-form-item label="上传文件">
                <div class="drop" @click="chooseFile">
                  <b>{{ fileName || '把 .xlsx 拖到这里，或点击选择' }}</b>
                  <span v-if="!fileName">支持 .xlsx / .xls / .csv · 单批 ≤ 5000 行</span>
                  <span v-else>已选择，校验中/已完成</span>
                </div>
              </el-form-item>
            </el-form>
            <el-button size="small" type="primary" :disabled="!file" @click="step = 1">下一步：预览与映射</el-button>
          </div>

          <!-- 步骤 2 -->
          <div v-if="step === 1">
            <div style="font-size:12px;color:#5A6572;margin-bottom:8px">
              系统字段与文件列按表头自动匹配；识别不到的列会列入「提示」，不会静默丢弃。
            </div>
            <el-table :data="mapping" size="small" style="width:100%">
              <el-table-column label="系统字段" min-width="200">
                <template slot-scope="s"><span class="chip calc" v-if="/算/.test(s.row.sys)">算</span><span class="chip" v-if="/源/.test(s.row.sys)">源</span> {{ s.row.sys.replace(/（.*?）/g,'') }}</template>
              </el-table-column>
              <el-table-column prop="sample" label="示例值" width="200"></el-table-column>
              <el-table-column prop="src" label="文件列（自动匹配）" width="200"></el-table-column>
            </el-table>
            <div style="margin-top:12px">
              <el-button size="small" @click="step = 0">上一步</el-button>
              <el-button size="small" type="primary" @click="doValidate">重新校验</el-button>
            </div>
          </div>

          <!-- 步骤 3 -->
          <div v-if="step === 2">
            <el-tabs v-model="vtab" class="val-tabs">
              <el-tab-pane name="b">
                <span slot="label">阻断 <span class="badge red">{{ blocked.length }}</span></span>
                <el-table :data="blocked" size="small" empty-text="无阻断项">
                  <el-table-column prop="row" label="行号" width="70"></el-table-column>
                  <el-table-column prop="col" label="位置" width="140"></el-table-column>
                  <el-table-column prop="type" label="类型" width="110"></el-table-column>
                  <el-table-column prop="msg" label="问题"></el-table-column>
                </el-table>
              </el-tab-pane>
              <el-tab-pane name="w">
                <span slot="label">警告 <span class="badge amber">{{ warn.length }}</span></span>
                <el-table :data="warn" size="small" empty-text="无警告">
                  <el-table-column prop="row" label="行号" width="70"></el-table-column>
                  <el-table-column prop="col" label="字段" width="130"></el-table-column>
                  <el-table-column prop="type" label="类型" width="100"></el-table-column>
                  <el-table-column prop="msg" label="说明"></el-table-column>
                </el-table>
                <div class="form-note">警告不阻断入账；异常行源值原样保留，不参与计算的部分会在详情页标注。</div>
              </el-tab-pane>
              <el-tab-pane name="n">
                <span slot="label">提示 <span class="badge blue">{{ notice.length }}</span></span>
                <el-table :data="notice" size="small" empty-text="无提示">
                  <el-table-column prop="col" label="位置" width="100"></el-table-column>
                  <el-table-column prop="type" label="类型" width="100"></el-table-column>
                  <el-table-column prop="msg" label="说明"></el-table-column>
                </el-table>
              </el-tab-pane>
            </el-tabs>

            <div style="display:flex;gap:8px;margin-top:12px;align-items:center;flex-wrap:wrap">
              <el-button size="small" @click="step = 0">重新选择文件</el-button>
              <el-button size="small" @click="downloadErrors">导出错误行</el-button>
              <el-button size="small" type="primary" :disabled="!canPost" @click="confirmVisible = true">确认入账</el-button>
              <span class="form-note" style="margin:0">{{ canPost ? '校验通过，可入账' : '存在阻断项，请修正源文件后重新上传' }}</span>
            </div>
          </div>

          <!-- 步骤 4 -->
          <div v-if="step === 3 && result" class="ok-box">
            <div class="ico"><i class="el-icon-success"></i></div>
            <h3>入账完成</h3>
            <div class="muted">批次 {{ result.batch }} · 数据月份 {{ month }}</div>
            <div class="kpi-row" style="max-width:640px;margin:16px auto 0">
              <div class="kpi"><div class="k">新增行</div><div class="v">{{ result.added }}</div></div>
              <div class="kpi"><div class="k">警告行</div><div class="v">{{ result.skipped }}</div></div>
              <div class="kpi"><div class="k">涉及 SKU</div><div class="v">{{ result.sku }}</div></div>
              <div class="kpi"><div class="k">重算 SKU</div><div class="v">{{ result.recomputed }}</div></div>
            </div>
            <div style="margin-top:18px">
              <el-button size="small" @click="$emit('nav','overview')">查看结论列表</el-button>
              <el-button size="small" type="primary" plain @click="resetFlow">继续上传下一批</el-button>
            </div>
          </div>
        </div>
      </div>

      <el-dialog title="确认入账" :visible.sync="confirmVisible" width="460px">
        <div class="modal-kv">
          <div>数据月份：<b>{{ month }}</b></div>
          <div>文件：<b>{{ fileName }}</b></div>
          <div>有效行 <b>{{ totalRows }}</b> · 警告 <b>{{ warn.length }}</b> · 提示 <b>{{ notice.length }}</b></div>
          <div>入账后将重算该批 SKU 的阶段与预警</div>
        </div>
        <div class="warn-tip">入账后可在批次列表回滚（管理员），回滚会触发重算并留痕。</div>
        <div slot="footer">
          <el-button size="small" @click="confirmVisible = false">取消</el-button>
          <el-button size="small" type="primary" :disabled="!canPost" @click="doCommit">确认入账</el-button>
        </div>
      </el-dialog>
    </div>`
  });
})();
