<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  allowedDomains: { type: Array, default: () => [] },
  mailboxes: { type: Array, default: () => [] },
  messages: { type: Array, default: () => [] },
  filterMailbox: { type: String, default: '' },
  searchQuery: { type: String, default: '' },
});

const emit = defineEmits([
  'update:filterMailbox',
  'update:searchQuery',
  'create-mailbox',
  'refresh',
  'copy',
  'open-drawer',
  'delete-message',
]);

const genPrefix = ref('');
const genDomain = ref('');
const genRemark = ref('');

const selectedDomain = computed(() => genDomain.value || props.allowedDomains[0] || '');

const mailboxRemarkMap = computed(() => {
  const map = new Map();
  for (const mb of props.mailboxes) {
    if (mb.remark) map.set(mb.address, mb.remark);
  }
  return map;
});

function handleCreate() {
  emit('create-mailbox', {
    prefix: genPrefix.value.trim() || undefined,
    domain: selectedDomain.value || undefined,
    remark: genRemark.value.trim() || undefined,
  });
  genPrefix.value = '';
}
</script>

<template>
  <section class="content-card">
    <div class="toolbar">
      <div class="toolbar-group">
        <input
          v-model="genPrefix"
          class="input"
          style="width: 150px"
          placeholder="前缀（留空随机）"
        />
        <select
          :value="selectedDomain"
          class="input"
          style="width: 150px"
          @change="genDomain = $event.target.value"
        >
          <option v-for="d in allowedDomains" :key="d" :value="d">
            @{{ d }}
          </option>
        </select>
        <input
          v-model="genRemark"
          class="input"
          style="width: 160px"
          placeholder="平台备注（如 OpenAI）"
        />
        <button class="btn btn-primary" @click="handleCreate">
          + 生成并复制邮箱
        </button>
      </div>

      <div class="toolbar-group">
        <select
          :value="filterMailbox"
          class="input"
          style="width: 210px"
          @change="emit('update:filterMailbox', $event.target.value)"
        >
          <option value="">全部收件邮箱</option>
          <option v-for="mb in mailboxes" :key="mb.address" :value="mb.address">
            {{ mb.address }} {{ mb.remark ? `(${mb.remark})` : '' }}
          </option>
        </select>
        <input
          :value="searchQuery"
          class="input"
          style="width: 220px"
          placeholder="搜验证码 / 发件人 / 主题..."
          @input="emit('update:searchQuery', $event.target.value)"
        />
        <button class="btn" @click="emit('refresh')">刷新</button>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 70px">状态</th>
            <th style="width: 220px">目标邮箱 / 用途</th>
            <th style="width: 180px">发件人</th>
            <th>邮件主题</th>
            <th style="width: 170px">提取验证码</th>
            <th style="width: 150px">时间</th>
            <th style="width: 130px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="messages.length === 0">
            <td colspan="7" class="empty-cell">
              暂无收信记录。生成邮箱去注册后，收到的验证码会实时显示在这里。
            </td>
          </tr>
          <tr
            v-for="m in messages"
            :key="m.id"
            :class="{ 'row-unread': m.is_read === 0 }"
          >
            <td>
              <span class="tag" :class="m.is_read === 0 ? 'tag-blue' : 'tag-gray'">
                {{ m.is_read === 0 ? '未读' : '已读' }}
              </span>
            </td>
            <td>
              <div class="cell-bold copyable" @click="emit('copy', m.to_addr, '邮箱')">
                {{ m.to_addr }}
              </div>
              <div v-if="mailboxRemarkMap.get(m.to_addr)" class="cell-sub">
                {{ mailboxRemarkMap.get(m.to_addr) }}
              </div>
            </td>
            <td class="cell-muted">{{ m.from_addr }}</td>
            <td>
              <div class="cell-subject">{{ m.subject || '(无主题)' }}</div>
              <a
                v-if="m.extracted_link"
                :href="m.extracted_link"
                target="_blank"
                rel="noopener noreferrer"
                class="link-pill"
              >
                🔗 打开验证链接
              </a>
            </td>
            <td>
              <button
                v-if="m.extracted_code"
                class="code-btn"
                title="点击复制验证码"
                @click="emit('copy', m.extracted_code, '验证码')"
              >
                {{ m.extracted_code }} 📋
              </button>
              <span v-else class="cell-muted">-</span>
            </td>
            <td class="cell-muted">{{ m.created_at }}</td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" @click="emit('open-drawer', m)">查看</button>
                <button class="btn btn-sm btn-danger" @click="emit('delete-message', m.id)">
                  删除
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.code-btn {
  background: var(--success-soft);
  color: var(--success);
  border: 1px solid #a7f3d0;
  padding: 4px 10px;
  border-radius: 6px;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}
.code-btn:hover {
  background: #d1fae5;
}
.link-pill {
  display: inline-block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--primary);
  text-decoration: none;
}
</style>
