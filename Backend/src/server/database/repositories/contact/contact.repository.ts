import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type ContactStatus = "new" | "read" | "replied";

export type ContactRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: ContactStatus;
  created_at: Date;
};

export class ContactRepository {
  async insert(input: { name: string; email: string; message: string }): Promise<ContactRow> {
    const result = await query<ContactRow>(
      `INSERT INTO contact_message (name, email, message)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, message, status, created_at`,
      [input.name, input.email, input.message],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Contact insert returned no row");
    }
    return row;
  }

  async list(): Promise<ContactRow[]> {
    const result = await query<ContactRow>(
      `SELECT id, name, email, message, status, created_at
       FROM contact_message
       ORDER BY created_at DESC`,
    );
    return result.rows;
  }

  async findById(id: string, client?: PoolClient): Promise<ContactRow | null> {
    const result = await query<ContactRow>(
      `SELECT id, name, email, message, status, created_at
       FROM contact_message
       WHERE id = $1`,
      [id],
      client,
    );
    return result.rows[0] ?? null;
  }

  async setStatus(
    id: string,
    status: ContactStatus,
    client?: PoolClient,
  ): Promise<{ before: ContactRow; after: ContactRow } | null> {
    const before = await this.findById(id, client);
    if (!before) {
      return null;
    }
    if (before.status === status) {
      return { before, after: before };
    }
    const result = await query<ContactRow>(
      `UPDATE contact_message
       SET status = $2
       WHERE id = $1
       RETURNING id, name, email, message, status, created_at`,
      [id, status],
      client,
    );
    const after = result.rows[0];
    if (!after) {
      return null;
    }
    return { before, after };
  }

  async remove(id: string, client?: PoolClient): Promise<ContactRow | null> {
    const result = await query<ContactRow>(
      `DELETE FROM contact_message
       WHERE id = $1
       RETURNING id, name, email, message, status, created_at`,
      [id],
      client,
    );
    return result.rows[0] ?? null;
  }
}

export const contactRepository = new ContactRepository();
