"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { newsletterService } from "@/lib/api/newsletter";
import { parseSchema } from "@/lib/parse-schema";

export async function deleteSubscriberAction(subscriberId: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_CMS"], "admin.newsletter.delete", async () => {
    await newsletterService.remove(parseSchema(z.uuid(), subscriberId));
    refresh();
    return null;
  });
}
