import { NextRequest } from "next/server";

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
    const tag = await prisma.tag.findUnique({
      where: { slug },
      include: {
        topics: {
          include: { topic: true },
        },
      },
    });

    if (!tag) {
      return fail("Tag not found.", 404);
    }

    return ok({ tag });
  } catch (error) {
    return fail(error, 500);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const user = await requireApiUser();
    if (!isStaff(user) && user.trustLevelLevel < 2) {
      return fail("Forbidden.", 403);
    }

    const body = await request.json();
    const tag = await prisma.tag.update({
      where: { slug },
      data: {
        ...(body.name ? { name: String(body.name) } : {}),
        ...(body.slug ? { slug: slugify(String(body.slug)) } : {}),
        ...(body.description !== undefined ? { description: String(body.description) } : {}),
        ...(body.color ? { color: String(body.color) } : {}),
      },
    });

    return ok({ tag });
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
    if (!isStaff(user)) {
      return fail("Forbidden.", 403);
    }

    await prisma.tag.delete({ where: { slug } });
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
