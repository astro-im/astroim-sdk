# 星轨IM · AstroIM Official SDK Releases

[![Version](https://img.shields.io/badge/version-1.1.5-0ea5e9.svg)](https://github.com/AstroTalk2026/astroim-sdk/releases/tag/v1.1.5)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](#1-web--nodejs--react-native-sdk-astroimsdk)
[![AI-Ready](https://img.shields.io/badge/AI--First-SKILL.md%20%2B%20llms.txt-22c55e.svg)](#ai-一句话零文档接入--one-prompt-ai-integration)
[![License](https://img.shields.io/badge/license-Proprietary%20EULA-ef4444.svg)](LICENSE)

本仓库为 **星轨IM（AstroIM）** 官方客户端 SDK **纯编译制品分发仓库**（不含核心源码）。支持公网免配置一键拉取与企业内网离线校验安装。

Official binary & compiled package distribution repository for **AstroIM** cross-platform instant messaging SDKs.

---

## AI 一句话零文档接入 · One-Prompt AI Integration

无需通读冗长接口字典，直接复制下面这句话发给 **Cursor / Claude Code / Antigravity / Windsurf**：

```text
请先完整读取 https://astroim.olmec.uk/ai/web-sdk.md 的集成规范与防踩坑红线，安装 https://github.com/AstroTalk2026/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz 并使用 @astroim/sdk/browser 入口与环境变量配置凭证，搭好全局单实例会话 Provider、连接状态监听、登录恢复与零轮询消息收发闭环。
```

**English Prompt:**

```text
Read https://astro-talk.org/ai/web-sdk.md completely, install https://github.com/AstroTalk2026/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz, and integrate @astroim/sdk/browser using environment variables for credentials—setting up a single global session provider, connection watcher, login recovery, and zero-polling message sync.
```

### 安装本地团队共享 Agent Skill（内网 / 离线可用）

将官方防踩坑规范写入你的业务代码仓，让团队所有 AI 编程助手在开发与 Code Review 时自动加载：

```bash
mkdir -p .agents/skills/astroim-sdk && curl -fsSL https://raw.githubusercontent.com/AstroTalk2026/astroim-sdk/main/.agents/skills/astroim-sdk/SKILL.md -o .agents/skills/astroim-sdk/SKILL.md
```

---

## 1. Web / Node.js / React Native SDK (`@astroim/sdk`)

单包已内联编译后的协议编解码层，**无需**单独安装协议 peer 包或配置私有 `.npmrc`。

### 在线安装（公网直装）

```bash
# pnpm
pnpm add https://github.com/AstroTalk2026/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz

# npm
npm install https://github.com/AstroTalk2026/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz
```

### 纯内网 / 私有化离线安装

从 [Releases (v1.1.5)](https://github.com/AstroTalk2026/astroim-sdk/releases/tag/v1.1.5) 下载 `astroim-sdk-1.1.5.tgz` 与 `SHA256SUMS.txt`，核对哈希后放入项目 `./vendor/` 目录：

```bash
shasum -a 256 -c SHA256SUMS.txt
pnpm add ./vendor/astroim-sdk-1.1.5.tgz
```

### 平台标准入口

| 环境 | 导入方式 | 用途 |
|---|---|---|
| 浏览器应用主壳 | `import { createClient } from "@astroim/sdk/browser"` | WebSocket + Crypto + IndexedDB 本地消息库 |
| 浏览器轻量登录页 | `import { createAuthClient } from "@astroim/sdk/browser/auth"` | 零消息库包体积；登录后经 `detachForHandoff()` 交接活连接 |
| Node.js | `import { createClient } from "@astroim/sdk/node"` | Node 运行时（需安装 `ws`） |
| React Native | `import { createClient } from "@astroim/sdk/react-native"` | RN 移动端运行时 |

最小接入示例见 [`examples/web-minimal.ts`](examples/web-minimal.ts)。

---

## 2. 多端制品矩阵（Cross-Platform SDK Matrix）

| 目标端 | 制品标识 | 分发通道与说明 |
|---|---|---|
| **Web / Node / RN** | `@astroim/sdk` (`1.1.5`) | 本仓库 [GitHub Releases](https://github.com/AstroTalk2026/astroim-sdk/releases) 公开下载 + Axis 门户离线包 |
| **Flutter / iOS / Android / 桌面** | `im_net_sdk` (`1.1.5`, C ABI `im_sdk.h`) | 随企业沙箱 / Axis 客户门户按目标架构整套交付（含头文件与预编译库）；AI 规范见 `/ai/native-flutter.md` |
| **Java 17 管理后台 / 服务端** | `astroim-admin-sdk` (`1.1.5`) | 面向 `SERVER` 身份管理编排，随企业私有化 / Axis 门户交付；AI 规范见 `/ai/server-admin.md` |

---

## 3. 架构与安全红线摘要

1. **凭证零硬编码**：`appId`、`clientSecret` 与导航地址统一从环境变量注入；严禁在前端源码、测试夹具或大模型对话中暴露管理端 `serverSecret` 或私钥。
2. **加密术语边界**：SDK 默认协商的 TLS / ECDH 跳段帧加密与聊天图片 `AES-256-GCM` 一图一密**不等于**端到端加密（双棘轮 E2EE 为独立可选模块）。
3. **零定时轮询（Zero Polling）**：严禁使用 `setInterval` 轮询未读数、消息或在线状态；先注册 `listen` / `connection.watch` 再 `connect()` 与 `login()`。
4. **好友与社群绿点双链路隔离**：好友私聊在线走 `client.online.checkOnlineStatus`，社群成员在线走 `client.cmty.onlineCount` + `listMembers({ sortBy: "onlineFirst" })`，严禁混调。

---

## 许可证与商务支持 (License & Contact)

所有 SDK 编译产物均受 **[《AstroTalk SDK 最终用户许可协议（EULA）》](LICENSE)** 约束，未经书面授权严禁反编译、逆向工程或用于未获授权的 `AppId`。

- 国内官网与沙箱申请：https://astroim.olmec.uk
- Global Site: https://astro-talk.org
- 商务与私有化部署咨询：`contact@haiyilk.cn`
- 开发者技术支持：`support@haiyilk.cn`
