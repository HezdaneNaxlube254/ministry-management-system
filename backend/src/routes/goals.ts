import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { goals, accounts } from '../db/schema';
import { logAction } from '../lib/audit';
import { AppEnv } from '../types';

export const goalsRoutes = new Hono<AppEnv>();

const EXEC_ROLES = ['chair', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];

// Get my goals (current user)
goalsRoutes.get('/my', async (c) => {
  const accountId = c.get('accountId');
  const db = getDb();
  const list = await db.select().from(goals).where(eq(goals.accountId, accountId)).orderBy(desc(goals.createdAt));
  return c.json({ goals: list });
});

// Submit new goals (replaces all pending goals for current user)
goalsRoutes.post('/', async (c) => {
  const accountId = c.get('accountId');
  const role = c.get('role');

  if (!EXEC_ROLES.includes(role)) {
    return c.json({ error: 'Only exec members submit goals' }, 403);
  }

  const body = await c.req.json();
  if (!Array.isArray(body.goals) || body.goals.length < 3) {
    return c.json({ error: 'Minimum 3 goals required' }, 400);
  }

  for (const g of body.goals) {
    if (!g.title || g.title.trim().length === 0) {
      return c.json({ error: 'Every goal needs a title' }, 400);
    }
  }

  const db = getDb();

  // Delete any existing pending goals for this user (allow re-submission)
  await db.delete(goals).where(and(eq(goals.accountId, accountId), eq(goals.status, 'pending')));

  // Insert new goals
  const rows = body.goals.map((g: any) => ({
    accountId,
    termId: 1,
    title: g.title.trim(),
    measures: g.measures || null,
    startDate: g.startDate ? new Date(g.startDate) : null,
    endDate: g.endDate ? new Date(g.endDate) : null,
    status: 'pending',
  }));

  await db.insert(goals).values(rows);

  await logAction({
    actorAccountId: accountId,
    action: 'goals_submitted',
    targetType: 'goals',
    metadata: { count: rows.length },
  });

  return c.json({ message: `${rows.length} goals submitted for Chair approval`, count: rows.length }, 201);
});

// Chair: list all pending goals grouped by account
goalsRoutes.get('/pending', async (c) => {
  const status = c.req.query('status') || 'pending';

  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const db = getDb();
  const pending = await db.select({
    id: goals.id,
    accountId: goals.accountId,
    title: goals.title,
    measures: goals.measures,
    startDate: goals.startDate,
    endDate: goals.endDate,
    status: goals.status,
    createdAt: goals.createdAt,
    username: accounts.username,
    role: accounts.role,
    displayName: accounts.displayName,
  })
    .from(goals)
    .innerJoin(accounts, eq(goals.accountId, accounts.id))
    .where(eq(goals.status, status))
    .orderBy(desc(goals.createdAt));

  // Group by accountId
  const grouped: Record<number, any> = {};
  for (const g of pending) {
    if (!grouped[g.accountId]) {
      grouped[g.accountId] = {
        accountId: g.accountId,
        username: g.username,
        displayName: g.displayName,
        role: g.role,
        goals: [],
      };
    }
    grouped[g.accountId].goals.push({
      id: g.id,
      title: g.title,
      measures: g.measures,
      startDate: g.startDate,
      endDate: g.endDate,
      createdAt: g.createdAt,
    });
  }

  return c.json({ groups: Object.values(grouped) });
});

// Chair: get all goals for a specific account
goalsRoutes.get('/account/:accountId', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const accountId = Number(c.req.param('accountId'));
  const db = getDb();
  const list = await db.select().from(goals).where(eq(goals.accountId, accountId)).orderBy(desc(goals.createdAt));
  return c.json({ goals: list });
});

// Chair: approve a single goal
goalsRoutes.put('/:id/approve', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const db = getDb();
  const [updated] = await db.update(goals).set({
    status: 'approved',
    approvedBy: accountId,
    approvedAt: new Date(),
  }).where(eq(goals.id, id)).returning();

  if (!updated) return c.json({ error: 'Goal not found' }, 404);

  await logAction({
    actorAccountId: accountId,
    action: 'goal_approved',
    targetType: 'goal',
    targetId: id,
  });

  return c.json({ goal: updated });
});

// Chair: reject a single goal (requires reason)
goalsRoutes.put('/:id/reject', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  if (!body.reason || body.reason.trim().length < 5) {
    return c.json({ error: 'Rejection reason required (min 5 chars)' }, 400);
  }

  const db = getDb();
  const [updated] = await db.update(goals).set({
    status: 'rejected',
    rejectionReason: body.reason.trim(),
    approvedBy: accountId,
    approvedAt: new Date(),
  }).where(eq(goals.id, id)).returning();

  if (!updated) return c.json({ error: 'Goal not found' }, 404);

  await logAction({
    actorAccountId: accountId,
    action: 'goal_rejected',
    targetType: 'goal',
    targetId: id,
    metadata: { reason: body.reason.trim() },
  });

  return c.json({ goal: updated });
});

// Check if current user has submitted goals (for onboarding gate)
goalsRoutes.get('/status', async (c) => {
  const accountId = c.get('accountId');
  const db = getDb();
  const list = await db.select().from(goals).where(eq(goals.accountId, accountId));
  const hasAny = list.length > 0;
  const hasApproved = list.some((g: any) => g.status === 'approved');
  return c.json({ hasSubmitted: hasAny, hasApproved, count: list.length });
});
