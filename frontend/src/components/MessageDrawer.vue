<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  message: { type: Object, default: null },
});

const emit = defineEmits(['close', 'copy']);

const viewMode = ref('html');

watch(
  () => props.message,
  (val) => {
    if (val) {
      viewMode.value = val.html_body ? 'html' : 'text';
    }
  },
  { immediate: true }
);
</script>

<template>
  <div v-if="message" class="drawer-mask" @click.self="emit('close')">
    <div class="drawer-panel">
      <div class="drawer-header">
        <div>
          <h3 style="margin: 0">{{ message.subject || '(无主题)' }}</h3>
          <div class="cell-sub" style="margin-top: 6px">
            发件人：{{ message.from_addr }} → 收件人：{{ message.to_addr }}
          </div>
        </div>
        <button class="btn" @click="emit('close')">关闭</button>
      </div>

      <div
        v-if="message.extracted_code || message.extracted_link"
        class="extract-banner"
      >
        <div v-if="message.extracted_code">
          验证码：
          <strong class="code-highlight">{{ message.extracted_code }}</strong>
          <button
            class="btn btn-sm btn-primary"
            style="margin-left: 8px"
            @click="emit('copy', message.extracted_code, '验证码')"
          >
            复制
          </button>
        </div>
        <div v-if="message.extracted_link" style="margin-top: 6px; word-break: break-all">
          验证链接：
          <a :href="message.extracted_link" target="_blank" rel="noopener noreferrer">
            {{ message.extracted_link }}
          </a>
        </div>
      </div>

      <div v-if="message.html_body" style="margin: 10px 0; display: flex; gap: 8px">
        <button
          class="btn btn-sm"
          :class="{ 'btn-primary': viewMode === 'html' }"
          @click="viewMode = 'html'"
        >
          HTML 原文
        </button>
        <button
          class="btn btn-sm"
          :class="{ 'btn-primary': viewMode === 'text' }"
          @click="viewMode = 'text'"
        >
          纯文本
        </button>
      </div>

      <div class="drawer-body">
        <iframe
          v-if="viewMode === 'html' && message.html_body"
          class="html-frame"
          sandbox=""
          :srcdoc="message.html_body"
        />
        <pre v-else class="text-body">{{ message.text_body || '(无正文)' }}</pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.drawer-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  justify-content: flex-end;
  z-index: 40;
}
.drawer-panel {
  width: 620px;
  max-width: 92vw;
  background: var(--panel);
  height: 100%;
  padding: 20px;
  display: flex;
  flex-direction: column;
}
.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}
.extract-banner {
  margin-top: 12px;
  padding: 10px 12px;
  background: var(--success-soft);
  border: 1px solid #a7f3d0;
  border-radius: 8px;
  font-size: 13px;
}
.code-highlight {
  font-size: 16px;
  color: var(--success);
}
.drawer-body {
  flex: 1;
  min-height: 0;
  margin-top: 10px;
  overflow: auto;
}
.html-frame {
  width: 100%;
  height: 100%;
  min-height: 450px;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.text-body {
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  margin: 0;
}
</style>
