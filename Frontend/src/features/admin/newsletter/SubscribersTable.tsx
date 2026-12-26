import { formatAdminDate } from "@/features/admin/model/dates";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { NewsletterSubscriber } from "@/lib/api/newsletter";

import { deleteSubscriberAction } from "./actions";

export function SubscribersTable({ subscribers }: { subscribers: readonly NewsletterSubscriber[] }) {
  return (
    <Table label="Newsletter subscribers">
      <thead>
        <tr>
          <Th>Email</Th>
          <Th className="hidden sm:table-cell">Signed up</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </thead>
      <tbody>
        {subscribers.map((subscriber) => (
          <Tr key={subscriber.id}>
            <Td>
              <p className="font-medium break-all">{subscriber.email}</p>
              <p className="text-[12px] text-(--a-fg-3) sm:hidden">{formatAdminDate(subscriber.createdAt)}</p>
            </Td>
            <Td className="hidden whitespace-nowrap text-(--a-fg-2) sm:table-cell">{formatAdminDate(subscriber.createdAt)}</Td>
            <Td className="text-right">
              <ConfirmButton
                action={deleteSubscriberAction.bind(null, subscriber.id)}
                title={`Delete ${subscriber.email}?`}
                description="The address is removed from your newsletter list. It comes back only if the person signs up again."
                confirmLabel="Delete subscriber"
                success="Subscriber deleted"
                aria-label={`Delete ${subscriber.email}`}
              >
                Delete
              </ConfirmButton>
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
