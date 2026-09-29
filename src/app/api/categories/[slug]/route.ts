import { NextRequest } from "next/server";

import { requireApiUser, fail, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { canViewCategory, isStaff } from "@/lib/permissions";
import { slugify } from "@/lib/utils";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const user = await requireApiUser().catch(() => null);
    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        topics: {
          orderBy: { lastPostedAt: "desc" },
          take: 25,
        },
      },
    });

    if (!category || !canViewCategory(user, category)) {
      return fail("Category not found.", 404);
    }

    return ok({ category });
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
    if (!isStaff(user)) {
      return fail("Forbidden.", 403);
    }

    const body = await request.json();
    const category = await prisma.category.update({
      where: { slug },
      data: {
        ...(body.name ? { name: String(body.name) } : {}),
        ...(body.slug ? { slug: slugify(String(body.slug)) } : {}),
        ...(body.description ? { description: String(body.description) } : {}),
        ...(body.visibility ? { visibility: body.visibility } : {}),
        ...(body.color ? { color: String(body.color) } : {}),
      },
    });

    return ok({ category });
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

    await prisma.category.delete({ where: { slug } });
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
