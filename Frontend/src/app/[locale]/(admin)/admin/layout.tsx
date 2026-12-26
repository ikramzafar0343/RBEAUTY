import "@/features/admin/admin.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { navGroupsForRole } from "@/features/admin/model/navigation";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AdminAlertsProvider } from "@/features/admin/shell/AdminAlertsProvider";
import { AdminMotionConfig } from "@/features/admin/shell/AdminMotionConfig";
import { AdminSidebar } from "@/features/admin/shell/AdminSidebar";
import { AdminTopbar } from "@/features/admin/shell/AdminTopbar";
import { AlertsNotice } from "@/features/admin/shell/AlertsNotice";
import { AdminToaster } from "@/features/admin/ui/Toaster";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · RBEAUTY Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdminPage();
  const groups = navGroupsForRole(user.role);
  return (
    <AdminMotionConfig>
      <AdminAlertsProvider>
        <div className="admin-root">
          <a
            href="#admin-main"
            className="sr-only z-[90] rounded-[8px] bg-(--a-primary) px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            Skip to content
          </a>
          <AdminSidebar groups={groups} />
          <div className="flex min-h-dvh flex-col lg:pl-(--a-sidebar-w) print:pl-0">
            <AdminTopbar groups={groups} user={{ name: user.name, email: user.email, role: user.role }} />
            <AlertsNotice />
            <main id="admin-main" className="flex min-h-0 flex-1 flex-col">
              {children}
            </main>
          </div>
          <AdminToaster />
        </div>
      </AdminAlertsProvider>
    </AdminMotionConfig>
  );
}
