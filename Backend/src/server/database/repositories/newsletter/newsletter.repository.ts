import type { PoolClient } from "pg";

import { containsPattern } from "@/server/database/like-pattern";
import { query } from "@/server/database/query";

export type SubscriberRow = { id: string; email: string; source: string; created_at: Date };

const COLUMNS = "id, email, source, created_at";
/** $1 = search pattern or null. */
const MATCHES = "($1::text IS NULL OR email ILIKE $1)";

function searchPattern(search: string | undefined): string | null {
  return search ? containsPattern(search) : null;
}

export class NewsletterRepository {
  async upsert(email: string, source = "footer"): Promise<void> {
    await query(
      `INSERT INTO newsletter_subscriber (email, source)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET source = EXCLUDED.source, updated_at = NOW()`,
      [email, source],
    );
  }

  async findPage(search: string | undefined, limit: number, offset: number): Promise<SubscriberRow[]> {
    const result = await query<SubscriberRow>(
      `SELECT ${COLUMNS} FROM newsletter_subscriber WHERE ${MATCHES}
       ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [searchPattern(search), limit, offset],
    );
    return result.rows;
  }

  async count(search: string | undefined): Promise<number> {
    const result = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM newsletter_subscriber WHERE ${MATCHES}`,
      [searchPattern(search)],
    );
    return result.rows[0]?.total ?? 0;
  }

  async remove(id: string, client: PoolClient): Promise<SubscriberRow | null> {
    const result = await query<SubscriberRow>(`DELETE FROM newsletter_subscriber WHERE id = $1 RETURNING ${COLUMNS}`, [id], client);
    return result.rows[0] ?? null;
  }
}

export const newsletterRepository = new NewsletterRepository();
