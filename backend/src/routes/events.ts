import { Hono } from 'hono';
import { eq, desc, inArray, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { events, eventAttendance, people } from '../db/schema';
import { AppEnv } from '../types';

export const eventRoutes = new Hono<AppEnv>();

// Who can create events — role-based
const EVENT_CREATOR_ROLES = ['chair', 'patron', 'prayer-sec', 'dad', 'mum', 'secretary'];

eventRoutes.get('/', async (c) => {
  const db = getDb();
  const type = c.req.query('type');
  const query = db.select().from(events).orderBy(desc(events.date));
  const result = type ? await query.where(eq(events.type, type)) : await query;
  return c.json({ events: result });
});

eventRoutes.get('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, id));
  if (!event) return c.json({ error: 'Not found' }, 404);

  const attendance = await db
    .select({
      id: eventAttendance.id,
      personId: eventAttendance.personId,
      fullName: people.fullName,
      phone: people.phone,
    })
    .from(eventAttendance)
    .innerJoin(people, eq(eventAttendance.personId, people.id))
    .where(eq(eventAttendance.eventId, id));

  return c.json({ event, attendance });
});

eventRoutes.post('/', async (c) => {
  const role = c.get('role');
  if (!EVENT_CREATOR_ROLES.includes(role)) {
    return c.json({ error: 'Forbidden — cannot create events' }, 403);
  }

  const accountId = c.get('accountId');
  const body = await c.req.json();

  if (!body.type || !body.title || !body.date) {
    return c.json({ error: 'type, title, and date are required' }, 400);
  }

  const db = getDb();
  const [event] = await db.insert(events).values({
    type: body.type,
    title: body.title,
    date: new Date(body.date),
    venue: body.venue || null,
    notes: body.notes || null,
    createdBy: accountId,
  }).returning();

  // Bulk add attendance if provided
  if (body.attendeeIds && body.attendeeIds.length > 0) {
    const attendanceRows = body.attendeeIds.map((personId: number) => ({
      eventId: event.id,
      personId,
    }));
    await db.insert(eventAttendance).values(attendanceRows);
  }

  return c.json({ event }, 201);
});

eventRoutes.put('/:id/attendance', async (c) => {
  const role = c.get('role');
  if (!EVENT_CREATOR_ROLES.includes(role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const attendeeIds: number[] = body.attendeeIds || [];

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, id));
  if (!event) return c.json({ error: 'Event not found' }, 404);

  // Replace all attendance for this event (simple, idempotent)
  await db.delete(eventAttendance).where(eq(eventAttendance.eventId, id));
  if (attendeeIds.length > 0) {
    const rows = attendeeIds.map(personId => ({ eventId: id, personId }));
    await db.insert(eventAttendance).values(rows);
  }

  return c.json({ message: 'Attendance updated', count: attendeeIds.length });
});

eventRoutes.delete('/:id', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') {
    return c.json({ error: 'Only Chair/Patron can delete events' }, 403);
  }
  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.delete(events).where(eq(events.id, id));
  return c.json({ message: 'Event deleted' });
});
