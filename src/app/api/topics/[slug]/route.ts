import { NextRequest } from "next/server";

import { getTopicPage } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { isStaff } from "@/lib/permissions";
import { slugify } from "@/lib/utils";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const user = await requireApiUser().catch(() => null);
    const topic = await getTopicPage(slug, user);
    if (!topic) {
      return fail("Topic not found.", 404);
    }
    return ok(topic);
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const user = await requireApiUser();
    const body = await request.json();
    const existing = await prisma.topic.findUniqueOrThrow({ where: { slug } });
    if (existing.authorId !== user.id && !isStaff(user)) {
      return fail("Forbidden.", 403);
    }

    const topic = await prisma.topic.update({
      where: { slug },
      data: {
        ...(body.title ? { title: String(body.title), slug: slugify(String(body.title)) } : {}),
        ...(body.categoryId ? { categoryId: String(body.categoryId) } : {}),
      },
    });

    return ok({ topic });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const user = await requireApiUser();
    const existing = await prisma.topic.findUniqueOrThrow({ where: { slug } });
    if (existing.authorId !== user.id && !isStaff(user)) {
      return fail("Forbidden.", 403);
    }

    const topic = await prisma.topic.update({
      where: { slug },
      data: { deletedAt: new Date() },
    });

    return ok({ topic });
  } catch (error) {
    return fail(error);
  }
}
