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

  // Save additional fields
  if (!result.person) {
    return c.json({ error: 'Person creation failed' }, 500);
  }

  const { getDb } = await import('../db/client');
  const { people } = await import('../db/schema');
  const { eq } = await import('drizzle-orm');
  const db = getDb();
  const [updated] = await db.update(people).set({
    memberType: body.memberType || 'new',
    yearOfStudy: body.yearOfStudy || null,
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
