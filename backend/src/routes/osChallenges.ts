import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { osChallenges, schools } from '../db/schema';
import { logAction } from '../lib/audit';
import { AppEnv } from '../types';

export const osChallengesRoutes = new Hono<AppEnv>();

const OS_ROLES = ['os', 'chair', 'patron'];

osChallengesRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const db = getDb();
  const list = await db.select({
    id: osChallenges.id,
    schoolId: osChallenges.schoolId,
    schoolName: schools.name,
    date: osChallenges.date,
    description: osChallenges.description,
    category: osChallenges.category,
    severity: osChallenges.severity,
    actionTaken: osChallenges.actionTaken,
    status: osChallenges.status,
    resolvedAt: osChallenges.resolvedAt,
    topicTackled: osChallenges.topicTackled,
    eventNature: osChallenges.eventNature,
    mentorshipTopics: osChallenges.mentorshipTopics,
    questionsTackled: osChallenges.questionsTackled,
    hardQuestions: osChallenges.hardQuestions,
    ministerChallenges: osChallenges.ministerChallenges,
    recommendations: osChallenges.recommendations,
    createdAt: osChallenges.createdAt,
  })
    .from(osChallenges)
    .leftJoin(schools, eq(osChallenges.schoolId, schools.id))
    .orderBy(desc(osChallenges.date));

  return c.json({ challenges: list });
});

osChallengesRoutes.post('/', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  if (!body.date || !body.description || !body.category) {
    return c.json({ error: 'date, description, category required' }, 400);
  }

  const db = getDb();
  const [challenge] = await db.insert(osChallenges).values({
    schoolId: body.schoolId || null,
    date: new Date(body.date),
    description: body.description,
    category: body.category,
    severity: body.severity || 'medium',
    actionTaken: body.actionTaken || null,
    status: body.status || 'open',
    topicTackled: body.topicTackled || null,
    eventNature: body.eventNature || null,
    mentorshipTopics: body.mentorshipTopics || null,
    questionsTackled: body.questionsTackled || null,
    hardQuestions: body.hardQuestions || null,
    ministerChallenges: body.ministerChallenges || null,
    recommendations: body.recommendations || null,
    createdBy: accountId,
  }).returning();

  await logAction({
    actorAccountId: accountId,
    action: 'os_challenge_created',
    targetType: 'os_challenge',
    targetId: challenge.id,
  });

  return c.json({ challenge }, 201);
});

osChallengesRoutes.put('/:id', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const db = getDb();

  const [existing] = await db.select().from(osChallenges).where(eq(osChallenges.id, id));
  if (!existing) return c.json({ error: 'Not found' }, 404);

  const updates: any = {};
  if (body.actionTaken !== undefined) updates.actionTaken = body.actionTaken;
  if (body.status !== undefined) updates.status = body.status;
  if (body.severity !== undefined) updates.severity = body.severity;
  if (body.topicTackled !== undefined) updates.topicTackled = body.topicTackled;
  if (body.eventNature !== undefined) updates.eventNature = body.eventNature;
  if (body.mentorshipTopics !== undefined) updates.mentorshipTopics = body.mentorshipTopics;
  if (body.questionsTackled !== undefined) updates.questionsTackled = body.questionsTackled;
  if (body.hardQuestions !== undefined) updates.hardQuestions = body.hardQuestions;
  if (body.ministerChallenges !== undefined) updates.ministerChallenges = body.ministerChallenges;
  if (body.recommendations !== undefined) updates.recommendations = body.recommendations;
  if (body.status === 'resolved') updates.resolvedAt = new Date();
  if (body.status === 'open') updates.resolvedAt = null;

  const [updated] = await db.update(osChallenges).set(updates).where(eq(osChallenges.id, id)).returning();

  await logAction({
    actorAccountId: accountId,
    action: 'os_challenge_updated',
    targetType: 'os_challenge',
    targetId: id,
    metadata: updates,
  });

  return c.json({ challenge: updated });
});
