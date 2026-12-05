import { Hono } from 'hono';
import { eq, desc, gte } from 'drizzle-orm';
import { getDb } from '../db/client';
import { people } from '../db/schema';
import { AppEnv } from '../types';

export const newMembersRoutes = new Hono<AppEnv>();

// Get recent new members (last 30 days)
newMembersRoutes.get('/', async (c) => {
  const role = c.get('role');
  if (!['chair', 'patron', 'mum', 'dad', 'secretary'].includes(role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const db = getDb();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const recent = await db.select({
    id: people.id,
    fullName: people.fullName,
    phone: people.phone,
    yearOfStudy: people.yearOfStudy,
    memberType: people.memberType,
    joinedAt: people.joinedAt,
  })
    .from(people)
    .where(gte(people.joinedAt, thirtyDaysAgo))
    .orderBy(desc(people.joinedAt))
    .limit(10);

  return c.json({ newMembers: recent });
});
