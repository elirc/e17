import { NextRequest } from "next/server";

import { recoverPost, toggleBookmark, toggleReaction, flagContent } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; action: string }> },
) {
  const { id, action } = await context.params;

  try {
    const user = await requireApiUser();
    const body = await request.json().catch(() => ({}));

    if (action === "recover") {
      await recoverPost(user, id);
      return ok({ success: true });
    }

    if (action === "like") {
      return ok(await toggleReaction(user, id));
    }

    if (action === "bookmark") {
      return ok(await toggleBookmark(user, "POST", id));
    }

    if (action === "flag") {
      return ok(
        await flagContent(user, {
          postId: id,
          reasonCode: String(body.reasonCode ?? "flagged"),
          details: body.details,
        }),
      );
    }

    return fail("Not found.", 404);
  } catch (error) {
    return fail(error);
  }
}
