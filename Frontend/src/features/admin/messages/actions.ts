"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { type ContactStatus, contactService } from "@/lib/api/contact";
import { parseSchema } from "@/lib/parse-schema";

export async function deleteContactAction(id: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.contact.delete", async () => {
    await contactService.remove(parseSchema(z.uuid(), id));
    refresh();
    return null;
  });
}

export async function setContactStatusAction(id: string, status: ContactStatus): Promise<ActionResult> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.contact.status", async () => {
    await contactService.setStatus(
      parseSchema(z.uuid(), id),
      parseSchema(z.enum(["new", "read", "replied"]), status),
    );
    refresh();
    return null;
  });
}
