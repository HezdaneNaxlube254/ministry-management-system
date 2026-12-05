import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { calendarAllocations } from '../db/schema';
import { logAction } from '../lib/audit';
import { AppEnv } from '../types';

export const calendarRoutes = new Hono<AppEnv>();

const CALENDAR_ROLES = ['chair', 'patron', 'mum', 'dad'];

// List all calendar entries
calendarRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!CALENDAR_ROLES.includes(role) && role !== 'secretary') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const db = getDb();
  const list = await db.select().from(calendarAllocations).orderBy(desc(calendarAllocations.date));
  return c.json({ entries: list });
});

// Create calendar entry
calendarRoutes.post('/', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (!CALENDAR_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  if (!body.date || !body.topic || !body.speaker) {
    return c.json({ error: 'date, topic, speaker required' }, 400);
  }

  const db = getDb();
  const [entry] = await db.insert(calendarAllocations).values({
    date: new Date(body.date),
    topic: body.topic,
    speaker: body.speaker,
    standbySpeaker: body.standbySpeaker || null,
    notes: body.notes || null,
    createdBy: accountId,
  }).returning();

  await logAction({
    actorAccountId: accountId,
    action: 'calendar_entry_created',
    targetType: 'calendar',
    targetId: entry.id,
  });

  return c.json({ entry }, 201);
});

// Update
calendarRoutes.put('/:id', async (c) => {
  const role = c.get('role');
  if (!CALENDAR_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const db = getDb();

  const [updated] = await db.update(calendarAllocations).set({
    date: body.date ? new Date(body.date) : undefined,
    topic: body.topic,
    speaker: body.speaker,
    standbySpeaker: body.standbySpeaker || null,
    notes: body.notes || null,
  }).where(eq(calendarAllocations.id, id)).returning();

  if (!updated) return c.json({ error: 'Not found' }, 404);
  return c.json({ entry: updated });
});

// Delete
calendarRoutes.delete('/:id', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.delete(calendarAllocations).where(eq(calendarAllocations.id, id));
  return c.json({ message: 'Deleted' });
});
