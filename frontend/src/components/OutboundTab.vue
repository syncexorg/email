<script setup>
defineProps({
  messages: { type: Array, default: () => [] },
});

const emit = defineEmits(['compose', 'open-drawer', 'delete-message']);
</script>

<template>
  <section class="content-card">
    <div class="toolbar">
      <div class="cell-bold">Resend 发信记录（共 {{ messages.length }} 封）</div>
      <button class="btn btn-primary" @click="emit('compose')">✉️ 发送新邮件</button>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>发件人</th>
            <th>收件人</th>
            <th>主题</th>
            <th style="width: 160px">发送时间</th>
            <th style="width: 130px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="messages.length === 0">
            <td colspan="5" class="empty-cell">暂无发信记录</td>
          </tr>
          <tr v-for="m in messages" :key="m.id">
            <td>{{ m.from_addr }}</td>
            <td>{{ m.to_addr }}</td>
            <td>{{ m.subject }}</td>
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
