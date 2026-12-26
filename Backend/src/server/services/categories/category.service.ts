import type { PoolClient } from "pg";

import { asGlowOverride, type GlowMode } from "@/constants/card-glow";
import { AppError } from "@/lib/app-error";
import { assertGlowColor, type CreateCategoryInput, type UpdateCategoryInput } from "@/schemas/category";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import {
  categoryRepository,
  type CategoryRow,
} from "@/server/database/repositories/category/category.repository";

const RESERVED_SLUGS = new Set(["all", "new", "best-sellers", "best-seller", "admin", "api"]);

export type CategoryDto = {
  id: string;
  slug: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  description: string;
  imageUrl: string;
  cardColor: string;
  showOnHomepage: boolean;
  glowMode: GlowMode;
  glowColor: string | null;
  productCount: number;
  createdAt: string;
  updatedAt: string;
};

function slugifyLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function toDto(row: CategoryRow): CategoryDto {
  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    description: row.description ?? "",
    imageUrl: row.image_url ?? "",
    cardColor: row.card_color ?? "",
    showOnHomepage: row.show_on_homepage ?? true,
    ...asGlowOverride(row.glow_mode, row.glow_color),
    productCount: row.product_count ?? 0,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Validated glow fields for a write; a custom glow without a colour is rejected. */
function glowPatch(input: { glowMode?: GlowMode | undefined; glowColor?: string | undefined }) {
  if (input.glowMode === undefined) {
    return {};
  }
  if (!assertGlowColor(input)) {
    throw AppError.validation([{ field: "glowColor", message: "Pick a glow colour for a custom glow" }]);
  }
  return { glowMode: input.glowMode, glowColor: input.glowColor?.trim() || null };
}

function assertNotReserved(slug: string): void {
  if (RESERVED_SLUGS.has(slug)) {
    throw AppError.validation([{ field: "slug", message: `"${slug}" is reserved` }]);
  }
}

export class CategoryService {
  async listActive(): Promise<CategoryDto[]> {
    return (await categoryRepository.listActive()).map((row) => toDto(row));
  }

  async listAdmin(): Promise<CategoryDto[]> {
    return (await categoryRepository.listAdmin()).map((row) => toDto(row));
  }

  /** `alreadyAssigned` slugs pass even when their collection is inactive (unchanged assignments). */
  async assertActiveSlugs(slugs: readonly string[], alreadyAssigned: readonly string[] = [], client?: PoolClient): Promise<void> {
    const unique = [...new Set(slugs.map((slug) => slug.trim().toLowerCase()).filter(Boolean))];
    if (unique.length === 0) {
      throw AppError.validation([{ field: "categories", message: "Pick at least one collection" }]);
    }
    const found = await categoryRepository.findActiveBySlugs(unique, client);
    const foundSet = new Set([...found.map((row) => row.slug), ...alreadyAssigned]);
    const missing = unique.filter((slug) => !foundSet.has(slug));
    if (missing.length > 0) {
      throw AppError.validation([
        { field: "categories", message: `Unknown or inactive collection: ${missing.join(", ")}` },
      ]);
    }
  }

  async create(actor: AuditActor, input: CreateCategoryInput): Promise<CategoryDto> {
    return withTransaction(async (client) => {
      const label = input.label.trim();
      const slug = (input.slug ?? slugifyLabel(label)).trim().toLowerCase();
      if (!slug) {
        throw AppError.validation([{ field: "label", message: "Could not build a slug from that label" }]);
      }
      assertNotReserved(slug);
      const existing = await categoryRepository.findBySlug(slug, client);
      if (existing) {
        throw AppError.validation([{ field: "slug", message: "That collection slug is already used" }]);
      }
      const sortOrder = await categoryRepository.nextSortOrder(client);
      const row = await categoryRepository.insert(
        {
          slug,
          label,
          sortOrder,
          description: input.description?.trim(),
          imageUrl: input.imageUrl?.trim(),
          cardColor: input.cardColor?.trim(),
          showOnHomepage: input.showOnHomepage,
          ...glowPatch(input),
        },
        client,
      );
      await adminAuditRepository.record(
        {
          actor,
          action: "category.created",
          entityType: "category",
          entityId: row.id,
          before: null,
          after: {
            slug: row.slug,
            label: row.label,
            showOnHomepage: row.show_on_homepage,
          },
        },
        client,
      );
      return toDto({ ...row, product_count: 0 });
    });
  }

  async update(actor: AuditActor, id: string, input: UpdateCategoryInput): Promise<CategoryDto> {
    return withTransaction(async (client) => {
      const before = await categoryRepository.findById(id, client);
      if (!before) {
        throw AppError.notFound("Collection not found");
      }
      let nextSlug = input.slug?.trim().toLowerCase();
      if (nextSlug && nextSlug !== before.slug) {
        assertNotReserved(nextSlug);
        const clash = await categoryRepository.findBySlug(nextSlug, client);
        if (clash && clash.id !== id) {
          throw AppError.validation([{ field: "slug", message: "That collection slug is already used" }]);
        }
      } else {
        nextSlug = undefined;
      }
      const after = await categoryRepository.update(
        id,
        {
          label: input.label?.trim(),
          slug: nextSlug,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          description: input.description !== undefined ? input.description.trim() : undefined,
          imageUrl: input.imageUrl !== undefined ? input.imageUrl.trim() : undefined,
          cardColor: input.cardColor !== undefined ? input.cardColor.trim() : undefined,
          showOnHomepage: input.showOnHomepage,
          ...glowPatch(input),
        },
        client,
      );
      if (!after) {
        throw AppError.notFound("Collection not found");
      }
      if (nextSlug && nextSlug !== before.slug) {
        await categoryRepository.rewriteProductSlugs(before.slug, nextSlug, client);
      }
      await adminAuditRepository.record(
        {
          actor,
          action: "category.updated",
          entityType: "category",
          entityId: id,
          before: {
            slug: before.slug,
            label: before.label,
            sortOrder: before.sort_order,
            isActive: before.is_active,
            showOnHomepage: before.show_on_homepage,
          },
          after: {
            slug: after.slug,
            label: after.label,
            sortOrder: after.sort_order,
            isActive: after.is_active,
            showOnHomepage: after.show_on_homepage,
          },
        },
        client,
      );
      const count = await categoryRepository.countProductsUsingSlug(after.slug, client);
      return toDto({ ...after, product_count: count });
    });
  }

  async remove(actor: AuditActor, id: string): Promise<{ id: string; deleted: boolean }> {
    return withTransaction(async (client) => {
      const before = await categoryRepository.findById(id, client);
      if (!before) {
        throw AppError.notFound("Collection not found");
      }
      const usage = await categoryRepository.countProductsUsingSlug(before.slug, client);
      if (usage > 0) {
        throw AppError.validation([
          {
            field: "id",
            message: `Move ${usage} product${usage === 1 ? "" : "s"} off “${before.label}” before deleting it`,
          },
        ]);
      }
      const deleted = await categoryRepository.delete(id, client);
      if (!deleted) {
        throw AppError.notFound("Collection not found");
      }
      await adminAuditRepository.record(
        {
          actor,
          action: "category.deleted",
          entityType: "category",
          entityId: id,
          before: { slug: before.slug, label: before.label },
          after: null,
        },
        client,
      );
      return { id, deleted: true };
    });
  }
}

export const categoryService = new CategoryService();
