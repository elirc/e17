import { NotificationType } from "@/generated/prisma/enums";
import { type CurrentUser } from "@/lib/auth";
import { ensureForumBootstrapped } from "@/lib/bootstrap";
import { prisma } from "@/lib/db";
import { canSendPrivateMessages } from "@/lib/permissions";
import { messageReplySchema, messageThreadSchema } from "@/lib/validators";

async function createNotification(input: {
  userId: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  dedupeKey?: string;
}) {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    });

    if (existing) {
      return existing;
    }
  }

  return prisma.notification.create({
    data: input,
  });
}

export async function createPrivateThread(
  user: CurrentUser,
  rawInput: Record<string, unknown>,
) {
  await ensureForumBootstrapped();
  if (!canSendPrivateMessages(user)) {
    throw new Error("Your trust level does not allow private messages yet.");
  }

  const input = messageThreadSchema.parse(rawInput);
  const participantIds = [...new Set([user.id, ...input.participantIds])];
  const participants = await prisma.user.findMany({
    where: {
      id: { in: participantIds },
      deletedAt: null,
    },
    include: {
      preferences: true,
    },
  });

  if (participants.length !== participantIds.length) {
    throw new Error("One or more recipients could not be found.");
  }

  const thread = await prisma.privateMessageThread.create({
    data: {
      subject: input.subject,
      type: participantIds.length > 2 ? "GROUP" : "DIRECT",
      createdById: user.id,
      participants: {
        create: participantIds.map((participantId) => ({
          userId: participantId,
          isOwner: participantId === user.id,
        })),
      },
      messages: {
        create: {
          senderId: user.id,
          body: input.body,
        },
      },
    },
    include: {
      participants: true,
    },
  });

  for (const participant of participants) {
    if (participant.id === user.id || participant.preferences?.notifyOnPrivateMessage === false) {
      continue;
    }

    await createNotification({
      userId: participant.id,
      actorId: user.id,
      type: NotificationType.PRIVATE_MESSAGE,
      title: input.subject || "New private message",
      body: `${user.displayName ?? user.username} started a conversation with you.`,
      link: `/messages/${thread.id}`,
      dedupeKey: `pm-thread:${thread.id}:${participant.id}`,
    });
  }

  return thread;
}

export async function getInbox(user: CurrentUser) {
  return prisma.privateMessageThread.findMany({
    where: {
      participants: {
        some: {
          userId: user.id,
          leftAt: null,
          bannedAt: null,
        },
      },
    },
    include: {
      participants: {
        include: {
          user: true,
        },
      },
      messages: {
        include: {
          sender: true,
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getThread(user: CurrentUser, threadId: string) {
  const thread = await prisma.privateMessageThread.findUnique({
    where: { id: threadId },
    include: {
      participants: {
        include: {
          user: true,
        },
      },
      messages: {
        include: {
          sender: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!thread) {
    return null;
  }

  const canView = thread.participants.some(
    (participant) => participant.userId === user.id && !participant.leftAt && !participant.bannedAt,
  );

  if (!canView) {
    throw new Error("You do not have access to that message thread.");
  }

  await prisma.messageParticipant.update({
    where: {
      threadId_userId: {
        threadId,
        userId: user.id,
      },
    },
    data: {
      lastReadAt: new Date(),
    },
  });

  return thread;
}

export async function sendMessage(user: CurrentUser, rawInput: Record<string, unknown>) {
  const input = messageReplySchema.parse(rawInput);
  const thread = await getThread(user, input.threadId);

  if (!thread) {
    throw new Error("Message thread not found.");
  }

  const message = await prisma.privateMessage.create({
    data: {
      threadId: input.threadId,
      senderId: user.id,
      body: input.body,
    },
  });

  await prisma.privateMessageThread.update({
    where: { id: input.threadId },
    data: { updatedAt: new Date() },
  });

  for (const participant of thread.participants) {
    if (participant.userId === user.id) {
      continue;
    }

    await createNotification({
      userId: participant.userId,
      actorId: user.id,
      type: NotificationType.PRIVATE_MESSAGE,
      title: thread.subject || "New private message",
      body: `${user.displayName ?? user.username} sent you a message.`,
      link: `/messages/${thread.id}`,
      dedupeKey: `pm:${message.id}:${participant.userId}`,
    });
  }

  return message;
}
