import { Inbox, SearchX } from "lucide-react";
import type { Metadata } from "next";

import { MessagesTable } from "@/features/admin/messages/MessagesTable";
import { firstParam } from "@/features/admin/model/searchParams";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Card } from "@/features/admin/ui/Card";
import { FilterTabs, indexHref, SearchBar } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { contactService } from "@/lib/api/contact";

export const metadata: Metadata = { title: "Messages" };

const BASE = "/admin/messages";
const TABS = ["all", "new", "read", "replied"] as const;
type MessageTab = (typeof TABS)[number];
const TAB_LABELS: Record<MessageTab, string> = {
  all: "All",
  new: "New",
  read: "Read",
  replied: "Replied",
};

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["MANAGE_ORDERS"]);
  const params = await searchParams;
  const tab = TABS.find((value) => value === firstParam(params.status)) ?? "all";
  const search = firstParam(params.q)?.trim().toLowerCase() ?? "";
  const messages = await contactService.listAdmin();
  const counts: Record<MessageTab, number> = {
    all: messages.length,
    new: messages.filter((item) => item.status === "new").length,
    read: messages.filter((item) => item.status === "read").length,
    replied: messages.filter((item) => item.status === "replied").length,
  };
  const visible = messages.filter((item) => {
    const statusOk = tab === "all" || item.status === tab;
    if (!statusOk) {
      return false;
    }
    if (!search) {
      return true;
    }
    return (
      item.name.toLowerCase().includes(search) ||
      item.email.toLowerCase().includes(search) ||
      item.message.toLowerCase().includes(search)
    );
  });

  return (
    <AdminPage>
      <PageHeader
        title="Messages"
        description="Contact form submissions from the storefront. Reply by email or remove when done."
      />
      <Card>
        <FilterTabs
          label="Filter messages"
          tabs={TABS.map((value) => ({ value, label: TAB_LABELS[value], count: counts[value] }))}
          active={tab}
          hrefFor={(value) => indexHref(BASE, { status: value, q: search || undefined })}
        />
        <div className="border-t border-(--a-border)">
          <SearchBar
            action={BASE}
            defaultValue={search}
            placeholder="Search name, email or message"
            hidden={{ status: tab === "all" ? undefined : tab }}
          />
        </div>
        {visible.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {messages.length === 0 ? (
              <EmptyState
                icon={<Inbox />}
                title="No messages yet"
                description="When a shopper submits the Contact Us form, their message appears here."
              />
            ) : (
              <EmptyState
                icon={<SearchX />}
                title="No messages match"
                description="Try a different search or filter."
              />
            )}
          </div>
        ) : (
          <>
            <MessagesTable messages={visible} />
            <p className="border-t border-(--a-border) px-5 py-3 text-[13px] text-(--a-fg-2)">
              {visible.length} message{visible.length === 1 ? "" : "s"}
            </p>
          </>
        )}
      </Card>
    </AdminPage>
  );
}
