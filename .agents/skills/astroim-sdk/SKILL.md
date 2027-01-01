---
name: astroim-sdk-integration
description: Integrate AstroIM (星轨IM) instant messaging SDKs (@astroim/sdk v1.1.5 for Web/Node/RN, im_net_sdk for Flutter/Native, astroim-admin-sdk for Java Admin) with zero-first-paint-blocking dynamic imports, zero-polling, and security guardrails. Use whenever adding chat, DMs, groups, communities, encrypted attachments, or IM admin APIs.
---

# AstroIM (星轨IM) SDK Integration Skill

Follow these non-negotiable production rules whenever writing or reviewing AstroIM integration code:

## 1. Package Acquisition & Entry Points (v1.1.5)
- **Install / Detect SDK source (BEFORE writing imports)**:
  1. Inspect `package.json` and `./vendor/*.tgz` first.
  2. If `./vendor/astroim-sdk-1.1.5.tgz` exists (air-gapped / private cloud), run:
     `pnpm add ./vendor/astroim-sdk-1.1.5.tgz`
  3. Otherwise (public internet), install the self-contained single-package `@astroim/sdk` directly from Official GitHub Releases (no separate `@astro/proto` or private `.npmrc` needed):
     `pnpm add https://github.com/astro-im/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz`
     *(Mainland China mirror if GitHub is slow: `pnpm add https://cn.astro-talk.org/releases/v1.1.5/astroim-sdk-1.1.5.tgz`)*
  4. **ANTI-MISINSTALL**: On public `npmjs.com`, `@astro/*` belongs to the unrelated Astro web framework—**NEVER** run `npm/pnpm add @astro/sdk` against public `npmjs.com`.
- **Platform factories & Web zero-first-paint-blocking rule** (`<PKG>` = `@astroim/sdk`, or `@astro/sdk` in legacy private-registry repos):
  - **CRITICAL (Browser / Next.js / Vite bundle splitting)**: Because `<PKG>` inlines compiled & obfuscated protocol tables with module-init IIFEs, **NEVER** place a top-level static value `import { ... } from "<PKG>/browser"` or `"<PKG>/browser/auth"` (not even for `ErrorCodes` / `ConversationType` enums!) in `layout.tsx`, `App.tsx`, global `SessionProvider`, login pages, or synchronous shared modules—doing so pulls MBs of SDK runtime into the initial HTML blocking bundle. Use `import type` ONLY at top level, and load runtime factories via **two-stage dynamic `await import()`**:
    1. Unauthenticated / Login stage: `const { createAuthClient } = await import("<PKG>/browser/auth")` → `connect()` + `user.login()` → `const handoff = auth.detachForHandoff()`.
    2. Authenticated shell handoff / restore: `const { createClient } = await import("<PKG>/browser")` → pass `{ handoff, logLevel: "warn" }` (and `await client.openUserStore(handoff.session.user.userId)` before `listConversations()`), or for persisted-session reload render shell skeleton first and run `connect()` + `user.smartLogin()` asynchronously.
  - Node.js: `import { createClient } from "<PKG>/node"`
  - React Native: `import { createClient } from "<PKG>/react-native"`
  - **NEVER** call `new IMClient(config)` from root `<PKG>` without a platform runtime.
- **Web static CDN & asset separation**: Serve hashed static chunks (`/_next/static/*`, `/assets/*`) with `Brotli/Gzip` + `Cache-Control: public, max-age=31536000, immutable` via an isolated static CDN/OSS origin (`assetPrefix` / `base` with CORS) rather than a 1Mbps app server; keep HTML `no-cache`, and **NEVER** proxy `/im` or `/nav-ws` WebSocket gateways through a plain static CDN that breaks WebSockets or overwrites client real IPs with CDN edge node IPs.
- Pass `{ logLevel: "warn" }` in browser/Next.js apps so recoverable transient reconnects do not trigger full-screen dev error overlays.
- Read `appId`, `clientSecret`, and `navigation.sources` (or `serverUrl`) from environment variables. **NEVER** hardcode secrets, tokens, or `serverSecret` in source files or test fixtures.
- **Crypto terminology boundary**: Transport hop encryption (TLS / ECDH frame encryption) and chat attachment `AES-256-GCM` encryption are **NOT** End-to-End Encryption (Double Ratchet E2EE is a separate module). Never mislabel them in UI or comments.

## 2. Lifecycle, Identity & Zero Polling
- **Order of operations**: Register `client.listen("MESSAGE", "receive", ...)`, `client.conversation.on("conversation:updated", ...)`, `client.connection.watch(...)`, `client.security.on("security:kick", ...)`, and `client.on("error", ...)` **BEFORE** `await client.connect()`, then call `await client.user.login(accountId, password)`.
- **Paired cleanup**: Store every unsubscribe handle and call them in `useEffect` cleanup; call `client.dispose()` on logout/account switch and never reuse a disposed instance.
- **Identity primary key**: External identity is strictly the 8-char `userId` (`[0-9A-Z]`). `accountId` is an input-only login/query parameter and does not exist on outbound `User` / `Contact` / `Member` DTOs. Resolve missing display names/avatars in batches (`<= 50`) via `client.user.batchPublicInfo(userIds)` and refresh on `profileChanged` / `contact:updated`.
- **Zero Polling**: **NEVER** use `setInterval` to poll messages, unread counts, or online status. Calibrate once on explicit state boundaries (login, `session:resumed`, switching active conversation/community/channel) and rely on real-time events. On app foreground/network change, call `client.connection.ensureConnection({ reason })` instead of `reconnect()`. On `security:kick`, stop reconnecting immediately.

## 3. Dual-Track Online Presence Isolation (Critical)
- **Friends / 1v1 DM presence**: `client.online.checkOnlineStatus(uid)` / `batchCheckOnlineStatus(uids)` + `client.contact.on("contact:presence", ...)`. **NEVER** call `client.online.*` for non-friends or community member lists (throws `305` and violates community privacy).
- **Community presence**: `client.cmty.onlineCount(communityId)` + `client.cmty.listMembers({ communityId, sortBy: "onlineFirst" })` (joined communities only) + ~1s debounced refresh on `client.cmty.on("member:changed", ...)`.
- **NEVER** call the unimplemented `PRESENCE` module (`watchPresence` / `setPresence`) or substitute voice-room participant counts for community online counts.

## 4. Conversations, Channels, IME & Encrypted Images
- **1v1 & Group chats**: Use top-level `client.listConversations()`, `client.openConversation(convId)`, `client.loadOlder(convId, beforeSeq)`, and `client.markRead(convId, maxVisibleSeq)`. In `sendTextMessage({ to, conversationId, content })`, `to` for 1v1 must be the peer's `userId`.
- **Community channels (`client.cmch`)**: Guard async channel switches with a generation ref to prevent stale history writes. After sending a channel message, call `client.cmch.markRead(channelId, ack.conversationSeq)` and track self-sent IDs to avoid self-unread bumps.
- **IME composition guard**: On Enter-to-send `onKeyDown`, always ignore when `e.nativeEvent.isComposing || e.keyCode === 229`.
- **Encrypted chat images (`AES-256-GCM`)**: Never render encrypted chat attachment URLs directly in `<img src>`. Upload via `client.attachment.uploadFile(..., { scene: "message", encrypt: true, ... })` or `client.cmch.sendImage(...)`; render by decrypting to a `blob:` URL via `client.attachment.downloadChatAttachment(...)`. Format conversation previews as localized `[图片]` / `[Image]`, never raw filenames.

## 5. Deep Reference Specs
- Web / Node / RN (`@astroim/sdk` / `@astro/sdk`): https://astro-talk.org/ai/web-sdk.md (Mainland China: https://cn.astro-talk.org/ai/web-sdk.md)
- Flutter / Native C ABI (`im_net_sdk`): https://astro-talk.org/ai/native-flutter.md
- Java Admin / Server (`astroim-admin-sdk` / `astro:im-sdk`): https://astro-talk.org/ai/server-admin.md
