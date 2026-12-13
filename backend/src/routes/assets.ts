import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import { getDb } from '../db/client';
import { assets } from '../db/schema';
import { AppEnv } from '../types';

export const assetsRoutes = new Hono<AppEnv>();

// Only allow VC (mum), Chair, and Patron
const ASSET_ROLES = ['mum', 'vc', 'chair'];

assetsRoutes.get('/', async (c) => {
  if (!ASSET_ROLES.includes(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const db = getDb();
  const list = await db.select().from(assets).orderBy(desc(assets.createdAt));
  return c.json({ assets: list });
});

assetsRoutes.post('/', async (c) => {
  if (!ASSET_ROLES.includes(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  if (!body.name) return c.json({ error: 'Name is required' }, 400);

  const db = getDb();
  const [asset] = await db.insert(assets).values({
    name: body.name,
    quantity: body.quantity || 1,
    condition: body.condition || 'good',
    location: body.location || null,
    notes: body.notes || null,
    lastUpdatedBy: c.get('accountId'),
  }).returning();
  
  return c.json({ asset }, 201);
});

assetsRoutes.put('/:id', async (c) => {
  if (!ASSET_ROLES.includes(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const body = await c.req.json();
  
  const db = getDb();
  const [updated] = await db.update(assets).set({
    name: body.name,
    quantity: body.quantity,
    condition: body.condition,
    location: body.location || null,
    notes: body.notes || null,
    lastUpdatedBy: c.get('accountId'),
  }).where(eq(assets.id, id)).returning();

  if (!updated) return c.json({ error: 'Asset not found' }, 404);
  return c.json({ asset: updated });
});

assetsRoutes.delete('/:id', async (c) => {
  if (!ASSET_ROLES.includes(c.get('role'))) return c.json({ error: 'Forbidden' }, 403);
  const id = Number(c.req.param('id'));
  const db = getDb();
  await db.delete(assets).where(eq(assets.id, id));
  return c.json({ success: true });
});
