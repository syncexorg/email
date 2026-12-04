<script setup>
defineProps({
  originUrl: { type: String, required: true },
  primaryDomain: { type: String, default: 'example.com' },
  apiKey: { type: String, default: '' },
});

const emit = defineEmits(['copy', 'reset-key']);
</script>

<template>
  <section class="content-card api-doc">
    <h3>个人 API Key 与自动化脚本接入</h3>

    <div class="key-card">
      <div>
        <div class="cell-sub">你的个人专属 API Key（与当前账号数据隔离）</div>
        <div class="key-value">{{ apiKey || '加载中...' }}</div>
      </div>
      <div class="row-actions">
        <button class="btn btn-primary" :disabled="!apiKey" @click="emit('copy', apiKey, 'API Key')">
          复制 API Key
        </button>
        <button class="btn btn-danger" @click="emit('reset-key')">
          重置 Key
        </button>
      </div>
    </div>

    <h4>1. 申请一个随机注册邮箱</h4>
    <pre class="code-block">curl -X POST "{{ originUrl }}/api/mailboxes" ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: {{ apiKey || '你的API_KEY' }}" ^
  -d "{\"remark\":\"auto-reg\"}"</pre>

    <h4>2. 长轮询等待最新验证码（推荐，无需自己写循环）</h4>
    <pre class="code-block">curl "{{ originUrl }}/api/messages/wait?to=你的邮箱@{{ primaryDomain }}&timeout=30" ^
  -H "X-API-Key: {{ apiKey || '你的API_KEY' }}"</pre>
    <p class="muted">
      接口会阻塞等待最多 <code>timeout</code> 秒（1~60），收到验证码邮件后立刻返回 <code>item.extracted_code</code> 与 <code>item.extracted_link</code>。
    </p>

    <h4>3. 分页查询邮箱或邮件</h4>
    <pre class="code-block">curl "{{ originUrl }}/api/mailboxes?page=1&pageSize=20" -H "X-API-Key: {{ apiKey || '你的API_KEY' }}"
curl "{{ originUrl }}/api/messages?page=1&pageSize=20" -H "X-API-Key: {{ apiKey || '你的API_KEY' }}"</pre>
  </section>
</template>

<style scoped>
.api-doc {
  padding: 20px 24px;
  overflow: auto;
}
.key-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 18px;
}
.key-value {
  margin-top: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 600;
  color: var(--primary);
  word-break: break-all;
}
.code-block {
  background: #0f172a;
  color: #e2e8f0;
  padding: 12px 14px;
  border-radius: 8px;
  font-size: 12px;
  overflow-x: auto;
}
</style>
