import { NextRequest } from "next/server";

import { performModerationAction } from "@/lib/moderation";
import { requireApiUser, fail, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { TopicState } from "@/generated/prisma/enums";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string; action: string }> },
) {
  const { slug, action } = await context.params;

  try {
    const user = await requireApiUser();
    const topic = await prisma.topic.findUniqueOrThrow({ where: { slug } });
    const body = await request.json().catch(() => ({}));

    if (action === "archive") {
      const archivedTopic = await prisma.topic.update({
        where: { id: topic.id },
        data: {
          state: TopicState.ARCHIVED,
          archivedAt: new Date(),
        },
      });
      return ok({ topic: archivedTopic });
    }

    const actionType =
      action === "close"
        ? "CLOSE_TOPIC"
        : action === "pin"
          ? body.pinned === false
            ? "UNPIN_TOPIC"
            : "PIN_TOPIC"
          : null;

    if (!actionType) {
      return fail("Not found.", 404);
    }

    const result = await performModerationAction(user, {
      targetType: "topic",
      targetId: topic.id,
      actionType,
      reason: String(body.reason ?? `${action} topic`),
      categoryId: body.categoryId,
    });

    return ok({ action: result });
  } catch (error) {
    return fail(error);
  }
}
