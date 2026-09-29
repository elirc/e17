import { NextRequest } from "next/server";

import { createCategory } from "@/lib/admin";
import { requireApiUser, fail, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { canViewCategory } from "@/lib/permissions";

export async function GET() {
  try {
    const user = await requireApiUser().catch(() => null);
    const categories = await prisma.category.findMany({
      include: {
        _count: { select: { topics: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { lastTopicAt: "desc" }],
    });

    return ok({ categories: categories.filter((category) => canViewCategory(user, category)) });
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const category = await createCategory(user, body);
    return ok({ category }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
