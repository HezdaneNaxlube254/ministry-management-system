import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { accounts, passwordResetRequests } from '../db/schema';
import { NodeHasher } from '../lib/password';
import { logAction } from '../lib/audit';
import { requireSession } from '../middleware/auth';
import { AppEnv } from '../types';

export const passwordMgmtRoutes = new Hono<AppEnv>();
const hasher = new NodeHasher();

// ============ PUBLIC (no auth) ============

passwordMgmtRoutes.post('/request-reset', async (c) => {
  const body = await c.req.json();
  if (!body.username) return c.json({ error: 'username required' }, 400);

  const db = getDb();
  const [account] = await db.select().from(accounts).where(eq(accounts.username, body.username));
  if (!account) {
    return c.json({ message: 'If that account exists, your request has been submitted.' });
  }

  const [existing] = await db.select().from(passwordResetRequests)
    .where(and(eq(passwordResetRequests.accountId, account.id), eq(passwordResetRequests.status, 'pending')));

  if (existing) {
    return c.json({ message: 'A reset request is already pending. Please wait for the Chair.' });
  }

  await db.insert(passwordResetRequests).values({
    accountId: account.id,
    status: 'pending',
  });

  await logAction({
    actorAccountId: null,
    action: 'password_reset_requested',
    targetType: 'account',
    targetId: account.id,
    metadata: { username: account.username },
  });

  return c.json({ message: 'Reset request submitted. The Chair will approve it.' });
});

// ============ PROTECTED (require auth) ============

passwordMgmtRoutes.use('/my-request-status', requireSession);
passwordMgmtRoutes.use('/change-password', requireSession);
passwordMgmtRoutes.use('/pending', requireSession);
passwordMgmtRoutes.use('/:id/approve', requireSession);
passwordMgmtRoutes.use('/:id/reject', requireSession);

passwordMgmtRoutes.get('/my-request-status', async (c) => {
  const accountId = c.get('accountId');
  const db = getDb();
  const [latest] = await db.select().from(passwordResetRequests)
    .where(eq(passwordResetRequests.accountId, accountId))
    .orderBy(desc(passwordResetRequests.requestedAt))
    .limit(1);

  return c.json({ request: latest || null });
});

passwordMgmtRoutes.post('/change-password', async (c) => {
  const accountId = c.get('accountId');
  const body = await c.req.json();
  if (!body.newPassword || body.newPassword.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters' }, 400);
  }

  const db = getDb();
  const [account] = await db.select().from(accounts).where(eq(accounts.id, accountId));
  if (!account) return c.json({ error: 'Account not found' }, 404);

  const [resetReq] = await db.select().from(passwordResetRequests)
    .where(and(
      eq(passwordResetRequests.accountId, accountId),
      eq(passwordResetRequests.status, 'approved')
    ))
    .limit(1);

  // Require old password UNLESS a reset was approved
  if (!resetReq) {
    if (!body.oldPassword) return c.json({ error: 'oldPassword required' }, 400);
    const valid = await hasher.verify(body.oldPassword, account.passwordHash);
    if (!valid) return c.json({ error: 'Current password is incorrect' }, 401);
  }

  const newHash = await hasher.hash(body.newPassword);
  await db.update(accounts).set({
    passwordHash: newHash,
    mustChangePassword: false,
  }).where(eq(accounts.id, accountId));

  if (resetReq) {
    await db.update(passwordResetRequests).set({
      status: 'completed',
      completedAt: new Date(),
    }).where(eq(passwordResetRequests.id, resetReq.id));
  }

  await logAction({
    actorAccountId: accountId,
    action: resetReq ? 'password_changed_via_reset' : 'password_changed',
    targetType: 'account',
    targetId: accountId,
  });

  return c.json({ message: 'Password updated successfully' });
});

passwordMgmtRoutes.get('/pending', async (c) => {
  const role = c.get('role');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const db = getDb();
  const pending = await db.select({
    id: passwordResetRequests.id,
    accountId: passwordResetRequests.accountId,
    status: passwordResetRequests.status,
    requestedAt: passwordResetRequests.requestedAt,
    username: accounts.username,
    role: accounts.role,
  })
    .from(passwordResetRequests)
    .innerJoin(accounts, eq(passwordResetRequests.accountId, accounts.id))
    .where(eq(passwordResetRequests.status, 'pending'))
    .orderBy(desc(passwordResetRequests.requestedAt));

  return c.json({ requests: pending });
});

passwordMgmtRoutes.post('/:id/approve', async (c) => {
  const role = c.get('role');
  const approverId = c.get('accountId');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const db = getDb();
  const [req] = await db.select().from(passwordResetRequests).where(eq(passwordResetRequests.id, id));
  if (!req) return c.json({ error: 'Not found' }, 404);

  const newHash = await hasher.hash('ministry2026');
  await db.update(accounts).set({
    passwordHash: newHash,
    mustChangePassword: true,
  }).where(eq(accounts.id, req.accountId));

  await db.update(passwordResetRequests).set({
    status: 'approved',
    approvedBy: approverId,
    approvedAt: new Date(),
  }).where(eq(passwordResetRequests.id, id));

  await logAction({
    actorAccountId: approverId,
    action: 'password_reset_approved',
    targetType: 'account',
    targetId: req.accountId,
  });

  return c.json({ message: 'Password reset to ministry2026. User will be forced to change it on next login.' });
});

passwordMgmtRoutes.post('/:id/reject', async (c) => {
  const role = c.get('role');
  const approverId = c.get('accountId');
  if (role !== 'chair' && role !== 'patron') return c.json({ error: 'Forbidden' }, 403);

  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.update(passwordResetRequests).set({
    status: 'rejected',
    approvedBy: approverId,
    approvedAt: new Date(),
  }).where(eq(passwordResetRequests.id, id));

  await logAction({
    actorAccountId: approverId,
    action: 'password_reset_rejected',
    targetType: 'password_reset_request',
    targetId: id,
  });

  return c.json({ message: 'Request rejected' });
});
