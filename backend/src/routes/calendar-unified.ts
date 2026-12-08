import { Hono } from 'hono';
import { eq, gte, lte, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { calendarAllocations, events, osChallenges, ministrationReports, schools } from '../db/schema';
import { AppEnv } from '../types';

export const calendarUnifiedRoutes = new Hono<AppEnv>();

calendarUnifiedRoutes.get('/', async (c) => {
  const startQuery = c.req.query('start');
  const endQuery = c.req.query('end');

  const start = startQuery ? new Date(startQuery) : new Date();
  const end = endQuery ? new Date(endQuery) : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  const db = getDb();

  const mondays = await db.select({
    id: calendarAllocations.id,
    date: calendarAllocations.date,
    title: calendarAllocations.topic,
    subtitle: calendarAllocations.speaker,
  }).from(calendarAllocations)
    .where(and(gte(calendarAllocations.date, start), lte(calendarAllocations.date, end)));

  const eventItems = await db.select({
    id: events.id,
    date: events.date,
    title: events.title,
    subtitle: events.venue,
    type: events.type,
  }).from(events)
    .where(and(gte(events.date, start), lte(events.date, end)));

  const challenges = await db.select({
    id: osChallenges.id,
    date: osChallenges.date,
    title: osChallenges.description,
    subtitle: osChallenges.topicTackled,
    schoolName: schools.name,
  }).from(osChallenges)
    .leftJoin(schools, eq(osChallenges.schoolId, schools.id))
    .where(and(gte(osChallenges.date, start), lte(osChallenges.date, end)));

  const ministrations = await db.select({
    id: ministrationReports.id,
    date: ministrationReports.createdAt,
    title: ministrationReports.topic,
    subtitle: ministrationReports.submittedBy,
    schoolName: schools.name,
  }).from(ministrationReports)
    .innerJoin(schools, eq(ministrationReports.schoolId, schools.id))
    .where(and(gte(ministrationReports.createdAt, start), lte(ministrationReports.createdAt, end)));

  const allItems = [
    ...mondays.map((m: any) => ({ ...m, kind: 'Monday Session', color: 'purple' })),
    ...eventItems.map((e: any) => ({
      ...e,
      kind: e.type.charAt(0).toUpperCase() + e.type.slice(1),
      color: e.type === 'prayer' ? 'indigo' : e.type === 'bonding' ? 'pink' : 'emerald',
    })),
    ...challenges.map((ch: any) => ({ ...ch, kind: 'Weekend Challenge', color: 'orange' })),
    ...ministrations.map((m: any) => ({ ...m, kind: 'Ministration', color: 'blue' })),
  ].sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return c.json({ items: allItems });
});
