import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { accounts, schools, targets, goals, actionItems, sessions, auditLog } from '../db/schema';
import { NodeHasher } from '../lib/password';
import { AppEnv } from '../types';
import { ALL_ROLES } from '../../../shared/src/constants';

export const adminRoutes = new Hono<AppEnv>();
const hasher = new NodeHasher();

function requireChairOrPatron(role: string | undefined) {
  return role === 'chair' || role === 'patron';
}

// ---------- ACCOUNTS ----------
adminRoutes.get('/accounts', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const db = getDb();
  const all = await db.select({
    id: accounts.id,
    username: accounts.username,
    role: accounts.role,
    displayName: accounts.displayName,
    isActive: accounts.isActive,
    lastLoginAt: accounts.lastLoginAt,
  }).from(accounts);
  return c.json({ accounts: all });
});

adminRoutes.post('/accounts', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  if (!body.username || !body.role) return c.json({ error: 'username and role required' }, 400);
  if (!ALL_ROLES.includes(body.role)) return c.json({ error: 'Invalid role' }, 400);

  const hash = await hasher.hash(body.password || 'ministry2026');
  const db = getDb();
  try {
    const [acc] = await db.insert(accounts).values({
      username: body.username,
      passwordHash: hash,
      role: body.role,
      displayName: body.displayName || body.username,
      mustChangePassword: true,
    }).returning();
    return c.json({ account: { id: acc.id, username: acc.username, role: acc.role } }, 201);
  } catch (e: any) {
    if (e.message.includes('unique')) return c.json({ error: 'Username already exists' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

adminRoutes.put('/accounts/:id/reset-password', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const hash = await hasher.hash('ministry2026');
  const db = getDb();
  await db.update(accounts).set({ passwordHash: hash, mustChangePassword: true }).where(eq(accounts.id, id));
  return c.json({ message: 'Password reset to ministry2026' });
});


adminRoutes.delete('/accounts/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const db = getDb();

  const [acc] = await db.select().from(accounts).where(eq(accounts.id, id));
  if (!acc) return c.json({ error: 'Account not found' }, 404);
  if (acc.role === 'chair') return c.json({ error: 'Cannot delete the chair account' }, 400);

  // Clean up dependencies
  await db.delete(sessions).where(eq(sessions.accountId, id));
  await db.delete(goals).where(eq(goals.accountId, id));
  await db.delete(targets).where(eq(targets.accountId, id));
  await db.delete(actionItems).where(eq(actionItems.assignedRole, acc.role));
  
  await db.delete(accounts).where(eq(accounts.id, id));
  return c.json({ success: true });
});

adminRoutes.put('/accounts/:id/toggle', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  const [acc] = await db.select().from(accounts).where(eq(accounts.id, id));
  if (!acc) return c.json({ error: 'Not found' }, 404);
  await db.update(accounts).set({ isActive: !acc.isActive }).where(eq(accounts.id, id));
  return c.json({ message: acc.isActive ? 'Deactivated' : 'Activated' });
});

// ---------- SCHOOLS ----------
adminRoutes.get('/schools', async (c) => {
  const db = getDb();
  const all = await db.select().from(schools);
  return c.json({ schools: all });
});

adminRoutes.post('/schools', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  if (!body.name || !body.code) return c.json({ error: 'name and code required' }, 400);
  const db = getDb();

  // Step 1: Create school
  let school;
  try {
    [school] = await db.insert(schools).values({
      name: body.name,
      code: body.code,
      isActive: true,
    }).returning();
    console.log('School created:', school.id, school.name, school.code);
  } catch (e: any) {
    return c.json({ error: 'School creation failed: ' + e.message }, 409);
  }

  // Step 2: Create facilitator account
  try {
    const hash = await hasher.hash('ministry2026');
    console.log('Hash generated, length:', hash.length);

    const [account] = await db.insert(accounts).values({
      username: body.code,
      passwordHash: hash,
      role: 'facilitator',
      displayName: body.name + ' Facilitator',
      mustChangePassword: true,
    }).returning();
    console.log('Facilitator account created:', account.id, account.username);
  } catch (e: any) {
    // Roll back the school since account creation failed
    console.error('Facilitator creation failed:', e.message);
    try {
      await db.delete(schools).where(eq(schools.id, school.id));
    } catch {}
    return c.json({ error: 'Facilitator account creation failed: ' + e.message }, 500);
  }

  return c.json({ school, facilitatorCreated: true }, 201);
});

adminRoutes.put('/schools/:id/toggle', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  const [s] = await db.select().from(schools).where(eq(schools.id, id));
  if (!s) return c.json({ error: 'Not found' }, 404);
  await db.update(schools).set({ isActive: !s.isActive }).where(eq(schools.id, id));
  return c.json({ message: s.isActive ? 'Deactivated' : 'Activated' });
});

// ---------- TARGET APPROVALS ----------
adminRoutes.get('/targets/pending', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const db = getDb();
  const pending = await db.select({
    id: targets.id,
    accountId: targets.accountId,
    metricName: targets.metricName,
    targetValue: targets.targetValue,
    status: targets.status,
    createdAt: targets.createdAt,
  }).from(targets).where(eq(targets.status, 'pending'));
  return c.json({ targets: pending });
});

adminRoutes.put('/targets/:id/approve', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.update(targets).set({ status: 'approved' }).where(eq(targets.id, id));
  return c.json({ message: 'Approved' });
});

adminRoutes.put('/targets/:id/reject', async (c) => {
  if (!requireChairOrPatron(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.update(targets).set({ status: 'rejected' }).where(eq(targets.id, id));
  return c.json({ message: 'Rejected' });
});
