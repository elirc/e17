import { NextRequest } from "next/server";

import { createTopic, searchForum } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const results = await searchForum({
      q: searchParams.get("q") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      tag: searchParams.get("tag") ?? undefined,
      author: searchParams.get("author") ?? undefined,
    });

    return ok(results);
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const topic = await createTopic(user, body);
    return ok({ topic }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
