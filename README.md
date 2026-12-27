# AIVueApp 前端（Vue3-AI-Chat-Mobile-Frontend）

**个人全栈项目前端：移动端 AI 角色聊天应用（配套 AiOne 后端）**
![Vue3](https://img.shields.io/badge/Vue-3.5-green.svg)
![Vite](https://img.shields.io/badge/Vite-rolldown--vite-purple.svg)
![Pinia](https://img.shields.io/badge/Pinia-3.x-yellow.svg)
![License](https://img.shields.io/badge/License-MIT-lightgrey.svg)

## 📖 项目概述

这是个人全栈 AI 聊天项目的前端仓库，配套后端仓库为 [AiOne](https://github.com/piouyang-hash/AiOne)。基于 **Vue 3 + JavaScript + Vite + Pinia** 构建，界面与交互主要面向手机端设计（支持浏览器手机模拟模式预览，并提供了 Capacitor Android 工程用于打包移动应用）。

通信方式采用 **HTTP 接口处理业务与发送消息 + WebSocket 接收 AI 流式推送**，不是全量基于 WebSocket：
- 发送消息调用后端 `POST /ai/chat/send`，重新生成调用 `POST /ai/chat/regenerate`（请求携带 JWT）。
- AI 回复由后端 Netty WebSocket 服务（默认 `8094` 端口、`/ws` 路径）按切分后的句子实时推送到前端气泡中展示。

## 🛠️ 技术栈

| 技术分类 | 框架/库 | 用途 |
|---|---|---|
| 核心框架 | Vue 3 | 页面与响应式视图 |
| 构建工具 | Vite（`rolldown-vite`） | 开发服务器与生产构建 |
| 状态管理 | Pinia | 会话、消息、实时接收任务等状态拆分管理 |
| 路由 | Vue Router | 页面路由与登录守卫 |
| 网络通信 | Axios + 原生 WebSocket | HTTP 接口请求与流式消息推送（开发环境通过 Vite `/ws` 代理到后端 `8094`） |
| UI 与手势 | Element Plus + 自定义移动端组件 + Hammer.js | 部分基础组件、左滑操作等移动端手势交互 |
| 富文本渲染 | Markdown 渲染 + KaTeX + highlight.js + DOMPurify / xss | AI 回复 Markdown、公式、代码高亮与 XSS 过滤 |
| 移动端打包 | Capacitor | Android 工程封装（`android/`） |

## ✨ 主要功能

- **用户与登录**：登录、注册、验证码校验（本地开发环境下后端固定验证码 `111111`）、双 Token 定时提前刷新续期。
- **会话侧边栏与角色分组**：会话与消息状态拆分（Store 解耦）、角色列表左滑操作、未读状态展示。
- **AI 聊天界面**：
  - 逐句气泡展示（切分模式）与连续展示模式切换；
  - 用户主动发新消息触发后端“拟人打断”——旧任务在说完收尾句数后自然结束并落库，而不是简单掐断；
  - 支持消息重生成、移动端气泡长按/滑动手势交互。
- **个人中心与积分**：资料编辑、充值商品与下单跳转支付、积分/Token 流水查询、意见反馈。
- **KeepAlive 与页面状态**：针对移动端返回上一页的场景保留部分路由组件状态，并对抽屉/转场样式做局部作用域隔离。

## 🚀 本地运行

### 环境要求
- Node.js 18+（建议使用 Node 20 及以上）
- 配套后端已在本机启动（HTTP `8080`、WebSocket `8094`）

### 配置与启动
1. 安装依赖：
   ```bash
   npm install
   ```
2. 修改根目录 `.env` 中的 `VITE_BASE_IP` 为后端所在机器的 IP（本机调试填 `127.0.0.1`；手机真机连同一局域网 WiFi 调试时填电脑的局域网 IP，并保证手机能访问电脑端口）。
   - 各业务 HTTP 基础地址默认统一指向 `VITE_BASE_IP:8080`（新单体架构）。
   - `VITE_WS_API_BASE` 默认走 `ws://<VITE_BASE_IP>:5175/ws`，由 Vite 开发服务器把 `/ws` 代理转发到 `ws://127.0.0.1:8094`，方便手机只连前端端口。
3. 启动开发服务器：
   ```bash
   npm run dev
   ```
   默认端口 `5175` 并监听 `0.0.0.0`（局域网内手机可访问电脑的局域网 IP 加 5175 端口）。浏览器预览时建议打开 F12 切换为手机设备尺寸，以获得接近真机的布局与触摸体验。

### 构建验证与生产产物
```bash
npm run build
```
构建产物输出到 `dist/` 目录（本项目已在本机通过 `npm run build` 验证编译通过）。

## ⚠️ 当前已知边界（如实说明）
- **非全量 WebSocket**：发送消息和大多数业务操作走 HTTP，WebSocket 主要用于接收 AI 流式回复与后端主动推送。
- **断线补偿有限**：后端在用户不在线时跳过 WS 推送，前端重连后主要依赖重新拉取历史消息恢复，离线增量消息补偿尚未完整接入。
- **登录态持久化与 401 自动刷新待完善**：Token 刷新通过定时器提前触发；页面刷新后 `user` store 未做持久化可能导致登录态丢失，业务请求收到 401 后自动刷新重试尚未实现，因此生产部署建议结合后端 Cookie/持久化方案继续完善。
- **后端部分能力为独立原型**：后端 RAG 向量检索目前是独立接口原型、小世界主动消息未完整接入主聊天生成链路，前端对应入口不代表该能力已形成完整业务闭环。

## 📄 许可证
MIT License（个人学习与交流项目）
