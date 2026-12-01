import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { deptReports } from '../db/schema';
import { AppEnv } from '../types';

export const deptReportRoutes = new Hono<AppEnv>();

const EXEC_ROLES = ['chair', 'patron', 'vc', 'mum', 'dad', 'os', 'secretary', 'treasurer', 'prayer-sec'];

deptReportRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!EXEC_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);
  const db = getDb();
  const list = await db.select().from(deptReports).orderBy(desc(deptReports.createdAt));
  return c.json({ reports: list });
});

deptReportRoutes.post('/', async (c) => {
  const role = c.get('role');
  const accountId = c.get('accountId');
  if (!EXEC_ROLES.includes(role)) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  if (!body.title) return c.json({ error: 'title required' }, 400);

  const db = getDb();
  const [report] = await db.insert(deptReports).values({
    role,
    title: body.title,
    period: body.period || null,
    highlights: body.highlights || null,
    challenges: body.challenges || null,
    recommendations: body.recommendations || null,
    status: 'submitted',
    createdBy: accountId,
  }).returning();

  return c.json({ report }, 201);
});
