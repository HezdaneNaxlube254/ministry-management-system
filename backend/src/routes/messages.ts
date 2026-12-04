import { Hono } from 'hono';
import { eq, or, and, desc, sql } from 'drizzle-orm';
import { getDb } from '../db/client';
import { conversations, messages, accounts } from '../db/schema';
import { AppEnv } from '../types';

export const messagesRoutes = new Hono<AppEnv>();

const EXEC_ROLES = ['chair', 'patron', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];

// Check if two roles are allowed to message each other
function canMessage(senderRole: string, recipientRole: string): boolean {
  if (senderRole === 'facilitator') {
    return recipientRole === 'secretary';
  }
  if (recipientRole === 'facilitator') {
    return senderRole === 'secretary';
  }
  return EXEC_ROLES.includes(senderRole) && EXEC_ROLES.includes(recipientRole);
}

// List all conversations for current user
messagesRoutes.get('/conversations', async (c) => {
  const accountId = c.get('accountId');
  const db = getDb();

  const convos = await db
    .select()
    .from(conversations)
    .where(or(
      eq(conversations.participantAId, accountId),
      eq(conversations.participantBId, accountId)
    ))
    .orderBy(desc(conversations.lastMessageAt));

  // Enrich with other participant info + unread count
  const enriched = await Promise.all(convos.map(async (conv) => {
    const otherId = conv.participantAId === accountId ? conv.participantBId : conv.participantAId;
    const [other] = await db.select().from(accounts).where(eq(accounts.id, otherId));

    const unread = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(messages)
      .where(and(
        eq(messages.conversationId, conv.id),
        sql`${messages.senderId} != ${accountId}`,
        sql`${messages.readAt} IS NULL`
      ));

    return {
      id: conv.id,
      otherUsername: other?.username || 'Unknown',
      otherDisplayName: other?.displayName || other?.username,
      otherRole: other?.role,
      lastMessageAt: conv.lastMessageAt,
      unreadCount: unread[0]?.count || 0,
    };
  }));

  return c.json({ conversations: enriched });
});

// Get messages in a conversation
messagesRoutes.get('/conversations/:id', async (c) => {
  const convId = Number(c.req.param('id'));
  const accountId = c.get('accountId');
  const db = getDb();

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
  if (!conv) return c.json({ error: 'Conversation not found' }, 404);

  if (conv.participantAId !== accountId && conv.participantBId !== accountId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const list = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, convId))
    .orderBy(messages.createdAt);

  // Mark messages from other party as read
  await db.update(messages).set({ readAt: new Date() }).where(and(
    eq(messages.conversationId, convId),
    sql`${messages.senderId} != ${accountId}`,
    sql`${messages.readAt} IS NULL`
  ));

  const otherId = conv.participantAId === accountId ? conv.participantBId : conv.participantAId;
  const [other] = await db.select().from(accounts).where(eq(accounts.id, otherId));

  return c.json({
    messages: list,
    other: { id: other?.id, username: other?.username, displayName: other?.displayName, role: other?.role },
  });
});

// Start a new conversation with a specific user
messagesRoutes.post('/conversations/start', async (c) => {
  const accountId = c.get('accountId');
  const myRole = c.get('role');
  const body = await c.req.json();
  const targetUsername = body.username;

  if (!targetUsername) return c.json({ error: 'username required' }, 400);

  const db = getDb();
  const [target] = await db.select().from(accounts).where(eq(accounts.username, targetUsername));
  if (!target) return c.json({ error: 'User not found' }, 404);
  if (target.id === accountId) return c.json({ error: 'Cannot message yourself' }, 400);

  if (!canMessage(myRole, target.role)) {
    return c.json({ error: `You cannot message a ${target.role} directly` }, 403);
  }

  // Check if conversation exists
  const [existing] = await db
    .select()
    .from(conversations)
    .where(or(
      and(eq(conversations.participantAId, accountId), eq(conversations.participantBId, target.id)),
      and(eq(conversations.participantAId, target.id), eq(conversations.participantBId, accountId))
    ));

  if (existing) return c.json({ conversationId: existing.id, existing: true });

  const [newConv] = await db.insert(conversations).values({
    participantAId: accountId,
    participantBId: target.id,
  }).returning();

  return c.json({ conversationId: newConv.id, existing: false }, 201);
});

// Send a message (to an existing conversation)
messagesRoutes.post('/conversations/:id/send', async (c) => {
  const convId = Number(c.req.param('id'));
  const accountId = c.get('accountId');
  const body = await c.req.json();

  if (!body.body || body.body.trim().length === 0) {
    return c.json({ error: 'Message cannot be empty' }, 400);
  }

  const db = getDb();
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
  if (!conv) return c.json({ error: 'Conversation not found' }, 404);
  if (conv.participantAId !== accountId && conv.participantBId !== accountId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const [msg] = await db.insert(messages).values({
    conversationId: convId,
    senderId: accountId,
    body: body.body.trim(),
  }).returning();

  // Update conversation lastMessageAt
  await db.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, convId));

  return c.json({ message: msg }, 201);
});

// List available recipients for current user
messagesRoutes.get('/contacts', async (c) => {
  const accountId = c.get('accountId');
  const myRole = c.get('role');
  const db = getDb();

  const all = await db.select().from(accounts);
  const contactable = all.filter((a: any) => {
    if (a.id === accountId) return false;
    if (!a.isActive) return false;
    return canMessage(myRole, a.role);
  });

  return c.json({
    contacts: contactable.map((a: any) => ({
      id: a.id,
      username: a.username,
      displayName: a.displayName,
      role: a.role,
    })),
  });
});
