import type { Metadata } from "next";

import { PaymentSettingsForm } from "@/features/admin/payments/PaymentSettingsForm";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AdminPage, PageHeader } from "@/features/admin/ui/Page";
import { paymentService } from "@/lib/api/payments";

export const metadata: Metadata = { title: "Payments" };

export default async function AdminPaymentsPage() {
  await requireAdminPage(["MANAGE_INTEGRATIONS"]);
  const settings = await paymentService.settings();
  return (
    <AdminPage width="narrow">
      <PageHeader
        title="Payments"
        description="Card payments through Stripe (charged in USD) and cash on delivery."
      />
      <PaymentSettingsForm initial={settings} />
    </AdminPage>
  );
}
