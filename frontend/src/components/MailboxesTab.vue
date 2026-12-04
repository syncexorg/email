<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  allowedDomains: { type: Array, default: () => [] },
  mailboxes: { type: Array, default: () => [] },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 20 },
});

const emit = defineEmits([
  'create-batch',
  'batch-delete',
  'batch-status',
  'update-field',
  'change-status',
  'jump-monitor',
  'query-change',
  'copy',
  'toast',
]);

const genPrefix = ref('');
const genDomain = ref('');
const genCount = ref(1);
const genRemark = ref('');

const statusFilter = ref('');
const mailboxSearch = ref('');
const selectedAddresses = ref([]);
const selectedMap = new Map();
const batchTargetStatus = ref('已审核');

const editingAddress = ref('');
const editingField = ref('');
const editingValue = ref('');

const selectedDomain = computed(() => genDomain.value || props.allowedDomains[0] || '');

const totalPages = computed(() =>
  Math.max(1, Math.ceil((props.total || 0) / (props.pageSize || 20)))
);

function emitQuery(nextPage = 1, nextPageSize = props.pageSize) {
  emit('query-change', {
    page: nextPage,
    pageSize: nextPageSize,
    status: statusFilter.value,
    q: mailboxSearch.value.trim(),
  });
}

watch(
  [selectedAddresses, () => props.mailboxes],
  () => {
    const selectedSet = new Set(selectedAddresses.value);
    for (const addr of selectedMap.keys()) {
      if (!selectedSet.has(addr)) {
        selectedMap.delete(addr);
      }
    }
    for (const mb of props.mailboxes) {
      if (selectedSet.has(mb.address)) {
        selectedMap.set(mb.address, { ...mb });
      }
    }
  },
  { deep: true }
);

const allChecked = computed(
  () =>
    props.mailboxes.length > 0 &&
    props.mailboxes.every((m) => selectedAddresses.value.includes(m.address))
);

function toggleAllChecked() {
  const pageAddresses = props.mailboxes.map((m) => m.address);
  if (allChecked.value) {
    const pageSet = new Set(pageAddresses);
    selectedAddresses.value = selectedAddresses.value.filter((addr) => !pageSet.has(addr));
  } else {
    selectedAddresses.value = [...new Set([...selectedAddresses.value, ...pageAddresses])];
  }
}

function clearSelection() {
  selectedAddresses.value = [];
  selectedMap.clear();
}

function handleCreateBatch() {
  emit('create-batch', {
    prefix: genPrefix.value.trim() || undefined,
    domain: selectedDomain.value || undefined,
    count: Number(genCount.value) || 1,
    remark: genRemark.value.trim() || undefined,
  });
  genPrefix.value = '';
}

function handleBatchDelete() {
  if (selectedAddresses.value.length === 0) return;
  emit('batch-delete', [...selectedAddresses.value], () => {
    selectedAddresses.value = [];
  });
}

function handleBatchStatus() {
  if (selectedAddresses.value.length === 0) return;
  emit('batch-status', {
    addresses: [...selectedAddresses.value],
    status: batchTargetStatus.value,
  });
}

function startEditField(mb, field) {
  editingAddress.value = mb.address;
  editingField.value = field;
  editingValue.value = mb[field] || '';
}

function saveField(address, field) {
  emit(
    'update-field',
    { address, field, value: editingValue.value },
    () => {
      editingAddress.value = '';
      editingField.value = '';
    }
  );
}

function truncateMiddle(val, maxLen = 16) {
  const str = String(val ?? '').trim();
  if (!str) return '-';
  if (str.length <= maxLen) return str;
  const head = Math.ceil((maxLen - 3) / 2);
  const tail = Math.floor((maxLen - 3) / 2);
  return `${str.slice(0, head)}...${str.slice(-tail)}`;
}

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const EXPORT_FIELDS = [
  { key: 'index', label: '序号', get: (_mb, idx) => idx + 1 },
  { key: 'address', label: '邮箱地址', get: (mb) => mb.address },
  { key: 'status', label: '状态', get: (mb) => mb.status || '未审核' },
  { key: 'account', label: '账号', get: (mb) => mb.account || '' },
  { key: 'password', label: '密码', get: (mb) => mb.password || '' },
  { key: 'remark', label: '备注', get: (mb) => mb.remark || '' },
  { key: 'created_at', label: '创建时间', get: (mb) => mb.created_at || '' },
];

const showExportModal = ref(false);
const selectedExportFields = ref(EXPORT_FIELDS.map((f) => f.key));

const allExportFieldsChecked = computed(
  () => selectedExportFields.value.length === EXPORT_FIELDS.length
);

function toggleAllExportFields() {
  if (allExportFieldsChecked.value) {
    selectedExportFields.value = [];
  } else {
    selectedExportFields.value = EXPORT_FIELDS.map((f) => f.key);
  }
}

function openExportModal() {
  if (selectedAddresses.value.length === 0) return;
  showExportModal.value = true;
}

function exportSelectedMailboxes() {
  if (selectedAddresses.value.length === 0) return;
  const activeFields = EXPORT_FIELDS.filter((f) =>
    selectedExportFields.value.includes(f.key)
  );
  if (activeFields.length === 0) {
    emit('toast', '请至少选择一个导出字段');
    return;
  }

  const selectedRows = selectedAddresses.value
    .map((addr) => selectedMap.get(addr))
    .filter(Boolean);
  if (selectedRows.length === 0) return;
  const headers = activeFields.map((f) => f.label);
  const lines = [
    headers.map(csvEscape).join(','),
    ...selectedRows.map((mb, idx) =>
      activeFields.map((f) => csvEscape(f.get(mb, idx))).join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  a.href = url;
  a.download = `mailboxes_${stamp}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showExportModal.value = false;
  emit('toast', `已导出 ${selectedRows.length} 条邮箱记录`);
}
</script>

<template>
  <section class="content-card">
    <div class="toolbar">
      <div class="toolbar-group">
        <input
          v-model="genPrefix"
          class="input"
          style="width: 130px"
          placeholder="前缀（可选）"
        />
        <select
          :value="selectedDomain"
          class="input"
          style="width: 145px"
          @change="genDomain = $event.target.value"
        >
          <option v-for="d in allowedDomains" :key="d" :value="d">
            @{{ d }}
          </option>
        </select>
        <select v-model.number="genCount" class="input" style="width: 98px">
          <option :value="1">生成 1 个</option>
          <option :value="5">批量 5 个</option>
          <option :value="10">批量 10 个</option>
          <option :value="20">批量 20 个</option>
        </select>
        <input
          v-model="genRemark"
          class="input"
          style="width: 145px"
          placeholder="用途备注（如 GitHub）"
        />
        <button class="btn btn-primary" @click="handleCreateBatch">
          + 批量生成并复制
        </button>
        <button
          class="btn btn-danger"
          :disabled="selectedAddresses.length === 0"
          @click="handleBatchDelete"
        >
          删除{{ selectedAddresses.length > 0 ? ` (${selectedAddresses.length})` : '' }}
        </button>
        <div class="batch-status-box">
          <select
            v-model="batchTargetStatus"
            class="input"
            style="width: 95px"
            :disabled="selectedAddresses.length === 0"
          >
            <option value="未审核">未审核</option>
            <option value="已审核">已审核</option>
            <option value="已作废">已作废</option>
          </select>
          <button
            class="btn"
            :disabled="selectedAddresses.length === 0"
            @click="handleBatchStatus"
          >
            批量改状态
          </button>
        </div>
      </div>

      <div class="toolbar-group">
        <select v-model="statusFilter" class="input" style="width: 110px" @change="emitQuery(1)">
          <option value="">全部状态</option>
          <option value="未审核">未审核</option>
          <option value="已审核">已审核</option>
          <option value="已作废">已作废</option>
        </select>
        <input
          v-model="mailboxSearch"
          class="input"
          style="width: 180px"
          placeholder="筛选邮箱或账号..."
          @keyup.enter="emitQuery(1)"
          @input="emitQuery(1)"
        />
        <button
          v-if="selectedAddresses.length > 0"
          class="btn btn-primary"
          @click="openExportModal"
        >
          📥 导出选中 ({{ selectedAddresses.length }})
        </button>
        <button
          v-if="selectedAddresses.length > 0"
          class="btn btn-sm"
          @click="clearSelection"
        >
          清空已选
        </button>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 40px">
              <input type="checkbox" :checked="allChecked" @change="toggleAllChecked" />
            </th>
            <th style="width: 60px">序号</th>
            <th>邮箱地址（点击复制）</th>
            <th style="width: 120px">状态</th>
            <th style="width: 200px">账号</th>
            <th style="width: 200px">密码</th>
            <th style="width: 200px">备注</th>
            <th style="width: 160px">创建时间</th>
            <th style="width: 100px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="mailboxes.length === 0">
            <td colspan="9" class="empty-cell">暂无邮箱记录</td>
          </tr>
          <tr v-for="(mb, index) in mailboxes" :key="mb.address">
            <td>
              <input
                v-model="selectedAddresses"
                type="checkbox"
                :value="mb.address"
              />
            </td>
            <td class="cell-muted">{{ (page - 1) * pageSize + index + 1 }}</td>
            <td>
              <span
                class="cell-bold copyable nowrap-text"
                :title="mb.address"
                @click="emit('copy', mb.address, '邮箱')"
              >
                {{ truncateMiddle(mb.address, 26) }}
              </span>
            </td>
            <td>
              <select
                :value="mb.status || '未审核'"
                class="status-select"
                :class="{
                  'status-ok': mb.status === '已审核',
                  'status-void': mb.status === '已作废',
                  'status-pending': !mb.status || mb.status === '未审核',
                }"
                @change="emit('change-status', { mb, status: $event.target.value })"
              >
                <option value="未审核">未审核</option>
                <option value="已审核">已审核</option>
                <option value="已作废">已作废</option>
              </select>
            </td>
            <td>
              <div
                v-if="editingAddress === mb.address && editingField === 'account'"
                class="row-actions"
              >
                <input
                  v-model="editingValue"
                  class="input"
                  style="padding: 4px 8px"
                  placeholder="输入账号"
                  @keyup.enter="saveField(mb.address, 'account')"
                />
                <button class="btn btn-sm btn-primary" @click="saveField(mb.address, 'account')">
                  存
                </button>
              </div>
              <div v-else class="row-actions">
                <span
                  class="nowrap-text"
                  :class="{ copyable: mb.account }"
                  :title="mb.account || ''"
                  @click="mb.account && emit('copy', mb.account, '账号')"
                >
                  {{ truncateMiddle(mb.account) }}
                </span>
                <button
                  class="btn btn-sm"
                  title="编辑账号"
                  aria-label="编辑账号"
                  @click="startEditField(mb, 'account')"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
              </div>
            </td>
            <td>
              <div
                v-if="editingAddress === mb.address && editingField === 'password'"
                class="row-actions"
              >
                <input
                  v-model="editingValue"
                  class="input"
                  style="padding: 4px 8px"
                  placeholder="输入密码"
                  @keyup.enter="saveField(mb.address, 'password')"
                />
                <button class="btn btn-sm btn-primary" @click="saveField(mb.address, 'password')">
                  存
                </button>
              </div>
              <div v-else class="row-actions">
                <span
                  class="nowrap-text"
                  :class="{ copyable: mb.password }"
                  :title="mb.password || ''"
                  @click="mb.password && emit('copy', mb.password, '密码')"
                >
                  {{ truncateMiddle(mb.password) }}
                </span>
                <button
                  class="btn btn-sm"
                  title="编辑密码"
                  aria-label="编辑密码"
                  @click="startEditField(mb, 'password')"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
              </div>
            </td>
            <td>
              <div
                v-if="editingAddress === mb.address && editingField === 'remark'"
                class="row-actions"
              >
                <input
                  v-model="editingValue"
                  class="input"
                  style="padding: 4px 8px"
                  placeholder="输入备注"
                  @keyup.enter="saveField(mb.address, 'remark')"
                />
                <button class="btn btn-sm btn-primary" @click="saveField(mb.address, 'remark')">
                  存
                </button>
              </div>
              <div v-else class="row-actions">
                <span
                  class="nowrap-text"
                  :class="{ copyable: mb.remark }"
                  :title="mb.remark || ''"
                  @click="mb.remark && emit('copy', mb.remark, '备注')"
                >
                  {{ truncateMiddle(mb.remark) }}
                </span>
                <button
                  class="btn btn-sm"
                  title="编辑备注"
                  aria-label="编辑备注"
                  @click="startEditField(mb, 'remark')"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
              </div>
            </td>
            <td class="cell-muted nowrap-text">{{ mb.created_at }}</td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" @click="emit('jump-monitor', mb.address)">
                  看收信
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pagination-bar">
      <div class="cell-muted">
        共 <strong>{{ total }}</strong> 个邮箱，第 <strong>{{ page }}</strong> / {{ totalPages }} 页
      </div>
      <div class="row-actions">
        <select
          :value="pageSize"
          class="input"
          style="width: 105px; padding: 5px 8px"
          @change="emitQuery(1, Number($event.target.value))"
        >
          <option :value="10">10 条/页</option>
          <option :value="20">20 条/页</option>
          <option :value="50">50 条/页</option>
          <option :value="100">100 条/页</option>
        </select>
        <button
          class="btn btn-sm"
          :disabled="page <= 1"
          @click="emitQuery(page - 1)"
        >
          上一页
        </button>
        <button
          class="btn btn-sm"
          :disabled="page >= totalPages"
          @click="emitQuery(page + 1)"
        >
          下一页
        </button>
      </div>
    </div>

    <div v-if="showExportModal" class="modal-mask" @click.self="showExportModal = false">
      <div class="modal-card">
        <div class="export-modal-header">
          <h3>选择导出字段（共 {{ selectedAddresses.length }} 条）</h3>
          <button class="btn btn-sm" @click="toggleAllExportFields">
            {{ allExportFieldsChecked ? '全不选' : '全选' }}
          </button>
        </div>
        <div class="export-fields-grid">
          <label
            v-for="field in EXPORT_FIELDS"
            :key="field.key"
            class="export-field-item"
          >
            <input
              v-model="selectedExportFields"
              type="checkbox"
              :value="field.key"
            />
            <span>{{ field.label }}</span>
          </label>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="showExportModal = false">取消</button>
          <button
            class="btn btn-primary"
            :disabled="selectedExportFields.length === 0"
            @click="exportSelectedMailboxes"
          >
            确认导出
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pagination-bar {
  padding: 10px 16px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f8fafc;
}
.batch-status-box {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.status-select {
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--border);
  cursor: pointer;
  outline: none;
}
.status-pending {
  background: #fef3c7;
  color: #b45309;
  border-color: #fde68a;
}
.status-ok {
  background: var(--success-soft);
  color: var(--success);
  border-color: #a7f3d0;
}
.status-void {
  background: #fef2f2;
  color: var(--danger);
  border-color: #fecaca;
}
.nowrap-text {
  white-space: nowrap;
}
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}
.modal-card {
  width: 420px;
  max-width: 92vw;
  background: var(--panel);
  padding: 20px;
  border-radius: 12px;
}
.export-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.export-modal-header h3 {
  margin: 0;
  font-size: 16px;
}
.export-fields-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  padding: 12px;
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.export-field-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  cursor: pointer;
  user-select: none;
}
.modal-actions {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
