import { Hono } from 'hono';
import { desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { auditLog } from '../db/schema';
import { AppEnv } from '../types';

export const auditRoute = new Hono<AppEnv>();

auditRoute.get('/', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') {
    return c.json({ error: 'Forbidden — Chair only' }, 403);
  }

  const db = getDb();
  const entries = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(500);
  return c.json({ entries });
});
