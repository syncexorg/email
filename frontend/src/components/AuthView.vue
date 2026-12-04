<script setup>
import { ref } from 'vue';
import { api, setToken } from '../api';

const emit = defineEmits(['authenticated']);

const authMode = ref('login');
const usernameInput = ref('');
const passwordInput = ref('');
const confirmPasswordInput = ref('');
const loginError = ref('');
const submitting = ref(false);

async function handleSubmit() {
  loginError.value = '';
  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username || !password) {
    loginError.value = '请输入用户名和密码';
    return;
  }

  if (authMode.value === 'register' && password !== confirmPasswordInput.value) {
    loginError.value = '两次输入的密码不一致';
    return;
  }

  submitting.value = true;
  try {
    const res =
      authMode.value === 'register'
        ? await api.register(username, password)
        : await api.login(username, password);
    setToken(res.token);
    passwordInput.value = '';
    confirmPasswordInput.value = '';
    emit('authenticated', res.user);
  } catch (err) {
    loginError.value = err instanceof Error ? err.message : '操作失败';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <form class="login-card" @submit.prevent="handleSubmit">
      <h2 style="margin-top: 0">🔐 注册邮箱总控后台</h2>
      <div class="auth-tabs">
        <button
          type="button"
          class="auth-tab"
          :class="{ active: authMode === 'login' }"
          @click="authMode = 'login'; loginError = ''"
        >
          登录
        </button>
        <button
          type="button"
          class="auth-tab"
          :class="{ active: authMode === 'register' }"
          @click="authMode = 'register'; loginError = ''"
        >
          注册账号
        </button>
      </div>

      <label class="field-label">用户名</label>
      <input
        v-model="usernameInput"
        type="text"
        class="input"
        placeholder="3~32位字母、数字或 . _ -"
        autofocus
      />

      <label class="field-label">密码</label>
      <input
        v-model="passwordInput"
        type="password"
        class="input"
        placeholder="至少 6 位密码"
      />

      <template v-if="authMode === 'register'">
        <label class="field-label">确认密码</label>
        <input
          v-model="confirmPasswordInput"
          type="password"
          class="input"
          placeholder="再次输入密码"
        />
      </template>

      <p v-if="loginError" class="error-text">{{ loginError }}</p>
      <button
        type="submit"
        class="btn btn-primary"
        style="width: 100%; margin-top: 14px"
        :disabled="submitting"
      >
        {{ submitting ? '提交中...' : authMode === 'register' ? '注册并登录' : '登录后台' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.login-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.login-card {
  width: 380px;
  background: var(--panel);
  padding: 24px;
  border-radius: 12px;
  border: 1px solid var(--border);
}
.auth-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 12px;
  background: #f1f5f9;
  padding: 4px;
  border-radius: 8px;
}
.auth-tab {
  border: none;
  background: transparent;
  padding: 7px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
.auth-tab.active {
  background: #fff;
  color: var(--text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
</style>
