import { AppError } from "@/lib/app-error";
import { paginate } from "@/server/database/cursor";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { newsletterRepository, type SubscriberRow } from "@/server/database/repositories/newsletter/newsletter.repository";

/** Rows per CSV export; keeps the response well under the BFF's 5 MB limit. */
const NEWSLETTER_EXPORT_LIMIT = 20_000;

function toSubscriber(row: SubscriberRow) {
  return { id: row.id, email: row.email, source: row.source, createdAt: row.created_at.toISOString() };
}

/** Removal may be a privacy request, so the append-only audit log keeps only a masked address. */
function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

export class NewsletterService {
  async subscribe(email: string, source = "footer"): Promise<void> {
    await newsletterRepository.upsert(email.toLowerCase().trim(), source);
  }

  async listAdmin(input: { page: number; limit: number; search?: string | undefined }) {
    const [rows, total] = await Promise.all([
      newsletterRepository.findPage(input.search, input.limit, (input.page - 1) * input.limit),
      newsletterRepository.count(input.search),
    ]);
    return { subscribers: rows.map(toSubscriber), pagination: paginate(input.page, input.limit, total, null) };
  }

  async exportAdmin(search: string | undefined) {
    const rows = await newsletterRepository.findPage(search, NEWSLETTER_EXPORT_LIMIT + 1, 0);
    return {
      subscribers: rows.slice(0, NEWSLETTER_EXPORT_LIMIT).map(toSubscriber),
      truncated: rows.length > NEWSLETTER_EXPORT_LIMIT,
      limit: NEWSLETTER_EXPORT_LIMIT,
    };
  }

  async remove(actor: AuditActor, id: string): Promise<void> {
    await withTransaction(async (client) => {
      const removed = await newsletterRepository.remove(id, client);
      if (!removed) {
        throw AppError.notFound("Subscriber not found");
      }
      await adminAuditRepository.record(
        {
          actor,
          action: "newsletter.deleted",
          entityType: "newsletter",
          entityId: id,
          before: { email: maskEmail(removed.email), createdAt: removed.created_at },
          after: null,
        },
        client,
      );
    });
  }
}

export const newsletterService = new NewsletterService();
