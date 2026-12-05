import { brandName } from "@/constants/brand";
import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import {
  contactRepository,
  type ContactRow,
  type ContactStatus,
} from "@/server/database/repositories/contact/contact.repository";
import { sendMail } from "@/server/mail/mailer";

function contactSummary(row: ContactRow): Record<string, unknown> {
  return {
    name: row.name,
    email: row.email,
    status: row.status,
    createdAt: row.created_at,
  };
}

/** JSON-safe row for admin list/detail responses. */
export function serializeContact(row: ContactRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    message: row.message,
    status: row.status,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export class ContactService {
  async create(input: { name: string; email: string; message: string }) {
    const row = await contactRepository.insert(input);
    const env = getEnv();
    await sendMail({
      to: env.SUPPORT_EMAIL,
      replyTo: input.email,
      subject: `${brandName} contact from ${input.name}`,
      text: `From: ${input.name} <${input.email}>\n\n${input.message}`,
    });
    return { id: row.id };
  }

  async listAdmin() {
    const rows = await contactRepository.list();
    return rows.map(serializeContact);
  }

  async setStatus(actor: AuditActor, id: string, status: ContactStatus) {
    return withTransaction(async (client) => {
      const changed = await contactRepository.setStatus(id, status, client);
      if (!changed) {
        throw AppError.notFound("Contact message not found");
      }
      if (changed.before.status !== changed.after.status) {
        await adminAuditRepository.record(
          {
            actor,
            action: "contact.status_changed",
            entityType: "contact",
            entityId: id,
            before: contactSummary(changed.before),
            after: contactSummary(changed.after),
          },
          client,
        );
      }
      return serializeContact(changed.after);
    });
  }

  async remove(actor: AuditActor, id: string) {
    return withTransaction(async (client) => {
      const removed = await contactRepository.remove(id, client);
      if (!removed) {
        throw AppError.notFound("Contact message not found");
      }
      await adminAuditRepository.record(
        {
          actor,
          action: "contact.deleted",
          entityType: "contact",
          entityId: id,
          before: contactSummary(removed),
          after: null,
        },
        client,
      );
    });
  }
}

export const contactService = new ContactService();
