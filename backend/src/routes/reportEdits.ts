import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { ministrationReports, ministrationReportRevisions } from '../db/schema';
import { Policy } from '../middleware/policy';
import { RealClock } from '../lib/clock';
import { AppEnv } from '../types';

export const reportEditRoutes = new Hono<AppEnv>();
const policy = new Policy(new RealClock());

// Get one report with revision history
reportEditRoutes.get('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const db = getDb();
  const [report] = await db.select().from(ministrationReports).where(eq(ministrationReports.id, id));
  if (!report) return c.json({ error: 'Not found' }, 404);

  const revisions = await db.select().from(ministrationReportRevisions)
    .where(eq(ministrationReportRevisions.reportId, id))
    .orderBy(desc(ministrationReportRevisions.createdAt));

  return c.json({ report, revisions });
});

// Edit a report (24h + role enforcement + audit)
reportEditRoutes.put('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const role = c.get('role');
  const accountId = c.get('accountId');
  const body = await c.req.json();

  const db = getDb();
  const [existing] = await db.select().from(ministrationReports).where(eq(ministrationReports.id, id));
  if (!existing) return c.json({ error: 'Not found' }, 404);

  const isLocked = policy.isLocked({ department: 'secretary', createdAt: existing.createdAt });

  // Role rules
  const isChairOrPatron = role === 'chair' || role === 'patron';
  const isSecretary = role === 'secretary';
  const isFacilitator = role === 'facilitator';

  if (isFacilitator) {
    // Facilitators cannot edit via this route — they use their own flow
    return c.json({ error: 'Facilitators cannot use this endpoint' }, 403);
  }

  if (!isChairOrPatron && !isSecretary) {
    return c.json({ error: 'Only Secretary, Chair, or Patron can edit reports' }, 403);
  }

  if (isSecretary && isLocked) {
    return c.json({ error: 'Report is locked (24h passed). Only Chair can override.' }, 403);
  }

  if (isChairOrPatron && isLocked) {
    // Require edit reason for Chair override of locked record
    if (!body.editReason || body.editReason.trim().length < 5) {
      return c.json({ error: 'Edit reason required (min 5 chars) when Chair overrides a locked report' }, 400);
    }
  }

  // Save revision
  await db.insert(ministrationReportRevisions).values({
    reportId: id,
    editedBy: accountId,
    editReason: body.editReason || null,
    previousData: JSON.stringify(existing),
  });

  // Update report
  const [updated] = await db.update(ministrationReports).set({
    studentsPresent: body.studentsPresent ?? existing.studentsPresent,
    ministersPresent: body.ministersPresent ?? existing.ministersPresent,
    topic: body.topic ?? existing.topic,
    challenges: body.challenges ?? existing.challenges,
    recommendations: body.recommendations ?? existing.recommendations,
    lastEditedBy: accountId,
    lastEditedAt: new Date(),
  }).where(eq(ministrationReports.id, id)).returning();

  return c.json({ report: updated, revisionLogged: true });
});
