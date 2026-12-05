import { Hono } from 'hono';
import { eq, desc, and, sql } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  people, ministrationReports, eventAttendance, events,
  minutesAttendees, minutes, actionItems,
} from '../db/schema';
import { AppEnv } from '../types';

export const personActivityRoutes = new Hono<AppEnv>();

// Get aggregated activity for one person
personActivityRoutes.get('/:id/activity', async (c) => {
  const personId = Number(c.req.param('id'));
  const db = getDb();

  const [person] = await db.select().from(people).where(eq(people.id, personId));
  if (!person) return c.json({ error: 'Person not found' }, 404);

  // Ministrations: reports where this person was among ministers present
  const ministrations = await db.select({
    id: ministrationReports.id,
    date: ministrationReports.createdAt,
    schoolId: ministrationReports.schoolId,
    topic: ministrationReports.topic,
    studentsPresent: ministrationReports.studentsPresent,
    role: ministrationReports.role,
    submittedBy: ministrationReports.submittedBy,
  })
    .from(ministrationReports)
    .where(eq(ministrationReports.submittedById, personId))
    .orderBy(desc(ministrationReports.createdAt))
    .limit(50);

  // Events attended
  const eventsAttended = await db.select({
    id: events.id,
    type: events.type,
    title: events.title,
    date: events.date,
    venue: events.venue,
  })
    .from(eventAttendance)
    .innerJoin(events, eq(eventAttendance.eventId, events.id))
    .where(eq(eventAttendance.personId, personId))
    .orderBy(desc(events.date))
    .limit(50);

  // Minutes attended (exec meetings)
  const minutesAttended = await db.select({
    id: minutes.id,
    reference: minutes.reference,
    meetingType: minutes.meetingType,
    date: minutes.date,
    category: minutesAttendees.category,
  })
    .from(minutesAttendees)
    .innerJoin(minutes, eq(minutesAttendees.minutesId, minutes.id))
    .where(and(
      eq(minutesAttendees.personId, personId),
      eq(minutesAttendees.category, 'present')
    ))
    .orderBy(desc(minutes.date))
    .limit(50);

  // Action items assigned to this person
  const actions = await db.select()
    .from(actionItems)
    .where(eq(actionItems.ownerPersonId, personId))
    .orderBy(desc(actionItems.createdAt))
    .limit(50);

  // Compute stats
  const stats = {
    ministrationsCount: ministrations.length,
    eventsAttendedCount: eventsAttended.length,
    minutesAttendedCount: minutesAttended.length,
    actionsAssignedCount: actions.length,
    actionsCompletedCount: actions.filter((a: any) => a.status === 'done').length,
    lastSeen: [
      ministrations[0]?.date,
      eventsAttended[0]?.date,
      minutesAttended[0]?.date,
    ].filter(Boolean).sort().reverse()[0] || null,
  };

  // Engagement band: simple rule based on recency + volume
  const daysSinceLastSeen = stats.lastSeen
    ? Math.floor((Date.now() - new Date(stats.lastSeen).getTime()) / (1000 * 60 * 60 * 24))
    : 999;

  let engagement = 'inactive';
  if (daysSinceLastSeen <= 14 && (stats.eventsAttendedCount + stats.ministrationsCount + stats.minutesAttendedCount) >= 3) {
    engagement = 'highly_active';
  } else if (daysSinceLastSeen <= 30) {
    engagement = 'steady';
  } else if (daysSinceLastSeen <= 90) {
    engagement = 'drifting';
  }

  return c.json({
    person,
    stats: { ...stats, daysSinceLastSeen, engagement },
    ministrations,
    eventsAttended,
    minutesAttended,
    actions,
  });
});
