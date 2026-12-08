import { Hono } from 'hono';
import { peopleService } from '../features/people/service';
import { AppEnv } from '../types';

export const peopleRoutes = new Hono<AppEnv>();

peopleRoutes.get('/search', async (c) => {
  const query = c.req.query('q') || '';
  const results = await peopleService.search(query);
  return c.json({ results });
});

// Direct member creation (all exec can create)
peopleRoutes.post('/create', async (c) => {
  const role = c.get('role');
  const EXEC_ROLES = ['chair', 'patron', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];
  if (!EXEC_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  if (!body.fullName || typeof body.fullName !== 'string') {
    return c.json({ error: 'fullName required' }, 400);
  }

  const result = await peopleService.addPerson(body.fullName, body.phone || null, body.force === true);
  if (result.warning) {
    return c.json({ warning: result.warning, duplicates: result.duplicates }, 409);
  }

  // Save additional fields + generate member number
  if (!result.person) {
    return c.json({ error: 'Person creation failed' }, 500);
  }

  const { getDb } = await import('../db/client');
  const { people } = await import('../db/schema');
  const { eq, sql } = await import('drizzle-orm');
  const db = getDb();

  // Generate next member number
  const [countRow] = await db.select({ n: sql<number>`count(*)::int` }).from(people);
  const nextNum = (countRow?.n || 0) + 1;
  const memberNumber = `M${String(nextNum).padStart(3, '0')}`;

  const [updated] = await db.update(people).set({
    memberType: body.memberType || 'new',
    yearOfStudy: body.yearOfStudy || null,
    memberNumber,
  }).where(eq(people.id, result.person.id)).returning();

  return c.json({ person: updated }, 201);
});

peopleRoutes.post('/', async (c) => {
  const body = await c.req.json();
  if (!body.fullName || typeof body.fullName !== 'string') return c.json({ error: 'fullName is required' }, 400);
  const force = body.force === true;
  try {
    const result = await peopleService.addPerson(body.fullName, body.phone || null, force);
    if (result.warning) return c.json({ warning: result.warning, duplicates: result.duplicates }, 409);
    return c.json({ person: result.person }, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

// Soft-delete a member
peopleRoutes.delete('/:id', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  const EXEC_ROLES = ['chair', 'patron', 'secretary'];
  if (!EXEC_ROLES.includes(role)) return c.json({ error: 'Only Chair/Patron/Secretary can remove members' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));

  const { getDb } = await import('../db/client');
  const { people } = await import('../db/schema');
  const { eq } = await import('drizzle-orm');
  const { logAction } = await import('../lib/audit');

  const db = getDb();
  const [updated] = await db.update(people).set({
    deletedAt: new Date(),
    deletedBy: accountId,
    deleteReason: body.reason || 'No reason provided',
    status: 'inactive',
  }).where(eq(people.id, id)).returning();

  if (!updated) return c.json({ error: 'Member not found' }, 404);

  await logAction({
    actorAccountId: accountId,
    action: 'person_deleted',
    targetType: 'person',
    targetId: id,
    metadata: { reason: body.reason },
  });

  return c.json({ message: 'Member removed', person: updated });
});

// Update a member
peopleRoutes.put('/:id', async (c) => {
  const role = c.get('role');
  const EXEC_ROLES = ['chair', 'patron', 'secretary'];
  if (!EXEC_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();

  const { getDb } = await import('../db/client');
  const { people } = await import('../db/schema');
  const { eq } = await import('drizzle-orm');
  const { normalizeName } = await import('../features/people/matcher');

  const db = getDb();
  const updates: any = {};
  if (body.fullName) { updates.fullName = body.fullName; updates.normalizedName = normalizeName(body.fullName); }
  if (body.phone !== undefined) updates.phone = body.phone || null;
  if (body.yearOfStudy) updates.yearOfStudy = body.yearOfStudy;
  if (body.memberType) updates.memberType = body.memberType;
  if (body.status) updates.status = body.status;

  const [updated] = await db.update(people).set(updates).where(eq(people.id, id)).returning();
  if (!updated) return c.json({ error: 'Not found' }, 404);

  return c.json({ person: updated });
});
