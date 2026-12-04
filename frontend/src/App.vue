<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { api, getToken, setToken } from './api';
import ApiDocTab from './components/ApiDocTab.vue';
import AuthView from './components/AuthView.vue';
import ComposeModal from './components/ComposeModal.vue';
import MailboxesTab from './components/MailboxesTab.vue';
import MessageDrawer from './components/MessageDrawer.vue';
import MonitorTab from './components/MonitorTab.vue';
import OutboundTab from './components/OutboundTab.vue';

const sysConfig = ref(null);
const currentUser = ref(null);
const stats = ref({
  totalMailboxes: 0,
  totalMessages: 0,
  unreadMessages: 0,
  todayInbound: 0,
  withCodeCount: 0,
});
const needLogin = ref(false);

const activeTab = ref('monitor');
const mailboxes = ref([]);
const pagedMailboxes = ref([]);
const mailboxTotal = ref(0);
const mailboxPage = ref(1);
const mailboxPageSize = ref(20);
const mailboxFilterStatus = ref('');
const mailboxFilterQuery = ref('');
const messages = ref([]);
const filterMailbox = ref('');
const searchQuery = ref('');

const drawerMessage = ref(null);
const showCompose = ref(false);
const sending = ref(false);

// 桌面通知 & 提示音开关
const desktopNotifyEnabled = ref(localStorage.getItem('mail_notify_desktop') === '1');
const soundAlertEnabled = ref(localStorage.getItem('mail_notify_sound') !== '0');

const sseConnected = ref(false);
const toastText = ref('');
let eventSource = null;
let toastTimer;

function showToast(msg) {
  toastText.value = msg;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastText.value = '';
  }, 2400);
}

async function copyText(text, label = '内容') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`已复制${label}: ${text}`);
  } catch {
    showToast('复制失败，请手动复制');
  }
}

function playBeep() {
  if (!soundAlertEnabled.value) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // ignore audio autoplay restrictions
  }
}

function sendDesktopNotification(msg) {
  if (!desktopNotifyEnabled.value || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  const title = msg.extracted_code
    ? `收到验证码：${msg.extracted_code}`
    : `收到新邮件：${msg.subject || '(无主题)'}`;
  const body = `收件箱：${msg.to_addr}\n发件人：${msg.from_addr}`;
  new Notification(title, { body });
}

async function toggleDesktopNotify() {
  if (!desktopNotifyEnabled.value) {
    if (typeof Notification === 'undefined') {
      showToast('当前浏览器不支持桌面通知');
      return;
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('未授予桌面通知权限');
        return;
      }
    } else if (Notification.permission === 'denied') {
      showToast('桌面通知已被浏览器拦截，请在地址栏权限中开启');
      return;
    }
    desktopNotifyEnabled.value = true;
    localStorage.setItem('mail_notify_desktop', '1');
    showToast('已开启桌面通知');
  } else {
    desktopNotifyEnabled.value = false;
    localStorage.setItem('mail_notify_desktop', '0');
    showToast('已关闭桌面通知');
  }
}

function toggleSoundAlert() {
  soundAlertEnabled.value = !soundAlertEnabled.value;
  localStorage.setItem('mail_notify_sound', soundAlertEnabled.value ? '1' : '0');
  if (soundAlertEnabled.value) {
    playBeep();
    showToast('已开启提示音');
  } else {
    showToast('已关闭提示音');
  }
}

const inboundMessages = computed(() =>
  messages.value.filter((m) => m.direction === 'inbound')
);

const outboundMessages = computed(() =>
  messages.value.filter((m) => m.direction === 'outbound')
);

async function loadAll() {
  try {
    const [statsRes, mbRes, pagedRes, msgRes] = await Promise.all([
      api.getStats(),
      api.getMailboxes({ page: 1, pageSize: 200 }),
      api.getMailboxes({
        page: mailboxPage.value,
        pageSize: mailboxPageSize.value,
        status: mailboxFilterStatus.value || undefined,
        q: mailboxFilterQuery.value || undefined,
      }),
      api.getMessages({
        to: filterMailbox.value || undefined,
        q: searchQuery.value || undefined,
      }),
    ]);
    stats.value = statsRes;
    mailboxes.value = mbRes.items;
    pagedMailboxes.value = pagedRes.items;
    mailboxTotal.value = pagedRes.total ?? pagedRes.items.length;
    messages.value = msgRes.items;
    needLogin.value = false;
  } catch (err) {
    if (err?.status === 401) {
      needLogin.value = true;
    }
  }
}

async function handleMailboxQueryChange({ page, pageSize, status, q }) {
  mailboxPage.value = page;
  mailboxPageSize.value = pageSize;
  mailboxFilterStatus.value = status;
  mailboxFilterQuery.value = q;
  const pagedRes = await api.getMailboxes({
    page,
    pageSize,
    status: status || undefined,
    q: q || undefined,
  });
  pagedMailboxes.value = pagedRes.items;
  mailboxTotal.value = pagedRes.total ?? pagedRes.items.length;
}

async function loadMessagesOnly() {
  const msgRes = await api.getMessages({
    to: filterMailbox.value || undefined,
    q: searchQuery.value || undefined,
  });
  messages.value = msgRes.items;
}

async function handleAuthenticated(user) {
  currentUser.value = user;
  needLogin.value = false;
  await loadAll();
  connectSse();
}

function handleLogout() {
  setToken('');
  eventSource?.close();
  sseConnected.value = false;
  currentUser.value = null;
  mailboxes.value = [];
  messages.value = [];
  filterMailbox.value = '';
  drawerMessage.value = null;
  needLogin.value = true;
}

async function handleCreateSingleMailbox(payload) {
  try {
    const res = await api.createMailbox(payload);
    await copyText(res.item.address, '新邮箱');
    await loadAll();
  } catch (err) {
    alert(err instanceof Error ? err.message : '创建失败');
  }
}

async function handleCreateBatchMailbox(payload) {
  try {
    if (payload.count === 1) {
      const res = await api.createMailbox(payload);
      await copyText(res.item.address, '新邮箱');
    } else {
      const res = await api.createMailboxesBatch(payload);
      const listText = res.items.map((i) => i.address).join('\n');
      await copyText(listText, ` ${res.items.length} 个新邮箱`);
    }
    await loadAll();
  } catch (err) {
    alert(err instanceof Error ? err.message : '批量生成失败');
  }
}

async function handleBatchDelete(addresses, done) {
  if (!confirm(`确定批量删除选中的 ${addresses.length} 个邮箱及其邮件吗？`)) {
    return;
  }
  await api.deleteMailboxesBatch(addresses);
  if (addresses.includes(filterMailbox.value)) {
    filterMailbox.value = '';
  }
  done?.();
  showToast('已批量删除');
  await loadAll();
}

async function handleBatchStatus({ addresses, status }) {
  try {
    await api.updateMailboxesStatusBatch(addresses, status);
    showToast(`已将 ${addresses.length} 个邮箱设为「${status}」`);
    await loadAll();
  } catch (err) {
    alert(err instanceof Error ? err.message : '批量改状态失败');
  }
}

async function handleUpdateField({ address, field, value }, done) {
  try {
    await api.updateMailboxInfo(address, { [field]: value });
    done?.();
    showToast(field === 'account' ? '账号已更新' : '密码已更新');
    await loadAll();
  } catch (err) {
    alert(err instanceof Error ? err.message : '保存失败');
  }
}

async function handleChangeStatus({ mb, status }) {
  try {
    const res = await api.updateMailboxInfo(mb.address, { status });
    if (res?.item) {
      mb.status = res.item.status;
    }
    showToast(`状态已更新为「${status}」`);
  } catch (err) {
    alert(err instanceof Error ? err.message : '状态更新失败');
    await loadAll();
  }
}

function jumpToMailboxMonitor(address) {
  filterMailbox.value = address;
  activeTab.value = 'monitor';
  loadMessagesOnly();
}

async function openDrawer(msg) {
  const res = await api.getMessage(msg.id);
  drawerMessage.value = res.item;
  await loadAll();
}

async function removeMessage(id) {
  await api.deleteMessage(id);
  if (drawerMessage.value?.id === id) {
    drawerMessage.value = null;
  }
  await loadAll();
}

async function handleSendMail(payload) {
  sending.value = true;
  try {
    await api.sendMail(payload);
    showCompose.value = false;
    showToast('邮件已通过 Resend 发送');
    await loadAll();
  } catch (err) {
    alert(err instanceof Error ? err.message : '发送失败');
  } finally {
    sending.value = false;
  }
}

async function handleResetApiKey() {
  if (!confirm('重置后原 API Key 将立即失效，确定重置吗？')) return;
  const res = await api.resetApiKey();
  if (currentUser.value) {
    currentUser.value = { ...currentUser.value, api_key: res.api_key };
  }
  showToast('API Key 已重置');
}

function connectSse() {
  eventSource?.close();
  const token = getToken();
  const url = token ? `/api/events?token=${encodeURIComponent(token)}` : '/api/events';
  eventSource = new EventSource(url);

  eventSource.addEventListener('connected', () => {
    sseConnected.value = true;
  });

  eventSource.addEventListener('new_message', async (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.direction === 'inbound') {
      showToast(
        msg.extracted_code
          ? `收到验证码 ${msg.extracted_code} (${msg.to_addr})`
          : `收到新邮件: ${msg.subject}`
      );
      playBeep();
      sendDesktopNotification(msg);
    }
    await loadAll();
  });

  eventSource.onerror = () => {
    sseConnected.value = false;
  };
}

const originUrl = computed(() => window.location.origin);

onMounted(async () => {
  sysConfig.value = await api.getConfig();
  if (!getToken()) {
    needLogin.value = true;
    return;
  }
  try {
    const meRes = await api.me();
    currentUser.value = meRes.user;
    await loadAll();
    if (!needLogin.value) {
      connectSse();
    }
  } catch {
    setToken('');
    needLogin.value = true;
  }
});

onUnmounted(() => {
  eventSource?.close();
});
</script>

<template>
  <AuthView v-if="needLogin" @authenticated="handleAuthenticated" />

  <div v-else class="admin-layout">
    <aside class="admin-sidebar">
      <div class="brand">
        <div class="brand-title">📬 注册邮箱总控台</div>
        <div class="brand-sub">Catch-all & 验证码中心</div>
      </div>

      <nav class="nav-menu">
        <button
          class="nav-item"
          :class="{ active: activeTab === 'monitor' }"
          @click="activeTab = 'monitor'"
        >
          <span>📡 实时验证码监控</span>
          <span v-if="stats.unreadMessages > 0" class="nav-badge">{{ stats.unreadMessages }}</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: activeTab === 'mailboxes' }"
          @click="activeTab = 'mailboxes'"
        >
          <span>📮 所有邮箱管理</span>
          <span class="nav-count">{{ stats.totalMailboxes }}</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: activeTab === 'outbound' }"
          @click="activeTab = 'outbound'"
        >
          <span>✉️ Resend 发信记录</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: activeTab === 'api' }"
          @click="activeTab = 'api'"
        >
          <span>🔌 脚本 API 接入</span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <div v-if="currentUser" class="user-badge">
          👤 当前用户：<strong>{{ currentUser.username }}</strong>
        </div>
        <div class="sse-status">
          <span class="dot" :class="sseConnected ? 'dot-ok' : 'dot-warn'" />
          <span>{{ sseConnected ? '实时推送在线' : '推送重连中...' }}</span>
        </div>
        <div class="domain-tags">
          域名：{{ sysConfig?.allowedDomains?.join(', ') }}
        </div>
        <div class="alert-toggles">
          <button
            class="toggle-btn"
            :class="{ on: desktopNotifyEnabled }"
            @click="toggleDesktopNotify"
          >
            {{ desktopNotifyEnabled ? '🔔 桌面通知开' : '🔕 桌面通知关' }}
          </button>
          <button
            class="toggle-btn"
            :class="{ on: soundAlertEnabled }"
            @click="toggleSoundAlert"
          >
            {{ soundAlertEnabled ? '🔊 提示音开' : '🔇 提示音关' }}
          </button>
        </div>
        <button
          class="btn"
          style="width: 100%; margin-top: 10px"
          @click="handleLogout"
        >
          退出登录
        </button>
      </div>
    </aside>

    <div class="admin-main">
      <header class="stats-bar">
        <div class="stat-card">
          <div class="stat-label">已管理邮箱</div>
          <div class="stat-value">{{ stats.totalMailboxes }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">今日收信</div>
          <div class="stat-value">{{ stats.todayInbound }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">已提取验证码</div>
          <div class="stat-value stat-green">{{ stats.withCodeCount }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">未读邮件</div>
          <div class="stat-value stat-blue">{{ stats.unreadMessages }}</div>
        </div>
        <div class="top-actions">
          <button class="btn btn-primary" @click="showCompose = true">✉️ Resend 发信</button>
        </div>
      </header>

      <MonitorTab
        v-if="activeTab === 'monitor'"
        :allowed-domains="sysConfig?.allowedDomains || []"
        :mailboxes="mailboxes"
        :messages="inboundMessages"
        :filter-mailbox="filterMailbox"
        :search-query="searchQuery"
        @update:filter-mailbox="filterMailbox = $event; loadMessagesOnly()"
        @update:search-query="searchQuery = $event; loadMessagesOnly()"
        @create-mailbox="handleCreateSingleMailbox"
        @refresh="loadAll"
        @copy="copyText"
        @open-drawer="openDrawer"
        @delete-message="removeMessage"
      />

      <MailboxesTab
        v-if="activeTab === 'mailboxes'"
        :allowed-domains="sysConfig?.allowedDomains || []"
        :mailboxes="pagedMailboxes"
        :total="mailboxTotal"
        :page="mailboxPage"
        :page-size="mailboxPageSize"
        @create-batch="handleCreateBatchMailbox"
        @batch-delete="handleBatchDelete"
        @batch-status="handleBatchStatus"
        @update-field="handleUpdateField"
        @change-status="handleChangeStatus"
        @jump-monitor="jumpToMailboxMonitor"
        @query-change="handleMailboxQueryChange"
        @copy="copyText"
        @toast="showToast"
      />

      <OutboundTab
        v-if="activeTab === 'outbound'"
        :messages="outboundMessages"
        @compose="showCompose = true"
        @open-drawer="openDrawer"
        @delete-message="removeMessage"
      />

      <ApiDocTab
        v-if="activeTab === 'api'"
        :origin-url="originUrl"
        :primary-domain="sysConfig?.allowedDomains?.[0] || 'syncex.org'"
        :api-key="currentUser?.api_key || ''"
        @copy="copyText"
        @reset-key="handleResetApiKey"
      />
    </div>

    <MessageDrawer
      :message="drawerMessage"
      @close="drawerMessage = null"
      @copy="copyText"
    />

    <ComposeModal
      :visible="showCompose"
      :default-from="sysConfig?.defaultFromEmail || ''"
      :resend-configured="Boolean(sysConfig?.resendConfigured)"
      :sending="sending"
      @close="showCompose = false"
      @submit="handleSendMail"
    />

    <div v-if="toastText" class="toast">{{ toastText }}</div>
  </div>
</template>

<style scoped>
.admin-layout {
  display: flex;
  height: 100vh;
}
.admin-sidebar {
  width: 230px;
  background: #0f172a;
  color: #e2e8f0;
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  flex-shrink: 0;
}
.brand {
  padding: 4px 8px 16px;
  border-bottom: 1px solid #1e293b;
}
.brand-title {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}
.brand-sub {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 3px;
}

.nav-menu {
  flex: 1;
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: transparent;
  border: none;
  color: #cbd5e1;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  text-align: left;
}
.nav-item:hover {
  background: #1e293b;
  color: #fff;
}
.nav-item.active {
  background: #2563eb;
  color: #fff;
  font-weight: 600;
}
.nav-badge {
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
}
.nav-count {
  font-size: 11px;
  color: #94a3b8;
}

.sidebar-footer {
  padding-top: 12px;
  border-top: 1px solid #1e293b;
  font-size: 12px;
}
.user-badge {
  margin-bottom: 8px;
  color: #f8fafc;
}
.sse-status {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot-ok {
  background: #10b981;
}
.dot-warn {
  background: #f59e0b;
}
.domain-tags {
  color: #94a3b8;
  margin-top: 6px;
  word-break: break-all;
}
.alert-toggles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 10px;
}
.toggle-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #94a3b8;
  border-radius: 6px;
  padding: 5px 4px;
  font-size: 11px;
  cursor: pointer;
}
.toggle-btn.on {
  border-color: #2563eb;
  background: #1d4ed8;
  color: #fff;
}

.admin-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px 20px;
  gap: 14px;
  overflow: hidden;
}

.stats-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr) auto;
  gap: 12px;
  align-items: center;
}
.stat-card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 16px;
}
.stat-label {
  font-size: 12px;
  color: var(--muted);
}
.stat-value {
  font-size: 22px;
  font-weight: 700;
  margin-top: 4px;
}
.stat-green {
  color: var(--success);
}
.stat-blue {
  color: var(--primary);
}
.top-actions {
  display: flex;
  gap: 8px;
}

.toast {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: #111827;
  color: #fff;
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 13px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.22);
  pointer-events: none;
  z-index: 100;
}
</style>
