import { Hono } from 'hono';
import { eq, and, sql, desc, gte } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  people, ministrationReports, minutes, events, transactions,
  osChallenges, actionItems, messages, conversations, goals,
} from '../db/schema';
import { AppEnv } from '../types';

export const dashboardRoutes = new Hono<AppEnv>();

// Get aggregated dashboard summary
dashboardRoutes.get('/summary', async (c) => {
  const accountId = c.get('accountId');
  const role = c.get('role');
  const db = getDb();

  // People count
  const [peopleCount] = await db.select({ n: sql<number>`count(*)::int` }).from(people);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [recentPeopleCount] = await db.select({ n: sql<number>`count(*)::int` }).from(people).where(gte(people.joinedAt, thirtyDaysAgo));

  // Reports (last 7 days)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [recentReports] = await db.select({ n: sql<number>`count(*)::int` }).from(ministrationReports).where(gte(ministrationReports.createdAt, sevenDaysAgo));
  const [totalReports] = await db.select({ n: sql<number>`count(*)::int` }).from(ministrationReports);

  // Minutes
  const [draftMinutes] = await db.select({ n: sql<number>`count(*)::int` }).from(minutes).where(eq(minutes.status, 'draft'));
  const [approvedMinutes] = await db.select({ n: sql<number>`count(*)::int` }).from(minutes).where(eq(minutes.status, 'approved'));

  // Events (upcoming + past)
  const [totalEvents] = await db.select({ n: sql<number>`count(*)::int` }).from(events);

  // Treasury balance
  const treasuryRows = await db.select({
    type: transactions.type,
    total: sql<number>`sum(${transactions.amount})::int`,
  }).from(transactions).groupBy(transactions.type);
  const income = treasuryRows.find((r: any) => r.type === 'income')?.total || 0;
  const expense = treasuryRows.find((r: any) => r.type === 'expense')?.total || 0;
  const balance = income - expense;

  // OS challenges open
  const [openChallenges] = await db.select({ n: sql<number>`count(*)::int` }).from(osChallenges).where(eq(osChallenges.status, 'open'));

  // Actions (for current role)
  const [myActions] = await db.select({ n: sql<number>`count(*)::int` }).from(actionItems).where(and(eq(actionItems.assignedRole, role), eq(actionItems.reviewStatus, 'pending')));

  // Goals (for current user)
  const [pendingGoals] = await db.select({ n: sql<number>`count(*)::int` }).from(goals).where(and(eq(goals.accountId, accountId), eq(goals.status, 'pending')));
  const [approvedGoals] = await db.select({ n: sql<number>`count(*)::int` }).from(goals).where(and(eq(goals.accountId, accountId), eq(goals.status, 'approved')));

  // Messages unread
  const conversationsForMe = await db.select().from(conversations)
    .where(sql`${conversations.participantAId} = ${accountId} OR ${conversations.participantBId} = ${accountId}`);
  const convIds = conversationsForMe.map((c: any) => c.id);
  let unreadMessages = 0;
  if (convIds.length > 0) {
    const [unread] = await db.select({ n: sql<number>`count(*)::int` })
      .from(messages)
      .where(sql`${messages.conversationId} IN ${convIds} AND ${messages.senderId} != ${accountId} AND ${messages.readAt} IS NULL`);
    unreadMessages = unread?.n || 0;
  }

  return c.json({
    people: { total: peopleCount?.n || 0, recent: recentPeopleCount?.n || 0 },
    reports: { total: totalReports?.n || 0, recent: recentReports?.n || 0 },
    minutes: { draft: draftMinutes?.n || 0, approved: approvedMinutes?.n || 0 },
    events: { total: totalEvents?.n || 0 },
    treasury: { income, expense, balance },
    osChallenges: { open: openChallenges?.n || 0 },
    actions: { myPending: myActions?.n || 0 },
    goals: { pending: pendingGoals?.n || 0, approved: approvedGoals?.n || 0 },
    messages: { unread: unreadMessages },
  });
});
