import { type AuditEntityType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";

export async function writeAuditLog(input: {
  actorId?: string | null;
  entityType: AuditEntityType;
  entityId: string;
  action: string;
  metadata?: string;
  requestId?: string;
}) {
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? undefined,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      metadata: input.metadata,
      requestId: input.requestId,
    },
  });
}
