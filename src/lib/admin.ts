import { FlagStatus } from "@/generated/prisma/enums";
import { type CurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isStaff } from "@/lib/permissions";
import { createCategorySchema, createTagSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { writeAuditLog } from "@/lib/audit";
import { AuditEntityType } from "@/generated/prisma/enums";

export async function getAdminDashboard(user: CurrentUser) {
  if (!isStaff(user)) {
    throw new Error("You do not have access to the admin dashboard.");
  }

  const [
    userCount,
    topicCount,
    postCount,
    flagCount,
    settings,
    recentUsers,
    auditLogs,
    categories,
    tags,
    moderationActions,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.topic.count(),
    prisma.post.count(),
    prisma.flag.count({ where: { status: FlagStatus.OPEN } }),
    prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
    prisma.user.findMany({
      include: {
        trustLevel: true,
        roles: {
          include: { role: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.auditLog.findMany({
      include: { actor: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
    prisma.moderationAction.findMany({
      include: {
        moderator: true,
        targetUser: true,
        targetTopic: true,
        targetPost: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return {
    counts: { userCount, topicCount, postCount, flagCount },
    settings,
    recentUsers,
    auditLogs,
    categories,
    tags,
    moderationActions,
  };
}

export async function createCategory(user: CurrentUser, rawInput: Record<string, unknown>) {
  if (!isStaff(user)) {
    throw new Error("You do not have permission to create categories.");
  }

  const input = createCategorySchema.parse(rawInput);
  const category = await prisma.category.create({
    data: {
      ...input,
      slug: slugify(input.slug),
      createdById: user.id,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.CATEGORY,
    entityId: category.id,
    action: "category.created",
    metadata: JSON.stringify(input),
  });

  return category;
}

export async function createTag(user: CurrentUser, rawInput: Record<string, unknown>) {
  if (!isStaff(user) && user.trustLevelLevel < 2) {
    throw new Error("You do not have permission to create tags yet.");
  }

  const input = createTagSchema.parse(rawInput);
  const tag = await prisma.tag.create({
    data: {
      ...input,
      slug: slugify(input.slug),
      createdById: user.id,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.TAG,
    entityId: tag.id,
    action: "tag.created",
    metadata: JSON.stringify(input),
  });

  return tag;
}
