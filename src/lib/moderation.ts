import {
  AuditEntityType,
  FlagStatus,
  ModerationActionType,
  NotificationType,
  RoleKey,
  TopicState,
} from "@/generated/prisma/enums";
import { type Prisma } from "@/generated/prisma/client";
import { type CurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hasRole, isStaff } from "@/lib/permissions";
import { moderationActionSchema } from "@/lib/validators";

async function createNotification(input: {
  userId: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  dedupeKey?: string;
}) {
  return prisma.notification.create({
    data: input,
  });
}

export async function getModerationQueue(user: CurrentUser) {
  if (!isStaff(user)) {
    throw new Error("You do not have access to the moderation queue.");
  }

  return prisma.flag.findMany({
    where: {
      status: {
        in: [FlagStatus.OPEN, FlagStatus.REVIEWING],
      },
    },
    include: {
      reporter: true,
      post: {
        include: {
          author: true,
          topic: {
            include: {
              category: true,
            },
          },
        },
      },
      topic: {
        include: {
          author: true,
          category: true,
        },
      },
      message: {
        include: {
          sender: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function performModerationAction(
  user: CurrentUser,
  rawInput: Record<string, unknown>,
) {
  const input = moderationActionSchema.parse(rawInput);
  if (!hasRole(user, [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR])) {
    throw new Error("You do not have permission to perform moderation actions.");
  }

  let targetUserId: string | undefined;
  let targetPostId: string | undefined;
  let targetTopicId: string | undefined;
  let targetCategoryId: string | undefined = input.categoryId;

  if (input.actionType === ModerationActionType.HIDE_POST) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: input.targetId } });
    targetPostId = post.id;
    await prisma.post.update({
      where: { id: post.id },
      data: {
        hiddenAt: new Date(),
        hiddenById: user.id,
        hiddenReason: input.reason,
      },
    });
  }

  if (input.actionType === ModerationActionType.DELETE_POST) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: input.targetId } });
    targetPostId = post.id;
    await prisma.post.update({
      where: { id: post.id },
      data: {
        deletedAt: new Date(),
        deletedById: user.id,
      },
    });
  }

  if (input.actionType === ModerationActionType.RECOVER_POST) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: input.targetId } });
    targetPostId = post.id;
    await prisma.post.update({
      where: { id: post.id },
      data: {
        deletedAt: null,
        deletedById: null,
        hiddenAt: null,
        hiddenById: null,
        hiddenReason: null,
      },
    });
  }

  if (
    input.actionType === ModerationActionType.CLOSE_TOPIC ||
    input.actionType === ModerationActionType.PIN_TOPIC ||
    input.actionType === ModerationActionType.UNPIN_TOPIC ||
    input.actionType === ModerationActionType.MOVE_TOPIC
  ) {
    const topic = await prisma.topic.findUniqueOrThrow({ where: { id: input.targetId } });
    targetTopicId = topic.id;

    const update: Prisma.TopicUpdateInput = {};
    if (input.actionType === ModerationActionType.CLOSE_TOPIC) {
      update.state = TopicState.CLOSED;
      update.closedAt = new Date();
    }
    if (input.actionType === ModerationActionType.PIN_TOPIC) {
      update.pinned = true;
    }
    if (input.actionType === ModerationActionType.UNPIN_TOPIC) {
      update.pinned = false;
    }
    if (input.actionType === ModerationActionType.MOVE_TOPIC) {
      if (!input.categoryId) {
        throw new Error("Moving a topic requires a destination category.");
      }

      update.category = {
        connect: { id: input.categoryId },
      };
      targetCategoryId = input.categoryId;
    }

    await prisma.topic.update({
      where: { id: topic.id },
      data: update,
    });
  }

  if (
    input.actionType === ModerationActionType.SILENCE_USER ||
    input.actionType === ModerationActionType.SUSPEND_USER ||
    input.actionType === ModerationActionType.WARN_USER
  ) {
    const targetUser = await prisma.user.findUniqueOrThrow({
      where: { id: input.targetId },
      include: { preferences: true },
    });
    targetUserId = targetUser.id;

    if (input.actionType === ModerationActionType.SILENCE_USER) {
      await prisma.user.update({
        where: { id: targetUser.id },
        data: {
          silencedUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          suspensionReason: input.reason,
        },
      });
    }

    if (input.actionType === ModerationActionType.SUSPEND_USER) {
      await prisma.user.update({
        where: { id: targetUser.id },
        data: {
          suspendedUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          suspensionReason: input.reason,
        },
      });
    }

    if (targetUser.preferences?.notifyOnModeratorAction !== false) {
      await createNotification({
        userId: targetUser.id,
        actorId: user.id,
        type: NotificationType.MODERATION_ACTION,
        title: "A staff action was taken on your account",
        body: input.reason,
        link: `/u/${targetUser.username}`,
      });
    }
  }

  if (input.flagId) {
    await prisma.flag.update({
      where: { id: input.flagId },
      data: {
        status: FlagStatus.RESOLVED,
        resolvedAt: new Date(),
        resolvedById: user.id,
      },
    });
  }

  const action = await prisma.moderationAction.create({
    data: {
      actionType: input.actionType,
      moderatorId: user.id,
      targetUserId,
      targetTopicId,
      targetPostId,
      targetCategoryId,
      flagId: input.flagId,
      reason: input.reason,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.MODERATION_ACTION,
    entityId: action.id,
    action: "moderation.action",
    metadata: JSON.stringify(input),
  });

  return action;
}
