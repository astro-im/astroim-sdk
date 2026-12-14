/**
 * AstroIM (@astroim/sdk v1.1.5) Minimal Browser Integration Example
 *
 * Install:
 *   pnpm add https://github.com/AstroTalk2026/astroim-sdk/releases/download/v1.1.5/astroim-sdk-1.1.5.tgz
 */
import { createClient, type IMClient } from "@astroim/sdk/browser";

export function createAstroImSession() {
  const client: IMClient = createClient(
    {
      appId: process.env.NEXT_PUBLIC_IM_APP_ID!,
      clientSecret: process.env.NEXT_PUBLIC_IM_CLIENT_SECRET!,
      navigation: {
        sources: [
          { type: "http", url: process.env.NEXT_PUBLIC_IM_NAV_HTTP_URLS! },
          { type: "ws", url: process.env.NEXT_PUBLIC_IM_NAV_WS_URLS! },
        ],
      },
    },
    { logLevel: "warn" },
  );

  // 1. Register real-time listeners BEFORE calling connect() (Zero Polling)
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
    async login(accountId: string, password: string) {
      await client.connect();
      const res = await client.user.login(accountId, password);
      const conversations = await client.listConversations();
      // External primary key is strictly the 8-char res.userId (never accountId)
      return { userId: res.userId, conversations };
    },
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
