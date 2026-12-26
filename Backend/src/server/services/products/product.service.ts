import { BACKEND_TO_FRONTEND_CATEGORY, normalizeCategoryFilter, PRODUCT_STATUS } from "@/constants/catalog";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import type { CreateProductInput, UpdateProductInput } from "@/schemas/product";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { serializeProduct } from "@/server/database/repositories/product/product.mapper";
import { productQueries, type ProductSort,type StockStatus } from "@/server/database/repositories/product/product.queries";
import { productRepository } from "@/server/database/repositories/product/product.repository";
import { categoryService } from "@/server/services/categories/category.service";
import { generateSku, productAuditSummary, toProductWrite } from "@/server/services/products/product-write";
import type { ProductRecord, SerializedProduct } from "@/types/product";

const SORT_FIELDS: readonly ProductSort[] = ["createdAt", "price", "title", "stock"];

export type ProductListQuery = {
  page?: number | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
  category?: string | undefined;
  search?: string | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  stockStatus?: StockStatus | undefined;
  sort?: string | undefined;
  order?: "asc" | "desc" | undefined;
  bestSeller?: boolean | undefined;
  status?: string | undefined;
};

function normalizeSku(requested: string): string {
  const upper = requested.trim().toUpperCase();
  return upper.startsWith("ZM-") ? upper : `ZM-${upper}`;
}


/** Storefront short names the API sends back (`new`) → the collection slugs stored in the DB (`new-arrivals`). */
const STORED_CATEGORY = new Map(Object.entries(BACKEND_TO_FRONTEND_CATEGORY).map(([stored, shown]) => [shown, stored]));

function toStoredCategory(slug: string): string {
  const value = slug.trim().toLowerCase();
  return STORED_CATEGORY.get(value) ?? value;
}

function toStoredCategories<T extends { category?: string | undefined; categories?: string[] | undefined }>(input: T): T {
  return {
    ...input,
    ...(input.category === undefined ? {} : { category: toStoredCategory(input.category) }),
    ...(input.categories === undefined ? {} : { categories: [...new Set(input.categories.map(toStoredCategory))] }),
  };
}

export class ProductService {
  /**
   * `canSeeUnpublished` is true only for sessions holding an inventory/product permission; for
   * everyone else a requested draft/archived/all status is ignored and only published items list.
   */
  async list(query: ProductListQuery, canSeeUnpublished = false) {
    const sort = SORT_FIELDS.find((field) => field === query.sort) ?? "createdAt";
    const requested = canSeeUnpublished ? (query.status ?? PRODUCT_STATUS.PUBLISHED) : PRODUCT_STATUS.PUBLISHED;
    const result = await productQueries.findPage({
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      cursor: query.cursor,
      category: normalizeCategoryFilter(query.category),
      status: requested === "all" ? undefined : requested,
      bestSeller: query.bestSeller,
      search: query.search,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      stockStatus: query.stockStatus,
      sort,
      order: query.order === "asc" ? "ASC" : "DESC",
    });
    return { products: result.docs.map(serializeProduct), pagination: result.pagination };
  }

  async bestSellers(query: { page?: number | undefined; limit?: number | undefined; cursor?: string | undefined }) {
    return this.list({ page: query.page, limit: query.limit ?? 12, cursor: query.cursor, bestSeller: true });
  }

  async details(id: string): Promise<SerializedProduct> {
    const product = await productQueries.findById(id);
    if (!product || product.status !== PRODUCT_STATUS.PUBLISHED) {
      throw AppError.notFound("Product not found");
    }
    return serializeProduct(product);
  }

  async getAdmin(id: string): Promise<SerializedProduct> {
    const product = await productQueries.findById(id);
    if (!product) {
      throw AppError.notFound("Product not found");
    }
    return serializeProduct(product);
  }

  async searchStorefront(query: string, limit = 8): Promise<SerializedProduct[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return [];
    }
    return (await productQueries.searchStorefront(trimmed, limit)).map(serializeProduct);
  }

  async getByIds(ids: string[]): Promise<SerializedProduct[]> {
    const docs = await productQueries.findByIds(ids);
    return docs.filter((item) => item.status === PRODUCT_STATUS.PUBLISHED).map(serializeProduct);
  }

  async getBySkus(skus: string[]): Promise<SerializedProduct[]> {
    const normalized = [...new Set(skus.map((sku) => sku.trim().toUpperCase()).filter(Boolean))];
    const bySku = new Map((await productQueries.findBySkus(normalized)).map((doc) => [doc.sku.toUpperCase(), doc]));
    return normalized
      .map((sku) => bySku.get(sku))
      .filter((record): record is ProductRecord => record?.status === PRODUCT_STATUS.PUBLISHED)
      .map(serializeProduct);
  }

  /** Product row, images and colors commit in one transaction together with the audit entry. */
  async create(actor: AuditActor, input: CreateProductInput): Promise<SerializedProduct> {
    const payload = toStoredCategories(input);
    const categorySlugs = payload.categories?.length ? payload.categories : [payload.category];
    await categoryService.assertActiveSlugs(categorySlugs);
    return withTransaction(async (client) => {
      let sku = payload.sku ? normalizeSku(payload.sku) : generateSku(payload.title);
      if (await productQueries.skuExists(sku, null, client)) {
        if (payload.sku) {
          throw AppError.conflict("SKU already exists");
        }
        sku = generateSku(payload.title);
      }
      const slug = await productQueries.generateUniqueSlug(payload.title, null, client);
      const created = await productRepository.create(toProductWrite(payload, slug, sku), client);
      await adminAuditRepository.record(
        { actor, action: "product.created", entityType: "product", entityId: created.id, before: null, after: productAuditSummary(created) },
        client,
      );
      return serializeProduct(created);
    });
  }

  /** Contract #4: the client's `version` must match, otherwise 409 VERSION_CONFLICT. */
  async update(actor: AuditActor, id: string, payload: UpdateProductInput): Promise<SerializedProduct> {
    const { version, expectedStock, ...fields } = toStoredCategories(payload);
    const requestedSlugs = [...(fields.categories ?? []), ...(fields.category ? [fields.category] : [])];
    return withTransaction(async (client) => {
      const existing = await productQueries.findById(id, client, { forUpdate: true });
      if (!existing) {
        throw AppError.notFound("Product not found");
      }
      if (existing.version !== version) {
        throw domainErrors.versionConflict("Product");
      }
      // Without `expectedStock` only an unchanged number is safe: the sender can't know about newer sales.
      // Stock per size/colour has its own check for each number (`resolveStock`).
      const singleNumber = fields.variantStock === null || (!fields.variantStock && existing.variants.length === 0);
      if (singleNumber && fields.stock !== undefined && existing.stock !== (expectedStock ?? fields.stock)) {
        throw domainErrors.versionConflict("Stock");
      }
      if (requestedSlugs.length > 0) {
        // Collections already on the product stay allowed after they are switched off.
        await categoryService.assertActiveSlugs(requestedSlugs, [existing.category, ...existing.categories], client);
      }
      const sku = fields.sku ? fields.sku.trim().toUpperCase() : existing.sku;
      if (sku !== existing.sku && (await productQueries.skuExists(sku, id, client))) {
        throw AppError.conflict("SKU already exists");
      }
      const slug =
        fields.title && fields.title !== existing.title
          ? await productQueries.generateUniqueSlug(fields.title, id, client)
          : existing.slug;
      const updated = await productRepository.update(id, toProductWrite(fields, slug, sku, existing), version, client);
      if (!updated) {
        throw domainErrors.versionConflict("Product");
      }
      await adminAuditRepository.record(
        {
          actor,
          action: "product.updated",
          entityType: "product",
          entityId: id,
          before: productAuditSummary(existing),
          after: productAuditSummary(updated),
        },
        client,
      );
      return serializeProduct(updated);
    });
  }

  async remove(actor: AuditActor, id: string) {
    return withTransaction(async (client) => {
      const existing = await productQueries.findById(id, client, { forUpdate: true });
      if (!existing || !(await productRepository.softDelete(id, client))) {
        throw AppError.notFound("Product not found");
      }
      await adminAuditRepository.record(
        { actor, action: "product.deleted", entityType: "product", entityId: id, before: productAuditSummary(existing), after: null },
        client,
      );
      return { id, deleted: true };
    });
  }
}

export const productService = new ProductService();
