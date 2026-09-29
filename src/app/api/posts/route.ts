import { NextRequest } from "next/server";

import { createReply } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const post = await createReply(user, await request.json());
    return ok({ post }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
