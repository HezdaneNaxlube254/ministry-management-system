import { getDb } from '../db/client';
import { auditLog } from '../db/schema';

interface AuditParams {
  actorAccountId: number | null;
  action: string;
  targetType?: string;
  targetId?: number;
  metadata?: Record<string, any>;
}

export async function logAction(params: AuditParams): Promise<void> {
  try {
    const db = getDb();
    await db.insert(auditLog).values({
      actorAccountId: params.actorAccountId,
      action: params.action,
      targetType: params.targetType || null,
      targetId: params.targetId || null,
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    });
  } catch (e) {
    // Audit log failures should NEVER break the main action
    console.error('Audit log failed:', e);
  }
}
