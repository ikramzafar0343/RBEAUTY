import type { Metadata } from "next";
import { Suspense } from "react";

import { requireAdminPage } from "@/features/admin/server/adminSession";
import { SupportInbox } from "@/features/admin/support/SupportInbox";
import { AdminPage, PageHeader } from "@/features/admin/ui/Page";
import { supportAdminApi } from "@/lib/api/support";
import { supportConfigApi } from "@/lib/api/support-config";

export const metadata: Metadata = { title: "Live chat" };

export default async function AdminSupportPage() {
  await requireAdminPage(["MANAGE_SUPPORT"]);
  const [rows, savedReplies, unread] = await Promise.all([
    supportAdminApi.list("open", ""),
    supportConfigApi.savedReplies(),
    supportAdminApi.unread(),
  ]);
  return (
    <AdminPage>
      <PageHeader
        title="Live chat"
        description="Customers the assistant handed over, and every open chat. Replies appear in the customer's chat window and, if they left an email, by email too."
        meta={unread.waiting > 0 ? <span className="text-[13px] text-(--a-danger)">{unread.waiting} waiting</span> : null}
      />
      <Suspense>
        <SupportInbox initial={rows} savedReplies={savedReplies} />
      </Suspense>
    </AdminPage>
  );
}
