import { Context, Next } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { accounts, sessions, targets, goals } from '../db/schema';
import { hashSessionToken } from '../lib/session';
import { EXEC_ROLES } from '../../../shared/src/constants';

export async function requireSession(c: Context, next: Next) {
  const auth = c.req.header('Authorization');
  if (!auth?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const token = auth.slice(7);
  const tokenHash = await hashSessionToken(token);

  const db = getDb();
  const [session] = await db.select({
    accountId: accounts.id,
    role: accounts.role,
  })
  .from(sessions)
  .innerJoin(accounts, eq(sessions.accountId, accounts.id))
  .where(eq(sessions.tokenHash, tokenHash))
  .limit(1);

  if (!session) return c.json({ error: 'Unauthorized' }, 401);

  c.set('accountId', session.accountId);
  c.set('role', session.role as any);

  await next();
}

export async function requireOnboarded(c: Context, next: Next) {
  const role = c.get('role') as string;
  const accountId = c.get('accountId') as number;

  // Only exec members (except Chair) require onboarding
  const rolesRequiringOnboarding = EXEC_ROLES.filter(r => r !== 'chair');

  if (rolesRequiringOnboarding.includes(role as any)) {
    const db = getDb();

    // Check both targets (legacy) and goals (new) — pass if either exists
    const userTargets = await db.select().from(targets).where(eq(targets.accountId, accountId)).limit(1);
    const userGoals = await db.select().from(goals).where(eq(goals.accountId, accountId)).limit(1);

    if (userTargets.length === 0 && userGoals.length === 0) {
      return c.json({ error: 'ONBOARDING_REQUIRED', message: 'You must set your goals first' }, 403);
    }
  }

  await next();
}
