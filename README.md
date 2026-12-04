# 轻量级验证码邮箱系统（Node.js + Vue 3 + Resend）

专为**注册接收验证码**场景设计，支持 Catch-all 无限随机邮箱、验证码/验证链接自动提取、SSE 实时推送、API 自动化查询，以及通过 Resend 中继发信。

## 目录结构

- `backend/`：Node.js (ESM JavaScript) + Express 5 + `smtp-server` + MongoDB + Resend SDK
- `frontend/`：Vite + Vue 3 (JavaScript) Web 控制台

## 快速本地运行

### 1. 配置环境变量

编辑 `backend/.env`（已从 `.env.example` 复制）：
- `ALLOWED_DOMAINS`：你的域名（如 `yourdomain.com`）
- `MONGODB_URI`：MongoDB 连接地址（默认 `mongodb://127.0.0.1:27017/mail_system`）
- `ADMIN_PASSWORD`：Web 控制台登录密码（默认 `changeme123`）
- `API_KEY`：脚本调用 API 时使用的 `X-API-Key`
- `RESEND_API_KEY`：在 [Resend](https://resend.com) 申请的 API Key（用于发信）

### 2. 启动后端（HTTP + SMTP 收信）

```bash
cd backend
npm install
npm run dev
```

### 3. 启动前端（开发模式）

```bash
cd frontend
npm install
npm run dev
```

访问 `http://localhost:5173`，点击右上角 **「模拟收信测试」** 即可体验完整收信与验证码提取流程。

### 4. 生产构建（单进程托管）

```bash
cd frontend && npm run build
cd ../backend && npm start
```

构建后后端会自动托管 `frontend/dist` 静态资源，只需访问 `http://服务器IP:3000`。

## 公网部署 DNS 配置

1. **A 记录**：`mail.yourdomain.com` $\rightarrow$ 你的服务器公网 IP
2. **MX 记录**：`@` $\rightarrow$ `mail.yourdomain.com`（优先级 10）
3. **服务器防火墙**：放行入站 `TCP 25`（收信）与 `TCP 3000` / `80` / `443`（Web），注意生产环境 `.env` 中将 `SMTP_PORT=25`。
4. **发信 DNS**：按 Resend 后台提示添加 SPF / DKIM 记录即可。
