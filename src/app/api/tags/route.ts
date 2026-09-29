import { NextRequest } from "next/server";

import { createTag } from "@/lib/admin";
import { requireApiUser, fail, ok } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const tags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
    return ok({ tags });
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const tag = await createTag(user, body);
    return ok({ tag }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
