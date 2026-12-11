"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { type AdminSupportState, supportAdminApi } from "@/lib/api/support";
import {
  type AiProvider,
  type FaqEntry,
  type ProviderTest,
  type SavedReply,
  supportConfigApi,
  type SupportSettings,
} from "@/lib/api/support-config";
import { parseSchema } from "@/lib/parse-schema";

const id = z.uuid();
const replySchema = z.object({
  clientMessageId: z.uuid(),
  body: z.string().trim().max(4000),
  internal: z.boolean(),
  attachmentIds: z.array(z.uuid()).max(5),
});

export async function replyAction(conversationId: string, input: z.input<typeof replySchema>): Promise<ActionResult<AdminSupportState>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.reply", () =>
    supportAdminApi.reply(parseSchema(id, conversationId), parseSchema(replySchema, input)),
  );
}

export async function claimAction(conversationId: string): Promise<ActionResult<AdminSupportState>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.claim", () => supportAdminApi.claim(parseSchema(id, conversationId)));
}

const statusSchema = z.enum(["assigned", "waiting_customer", "resolved", "closed"]);

export async function setStatusAction(conversationId: string, status: z.input<typeof statusSchema>): Promise<ActionResult<AdminSupportState>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.status", () =>
    supportAdminApi.status(parseSchema(id, conversationId), parseSchema(statusSchema, status)),
  );
}

export async function markReadAction(conversationId: string): Promise<ActionResult<{ ok: boolean }>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.read", () => supportAdminApi.read(parseSchema(id, conversationId)));
}

export async function saveSupportSettingsAction(input: SupportSettings): Promise<ActionResult<SupportSettings>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.support.settings", async () => {
    const result = await supportConfigApi.saveSettings(input);
    refresh();
    return result;
  });
}

export async function saveFaqAction(input: Omit<FaqEntry, "id" | "sort_order"> & { id?: string; sortOrder: number }): Promise<ActionResult<FaqEntry>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.faq", async () => {
    const result = await supportConfigApi.saveFaq(input);
    refresh();
    return result;
  });
}

export async function deleteFaqAction(faqId: string): Promise<ActionResult<{ ok: boolean }>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.faqDelete", async () => {
    const result = await supportConfigApi.deleteFaq(parseSchema(id, faqId));
    refresh();
    return result;
  });
}

export async function saveProviderAction(input: {
  id?: string | undefined;
  name: string;
  kind: string;
  baseUrl?: string | undefined;
  model: string;
  apiKey?: string | undefined;
  timeoutMs: number;
  maxTokens: number;
  dailyCap: number;
}): Promise<ActionResult<AiProvider>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.support.provider", async () => {
    const result = await supportConfigApi.saveProvider(input);
    refresh();
    return result;
  });
}

export async function deleteProviderAction(providerId: string): Promise<ActionResult<{ ok: boolean }>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.support.providerDelete", async () => {
    const result = await supportConfigApi.deleteProvider(parseSchema(id, providerId));
    refresh();
    return result;
  });
}

export async function testProviderAction(providerId: string): Promise<ActionResult<ProviderTest>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.support.providerTest", () => supportConfigApi.testProvider(parseSchema(id, providerId)));
}

export async function addSavedReplyAction(input: { title: string; body: string }): Promise<ActionResult<SavedReply>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.savedReply", async () => {
    const result = await supportConfigApi.addSavedReply(input);
    refresh();
    return result;
  });
}

export async function deleteSavedReplyAction(replyId: string): Promise<ActionResult<{ ok: boolean }>> {
  return runAdminAction(["MANAGE_SUPPORT"], "admin.support.savedReplyDelete", async () => {
    const result = await supportConfigApi.deleteSavedReply(parseSchema(id, replyId));
    refresh();
    return result;
  });
}
