import { Hono } from 'hono';
import { eq, desc, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { minutes, minutesAttendees, minutesAgendaItems, minutesRevisions, actionItems, people } from '../db/schema';
import { AppEnv } from '../types';

export const minutesRoutes = new Hono<AppEnv>();

const SECRETARY_ROLES = ['secretary', 'chair', 'patron'];
const VIEWER_ROLES = ['chair', 'patron', 'vc', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];

// Helper: generate reference number like MIN-2026-014
async function generateReference(): Promise<string> {
  const db = getDb();
  const year = new Date().getFullYear();
  const all = await db.select({ id: minutes.id }).from(minutes);
  const nextNum = all.length + 1;
  return `MIN-${year}-${String(nextNum).padStart(3, '0')}`;
}

// List all minutes
minutesRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!VIEWER_ROLES.includes(role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const db = getDb();
  const list = await db.select().from(minutes).orderBy(desc(minutes.date));
  return c.json({ minutes: list });
});

// Get one minutes with attendees and agenda
minutesRoutes.get('/:id', async (c) => {
  const role = c.get('role');
  if (!VIEWER_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const db = getDb();

  const [m] = await db.select().from(minutes).where(eq(minutes.id, id));
  if (!m) return c.json({ error: 'Not found' }, 404);

  const attendees = await db.select().from(minutesAttendees).where(eq(minutesAttendees.minutesId, id));
  const agenda = await db.select().from(minutesAgendaItems).where(eq(minutesAgendaItems.minutesId, id)).orderBy(minutesAgendaItems.position);
  const actions = await db.select({
    id: actionItems.id,
    description: actionItems.description,
    assignedRole: actionItems.assignedRole,
    agendaItemId: actionItems.agendaItemId,
    dueDate: actionItems.dueDate,
    status: actionItems.status,
    reviewStatus: actionItems.reviewStatus,
  }).from(actionItems).where(eq(actionItems.minutesId, id));
  const revisions = await db.select().from(minutesRevisions).where(eq(minutesRevisions.minutesId, id)).orderBy(desc(minutesRevisions.createdAt));

  return c.json({ minutes: m, attendees, agenda, actions, revisions });
});

// Create minutes
minutesRoutes.post('/', async (c) => {
  const role = c.get('role');
  if (!SECRETARY_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const accountId = c.get('accountId');
  const body = await c.req.json();

  if (!body.meetingType || !body.date) {
    return c.json({ error: 'meetingType and date are required' }, 400);
  }

  const db = getDb();
  const reference = await generateReference();

  const [m] = await db.insert(minutes).values({
    reference,
    meetingType: body.meetingType,
    date: new Date(body.date),
    venue: body.venue || null,
    startTime: body.startTime || null,
    endTime: body.endTime || null,
    presidingRole: body.presidingRole || null,
    presidingName: body.presidingName || null,
    recordingRole: body.recordingRole || null,
    recordingName: body.recordingName || null,
    openingPrayer: body.openingPrayer || null,
    callToOrder: body.callToOrder || null,
    previousMinutesAdopted: body.previousMinutesAdopted || null,
    mattersArising: body.mattersArising || null,
    aob: body.aob || null,
    nextMeetingDate: body.nextMeetingDate ? new Date(body.nextMeetingDate) : null,
    closingPrayer: body.closingPrayer || null,
    status: body.status || 'draft',
    createdBy: accountId,
  }).returning();

  return c.json({ minutes: m }, 201);
});

// Update minutes
minutesRoutes.put('/:id', async (c) => {
  const role = c.get('role');
  if (!SECRETARY_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const accountId = c.get('accountId');
  const body = await c.req.json();
  const db = getDb();

  const [existing] = await db.select().from(minutes).where(eq(minutes.id, id));
  if (!existing) return c.json({ error: 'Not found' }, 404);

  // If already approved, require chair + reason
  if (existing.status === 'approved' && role !== 'chair' && role !== 'patron') {
    return c.json({ error: 'Approved minutes cannot be edited. Only Chair.' }, 403);
  }

  if (existing.status === 'approved' && (!body.editReason || body.editReason.length < 5)) {
    return c.json({ error: 'Edit reason required for approved minutes' }, 400);
  }

  // Log revision if it's a chair override
  if (existing.status === 'approved') {
    await db.insert(minutesRevisions).values({
      minutesId: id,
      editedBy: accountId,
      editReason: body.editReason,
      previousData: JSON.stringify(existing),
    });
  }

  const [updated] = await db.update(minutes).set({
    meetingType: body.meetingType ?? existing.meetingType,
    date: body.date ? new Date(body.date) : existing.date,
    venue: body.venue ?? existing.venue,
    startTime: body.startTime ?? existing.startTime,
    endTime: body.endTime ?? existing.endTime,
    presidingRole: body.presidingRole ?? existing.presidingRole,
    presidingName: body.presidingName ?? existing.presidingName,
    recordingRole: body.recordingRole ?? existing.recordingRole,
    recordingName: body.recordingName ?? existing.recordingName,
    openingPrayer: body.openingPrayer ?? existing.openingPrayer,
    callToOrder: body.callToOrder ?? existing.callToOrder,
    previousMinutesAdopted: body.previousMinutesAdopted ?? existing.previousMinutesAdopted,
    mattersArising: body.mattersArising ?? existing.mattersArising,
    aob: body.aob ?? existing.aob,
    nextMeetingDate: body.nextMeetingDate ? new Date(body.nextMeetingDate) : existing.nextMeetingDate,
    closingPrayer: body.closingPrayer ?? existing.closingPrayer,
    status: body.status ?? existing.status,
  }).where(eq(minutes.id, id)).returning();

  return c.json({ minutes: updated });
});

// Approve minutes (Chair/Patron only)
minutesRoutes.post('/:id/approve', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const accountId = c.get('accountId');
  const db = getDb();

  const [updated] = await db.update(minutes).set({
    status: 'approved',
    approvedBy: accountId,
    approvedAt: new Date(),
  }).where(eq(minutes.id, id)).returning();

  return c.json({ minutes: updated });
});

// Add attendees (bulk)
minutesRoutes.post('/:id/attendees', async (c) => {
  const role = c.get('role');
  if (!SECRETARY_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const db = getDb();

  await db.delete(minutesAttendees).where(eq(minutesAttendees.minutesId, id));

  if (body.attendees && body.attendees.length > 0) {
    const rows = body.attendees.map((a: any) => ({
      minutesId: id,
      personId: a.personId || null,
      name: a.name,
      role: a.role || null,
      category: a.category || 'present',
      reason: a.reason || null,
    }));
    await db.insert(minutesAttendees).values(rows);
  }

  return c.json({ message: 'Attendees updated' });
});

// Add agenda items (bulk)
minutesRoutes.post('/:id/agenda', async (c) => {
  const role = c.get('role');
  if (!SECRETARY_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const db = getDb();

  await db.delete(minutesAgendaItems).where(eq(minutesAgendaItems.minutesId, id));

  let createdIds: number[] = [];
  if (body.items && body.items.length > 0) {
    const rows = body.items.map((a: any, i: number) => ({
      minutesId: id,
      position: i + 1,
      heading: a.heading,
      presenter: a.presenter || null,
      discussion: a.discussion || null,
      resolution: a.resolution || null,
      outcome: a.outcome || 'noted',
    }));
    const inserted = await db.insert(minutesAgendaItems).values(rows).returning({ id: minutesAgendaItems.id });
    createdIds = inserted.map((r: any) => r.id);
  }

  return c.json({ message: 'Agenda updated', ids: createdIds });
});

// Add action items (bulk)
minutesRoutes.post('/:id/actions', async (c) => {
  const role = c.get('role');
  if (!SECRETARY_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  const db = getDb();

  await db.delete(actionItems).where(eq(actionItems.minutesId, id));

  if (body.actions && body.actions.length > 0) {
    const rows = body.actions.map((a: any) => ({
      minutesId: id,
      agendaItemId: a.agendaItemId || null,
      description: a.description,
      ownerRole: a.ownerRole || null,
      ownerPersonId: a.ownerPersonId || null,
      assignedRole: a.assignedRole || a.ownerRole || null,
      dueDate: a.dueDate ? new Date(a.dueDate) : null,
      status: 'pending',
      reviewStatus: 'pending',
    }));
    await db.insert(actionItems).values(rows);
  }

  return c.json({ message: 'Actions updated' });
});
