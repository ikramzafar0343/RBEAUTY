import { MailPlus, SearchX } from "lucide-react";
import type { Metadata } from "next";

import { firstParam, pageParam } from "@/features/admin/model/searchParams";
import { SubscribersTable } from "@/features/admin/newsletter/SubscribersTable";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Button } from "@/features/admin/ui/Button";
import { Card } from "@/features/admin/ui/Card";
import { ExportButton } from "@/features/admin/ui/ExportButton";
import { indexHref, Pagination, SearchBar } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { newsletterService } from "@/lib/api/newsletter";
import { searchText } from "@/schemas/common";

export const metadata: Metadata = { title: "Newsletter" };

const BASE = "/admin/newsletter";
const PAGE_SIZE = 25;

export default async function AdminNewsletterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["MANAGE_CMS"]);
  const params = await searchParams;
  const search = searchText(firstParam(params.q) ?? "", 100);
  const { subscribers, pagination } = await newsletterService.listAdmin({ page: pageParam(params.page), limit: PAGE_SIZE, search });
  const total = pagination.total ?? subscribers.length;

  return (
    <AdminPage>
      <PageHeader
        title="Newsletter"
        description="People who signed up in the store footer. Export the list to use it in your email tool; the store itself does not send newsletters."
        actions={total > 0 ? <ExportButton href={indexHref("/bff/admin/newsletter/export", { q: search })} fileName="newsletter.csv" /> : null}
      />
      <Card>
        <SearchBar
          action={BASE}
          defaultValue={search}
          placeholder="Search by email"
          trailing={
            <Button type="submit" variant="secondary">
              Search
            </Button>
          }
        />
        {subscribers.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {search || total > 0 ? (
              <EmptyState icon={<SearchX />} title="No subscribers here" description="Try another search, or go back to the first page." />
            ) : (
              <EmptyState icon={<MailPlus />} title="No sign-ups yet" description="Addresses entered in the footer's newsletter form appear here." />
            )}
          </div>
        ) : (
          <SubscribersTable subscribers={subscribers} />
        )}
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages ?? pagination.page}
          total={total}
          noun={total === 1 ? "subscriber" : "subscribers"}
          hrefFor={(target) => indexHref(BASE, { q: search, page: target })}
        />
      </Card>
    </AdminPage>
  );
}
