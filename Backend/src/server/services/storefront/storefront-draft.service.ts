import type { PoolClient } from "pg";

import { type CommerceSettingsInput, resolveCommerceSettings } from "@/constants/commerce";
import { resolveStorefrontTheme, type StorefrontContent } from "@/constants/storefront";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { storefrontRepository } from "@/server/database/repositories/storefront/storefront.repository";
import {
  storefrontDraftRepository,
  type StorefrontDraftRow,
} from "@/server/database/repositories/storefront/storefront-draft.repository";
import {
  rowToState,
  storefrontAuditSummary,
  storefrontService,
  type StorefrontState,
} from "@/server/services/storefront/storefront.service";

/** GET/PUT /admin/storefront/draft, publish and discard response (contract #5). */
export type StorefrontDraftState = StorefrontState & {
  version: number;
  updatedAt: string | null;
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
};

export type StorefrontDraftInput = {
  commerce?: CommerceSettingsInput | undefined;
  theme?: unknown;
  content: Record<string, unknown>;
  version: number;
};

function toDraftState(row: StorefrontDraftRow): StorefrontDraftState {
  return {
    ...rowToState(row),
    version: row.version,
    updatedAt: row.updated_at.toISOString(),
    publishedAt: row.published_at.toISOString(),
    hasUnpublishedChanges: row.has_unpublished_changes,
  };
}

async function readState(client: PoolClient): Promise<StorefrontDraftState> {
  const row = await storefrontDraftRepository.findState(client);
  if (!row) {
    throw new Error("Storefront draft missing inside its own transaction");
  }
  return toDraftState(row);
}

export class StorefrontDraftService {
  /** Draft document; before the first save it mirrors the live storefront with version 0. */
  async getDraft(): Promise<StorefrontDraftState> {
    const row = await storefrontDraftRepository.findState();
    if (row) {
      return toDraftState(row);
    }
    const live = await storefrontRepository.findLive();
    const state = live ? rowToState(live) : await storefrontService.getFull();
    return {
      ...state,
      version: 0,
      updatedAt: null,
      publishedAt: live ? live.published_at.toISOString() : null,
      hasUnpublishedChanges: false,
    };
  }

  async saveDraft(actor: AuditActor, input: StorefrontDraftInput): Promise<StorefrontDraftState> {
    return withTransaction(async (client) => {
      let current = await storefrontDraftRepository.findState(client, { forUpdate: true });
      if (!current) {
        // Version 0 = "no draft yet" (see getDraft); create it from the live row first.
        if (input.version !== 0) {
          throw domainErrors.versionConflict("Storefront draft");
        }
        const created = await storefrontDraftRepository.createFromLive(actor.id, client);
        current = await storefrontDraftRepository.findState(client, { forUpdate: true });
        if (!current) {
          throw domainErrors.unavailable("Store settings are not configured");
        }
        if (!created) {
          // A concurrent first save created the draft between our read and insert.
          throw domainErrors.versionConflict("Storefront draft");
        }
      } else if (current.version !== input.version) {
        throw domainErrors.versionConflict("Storefront draft");
      }
      const expectedVersion = current.version;
      const existing = rowToState(current);
      const next = {
        commerce: resolveCommerceSettings({ ...existing.commerce, ...input.commerce }),
        theme: input.theme === undefined ? existing.theme : resolveStorefrontTheme(input.theme),
        content: input.content as StorefrontContent,
      };
      if (!(await storefrontDraftRepository.save(next, expectedVersion, actor.id, client))) {
        throw domainErrors.versionConflict("Storefront draft");
      }
      const saved = await readState(client);
      await adminAuditRepository.record(
        {
          actor,
          action: "storefront.draft_saved",
          entityType: "storefront",
          entityId: "draft",
          before: storefrontAuditSummary(existing, current.version),
          after: storefrontAuditSummary(saved, saved.version),
        },
        client,
      );
      return saved;
    });
  }

  async publish(actor: AuditActor, version: number): Promise<StorefrontDraftState> {
    return withTransaction(async (client) => {
      const draft = await storefrontDraftRepository.findState(client, { forUpdate: true });
      if (!draft || draft.version !== version) {
        throw domainErrors.versionConflict("Storefront draft");
      }
      const before = await storefrontRepository.findLive(client, { forUpdate: true });
      const published = await storefrontRepository.publish(rowToState(draft), client);
      await adminAuditRepository.record(
        {
          actor,
          action: "storefront.published",
          entityType: "storefront",
          entityId: published.setting_key,
          before: before ? storefrontAuditSummary(rowToState(before), before.version) : null,
          after: storefrontAuditSummary(rowToState(published), published.version),
        },
        client,
      );
      return readState(client);
    });
  }

  async discard(actor: AuditActor): Promise<StorefrontDraftState> {
    const result = await withTransaction(async (client) => {
      const draft = await storefrontDraftRepository.findState(client, { forUpdate: true });
      if (!draft) {
        return null;
      }
      await storefrontDraftRepository.resetToLive(actor.id, client);
      const reset = await readState(client);
      await adminAuditRepository.record(
        {
          actor,
          action: "storefront.draft_discarded",
          entityType: "storefront",
          entityId: "draft",
          before: storefrontAuditSummary(rowToState(draft), draft.version),
          after: storefrontAuditSummary(reset, reset.version),
        },
        client,
      );
      return reset;
    });
    return result ?? this.getDraft();
  }
}

export const storefrontDraftService = new StorefrontDraftService();
