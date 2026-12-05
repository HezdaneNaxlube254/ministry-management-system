import { Hono } from 'hono';
import { eq, desc, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { osChallenges, schools, osChallengeAttendance, people } from '../db/schema';
import { logAction } from '../lib/audit';
import { AppEnv } from '../types';

export const osChallengesRoutes = new Hono<AppEnv>();

const OS_ROLES = ['os', 'chair', 'patron'];

// List all challenges (OS/Chair/Patron)
osChallengesRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!OS_ROLES.includes(role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }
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
    createdAt: osChallenges.createdAt,
  })
    .from(osChallenges)
    .leftJoin(schools, eq(osChallenges.schoolId, schools.id))
    .orderBy(desc(osChallenges.date));

  return c.json({ challenges: list });
});

// Create challenge (OS only)
osChallengesRoutes.post('/', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  if (!body.date || !body.description || !body.category) {
    return c.json({ error: 'date, description, and category are required' }, 400);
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

// Update challenge (status, action, resolution date)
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

// Get attendance for a challenge
osChallengesRoutes.get('/:id/attendance', async (c) => {
  const role = c.get('role');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const db = getDb();
  const attendance = await db.select({
    id: osChallengeAttendance.id,
    personId: osChallengeAttendance.personId,
    fullName: people.fullName,
    phone: people.phone,
  })
    .from(osChallengeAttendance)
    .innerJoin(people, eq(osChallengeAttendance.personId, people.id))
    .where(eq(osChallengeAttendance.challengeId, id));

  return c.json({ attendance });
});

// Update attendance (replaces all for this challenge)
osChallengesRoutes.put('/:id/attendance', async (c) => {
  const role = c.get('role');
  if (!OS_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const attendeeIds: number[] = body.attendeeIds || [];

  const db = getDb();
  const [challenge] = await db.select().from(osChallenges).where(eq(osChallenges.id, id));
  if (!challenge) return c.json({ error: 'Not found' }, 404);

  await db.delete(osChallengeAttendance).where(eq(osChallengeAttendance.challengeId, id));
  if (attendeeIds.length > 0) {
    const rows = attendeeIds.map(personId => ({ challengeId: id, personId }));
    await db.insert(osChallengeAttendance).values(rows);
  }

  return c.json({ message: 'Attendance updated', count: attendeeIds.length });
});
