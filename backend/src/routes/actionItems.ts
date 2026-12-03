import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { actionItems, minutes } from '../db/schema';
import { logAction } from '../lib/audit';
import { AppEnv } from '../types';

export const actionItemsRoutes = new Hono<AppEnv>();

const EXEC_ROLES = ['chair', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];

// Get actions assigned to the current user's role
actionItemsRoutes.get('/my', async (c) => {
  const role = c.get('role');
  if (!EXEC_ROLES.includes(role)) {
    return c.json({ actions: [] });
  }

  const db = getDb();
  const actions = await db.select({
    id: actionItems.id,
    description: actionItems.description,
    assignedRole: actionItems.assignedRole,
    dueDate: actionItems.dueDate,
    status: actionItems.status,
    reviewStatus: actionItems.reviewStatus,
    reviewedAt: actionItems.reviewedAt,
    createdAt: actionItems.createdAt,
    minutesId: actionItems.minutesId,
  })
    .from(actionItems)
    .where(eq(actionItems.assignedRole, role))
    .orderBy(desc(actionItems.createdAt));

  return c.json({ actions });
});

// Get ALL actions (Chair/Patron only) — for review page
actionItemsRoutes.get('/all', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const db = getDb();
  const actions = await db.select().from(actionItems).orderBy(desc(actionItems.createdAt));
  return c.json({ actions });
});

// Assignee marks action as done → moves to pending_review
actionItemsRoutes.put('/:id/mark-done', async (c) => {
  const id = Number(c.req.param('id'));
  const role = c.get('role');
  const accountId = c.get('accountId');
  const db = getDb();

  const [action] = await db.select().from(actionItems).where(eq(actionItems.id, id));
  if (!action) return c.json({ error: 'Not found' }, 404);
  if (action.assignedRole !== role) {
    return c.json({ error: 'This action is not assigned to your role' }, 403);
  }
  if (action.reviewStatus === 'done') {
    return c.json({ error: 'This action is already approved as done' }, 400);
  }

  await db.update(actionItems).set({
    status: 'pending_review',
    reviewStatus: 'pending_review',
    completedAt: new Date(),
  }).where(eq(actionItems.id, id));

  await logAction({
    actorAccountId: accountId,
    action: 'action_marked_done',
    targetType: 'action_item',
    targetId: id,
  });

  return c.json({ message: 'Action marked as done. Awaiting Chair review.' });
});

// Chair reviews: approve as done OR send back
actionItemsRoutes.put('/:id/review', async (c) => {
  const id = Number(c.req.param('id'));
  const role = c.get('role');
  const accountId = c.get('accountId');
  const body = await c.req.json();

  if (role !== 'chair' && role !== 'patron') {
    return c.json({ error: 'Only Chair can review actions' }, 403);
  }

  if (!body.decision || !['approve', 'send_back'].includes(body.decision)) {
    return c.json({ error: 'decision must be approve or send_back' }, 400);
  }

  // Send-back requires a reason
  if (body.decision === 'send_back' && (!body.comment || body.comment.trim().length < 5)) {
    return c.json({ error: 'A reason (min 5 chars) is required when sending back an action item' }, 400);
  }

  const db = getDb();
  const [action] = await db.select().from(actionItems).where(eq(actionItems.id, id));
  if (!action) return c.json({ error: 'Not found' }, 404);

  const newStatus = body.decision === 'approve' ? 'done' : 'pending';

  await db.update(actionItems).set({
    status: newStatus,
    reviewStatus: newStatus,
    reviewedBy: accountId,
    reviewedAt: new Date(),
  }).where(eq(actionItems.id, id));

  await logAction({
    actorAccountId: accountId,
    action: body.decision === 'approve' ? 'action_approved' : 'action_sent_back',
    targetType: 'action_item',
    targetId: id,
    metadata: body.comment ? { comment: body.comment } : undefined,
  });

  return c.json({ message: body.decision === 'approve' ? 'Action approved' : 'Action sent back for review' });
});
