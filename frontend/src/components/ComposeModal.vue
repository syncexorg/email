<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  visible: { type: Boolean, default: false },
  defaultFrom: { type: String, default: '' },
  resendConfigured: { type: Boolean, default: false },
  sending: { type: Boolean, default: false },
});

const emit = defineEmits(['close', 'submit']);

const form = ref({ from: '', to: '', subject: '', text: '' });

watch(
  () => props.visible,
  (val) => {
    if (val) {
      form.value = {
        from: props.defaultFrom || '',
        to: '',
        subject: '',
        text: '',
      };
    }
  }
);
</script>

<template>
  <div v-if="visible" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card">
      <h3>通过 Resend 发送邮件</h3>
      <p v-if="!resendConfigured" class="warn-banner">
        提示：当前未配置有效的 RESEND_API_KEY，请在 backend/.env 中填写。
      </p>
      <label class="field-label">发件人 (From)</label>
      <input v-model="form.from" class="input" placeholder="noreply@yourdomain.com" />
      <label class="field-label">收件人 (To)</label>
      <input v-model="form.to" class="input" placeholder="target@example.com" />
      <label class="field-label">主题 (Subject)</label>
      <input v-model="form.subject" class="input" placeholder="邮件主题" />
      <label class="field-label">正文 (Text)</label>
      <textarea v-model="form.text" class="input" rows="5" placeholder="输入邮件正文..." />
      <div class="modal-actions">
        <button class="btn" @click="emit('close')">取消</button>
        <button
          class="btn btn-primary"
          :disabled="sending"
          @click="emit('submit', { ...form })"
        >
          {{ sending ? '发送中...' : '立即发送' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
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
  width: 480px;
  background: var(--panel);
  padding: 20px;
  border-radius: 12px;
}
.modal-card h3 {
  margin-top: 0;
}
.warn-banner {
  background: #fef3c7;
  color: #92400e;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
}
.modal-actions {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
