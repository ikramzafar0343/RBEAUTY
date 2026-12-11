import type { Metadata } from "next";

import { hasPermission } from "@/constants/roles";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AssistantSettingsForm } from "@/features/admin/support/AssistantSettingsForm";
import { FaqEditor } from "@/features/admin/support/FaqEditor";
import { ProvidersPanel } from "@/features/admin/support/ProvidersPanel";
import { SavedRepliesPanel } from "@/features/admin/support/SavedRepliesPanel";
import { AdminPage, PageHeader } from "@/features/admin/ui/Page";
import { supportConfigApi } from "@/lib/api/support-config";

export const metadata: Metadata = { title: "Chat assistant" };

export default async function AdminSupportSettingsPage() {
  const user = await requireAdminPage(["MANAGE_SUPPORT"]);
  const canIntegrate = hasPermission(user.role, "MANAGE_INTEGRATIONS");
  const [settings, faq, unmatched, savedReplies, providers] = await Promise.all([
    supportConfigApi.settings(),
    supportConfigApi.faq(),
    supportConfigApi.unmatched(),
    supportConfigApi.savedReplies(),
    canIntegrate ? supportConfigApi.providers() : Promise.resolve([]),
  ]);
  return (
    <AdminPage width="narrow">
      <PageHeader
        title="Chat assistant"
        description="The assistant answers from your FAQ, products, orders and delivery settings. Optional AI only rewords those facts; it never sees customer emails, phones or order numbers."
      />
      <div className="flex flex-col gap-5">
        <AssistantSettingsForm initial={settings} providers={providers} canEdit={canIntegrate} />
        {canIntegrate ? <ProvidersPanel providers={providers} /> : null}
        <FaqEditor entries={faq} unmatched={unmatched} />
        <SavedRepliesPanel replies={savedReplies} />
      </div>
    </AdminPage>
  );
}
