/**
 * AstroIM (@astroim/sdk v1.1.5) Two-Stage Lazy-Loaded Browser Integration Example
 *
 * CRITICAL BUNDLE RULE:
 *   Keep top-level imports strictly `import type` (zero bytes in initial HTML bundle).
 *   Load `@astroim/sdk/browser/auth` and `@astroim/sdk/browser` via dynamic `await import()`
 *   and transfer the live authenticated socket with `auth.detachForHandoff()`.
 *
 * Install:
 *   pnpm add https://github.com/astro-im/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz
 */
import type { IMClient } from "@astroim/sdk/browser";
import type { AuthClient, AuthSessionHandoff, IMConfigInit } from "@astroim/sdk/browser/auth";

export function getBaseImConfig(): IMConfigInit {
  return {
    appId: process.env.NEXT_PUBLIC_IM_APP_ID!,
    clientSecret: process.env.NEXT_PUBLIC_IM_CLIENT_SECRET!,
    navigation: {
      sources: [
        { type: "http", url: process.env.NEXT_PUBLIC_IM_NAV_HTTP_URLS! },
        { type: "ws", url: process.env.NEXT_PUBLIC_IM_NAV_WS_URLS! },
      ],
    },
  };
}

/** Stage 1 (Login page): lazy-load lightweight AuthClient after first paint */
export async function connectAuthSession() {
  const { createAuthClient } = await import("@astroim/sdk/browser/auth");
  const auth: AuthClient = createAuthClient(getBaseImConfig(), { logLevel: "warn" });
  const unwatchConnection = auth.connection.watch((snapshot) => {
    console.log("Auth connection availability:", snapshot.availability);
  });

  await auth.connect();
  return {
    auth,
    async loginAndDetach(accountId: string, password: string): Promise<AuthSessionHandoff> {
      await auth.user.login(accountId, password);
      unwatchConnection();
      // Detaches live WebSocket + authenticated local session without closing transport
      return auth.detachForHandoff();
    },
    dispose() {
      unwatchConnection();
      auth.dispose();
    },
  };
}

function bindRealtimeListeners(client: IMClient) {
  const onError = (err: unknown) => console.warn("[AstroIM]", err);
  client.on("error", onError);

  const offMessage = client.listen("MESSAGE", "receive", (envelope) => {
    console.log("Incoming message DTO:", envelope.payload);
  });

  const onConversationUpdated = () => {
    // Project sidebar unread badge & conversation summary updates here
  };
  client.conversation.on("conversation:updated", onConversationUpdated);

  const unwatchConnection = client.connection.watch((snapshot) => {
    console.log("Connection availability:", snapshot.availability);
  });

  const onKick = (event: unknown) => {
    // Kicked / disabled / device limit reached -> stop reconnecting & notify user
    console.warn("Session terminated:", event);
    void client.disconnect();
  };
  client.security.on("security:kick", onKick);

  return {
    client,
    async sendDirectText(peerUserId: string, conversationId: string, content: string) {
      return client.message.sendTextMessage({
        to: peerUserId,
        conversationId,
        content,
      });
    },
    dispose() {
      offMessage();
      unwatchConnection();
      client.off("error", onError);
      client.conversation.off("conversation:updated", onConversationUpdated);
      client.security.off("security:kick", onKick);
      client.dispose();
    },
  };
}

/** Stage 2A (Post-login): lazy-load full IMClient and adopt live AuthClient socket with zero reconnect */
export async function adoptAuthenticatedSession(handoff: AuthSessionHandoff) {
  const { createClient } = await import("@astroim/sdk/browser");
  const client = createClient(
    { ...getBaseImConfig(), serverUrl: handoff.serverUrl },
    { handoff, logLevel: "warn" },
  );
  const session = bindRealtimeListeners(client);
  // External primary key is strictly the 8-char userId (never accountId)
  const userId = handoff.session.user.userId;
  await client.openUserStore(userId);
  const conversations = await client.listConversations();
  return { ...session, userId, conversations };
}

/** Stage 2B (Page reload with persisted session): render shell skeleton first, then lazy-load & smartLogin */
export async function restorePersistedSession() {
  const { createClient } = await import("@astroim/sdk/browser");
  const client = createClient(getBaseImConfig(), { logLevel: "warn" });
  const session = bindRealtimeListeners(client); // Register listeners BEFORE connect()
  await client.connect();
  const res = await client.user.smartLogin();
  const conversations = await client.listConversations();
  return { ...session, userId: res.userId, conversations };
}
