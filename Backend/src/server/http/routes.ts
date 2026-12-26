/**
 * Explicit route registry — the only list of endpoints this API serves (rules §3: no
 * filesystem auto-router). A handler file that is not listed here is NOT reachable.
 *
 * Adding a route:
 *   1. Create the handler module under src/server/api/<feature>/ exporting
 *      `definition: RouteDefinition` ({ method, path }) and `handler(ctx)`.
 *   2. Import it below (keep the feature grouping) and add `registerRoute(module, options)`.
 *      Options (see RouteOptions in load-routes.ts):
 *        - successStatus: 201 for a route that commits a new resource (default 200). A
 *          handler may also return `created(...)` / `new HttpResult(...)` to pick per call.
 *        - rateLimit: a policy from middleware/rate-limit.ts for abuse-prone routes.
 *        - maxBodyBytes: only for upload contracts (default 256 KiB).
 *   3. Add the operation to Backend/openapi.json (routes.test.ts fails when it is missing).
 *   4. `npm test` runs routes.test.ts, which also fails if a handler file is unregistered.
 */
import { STOREFRONT_BODY_BYTES } from "@/schemas/storefront";
import { SUPPORT_UPLOAD_BODY_BYTES } from "@/schemas/support";
import * as accountAddressesDelete from "@/server/api/account/addresses-delete";
import * as accountAddressesList from "@/server/api/account/addresses-list";
import * as accountAddressesSave from "@/server/api/account/addresses-save";
import * as accountBagGet from "@/server/api/account/bag-get";
import * as accountBagPut from "@/server/api/account/bag-put";
import * as accountPassword from "@/server/api/account/password";
import * as accountProfile from "@/server/api/account/profile";
import * as adminAlerts from "@/server/api/admin/alerts";
import * as adminCategoriesCreate from "@/server/api/admin/categories/create";
import * as adminCategoriesDelete from "@/server/api/admin/categories/delete";
import * as adminCategoriesList from "@/server/api/admin/categories/list";
import * as adminCategoriesUpdate from "@/server/api/admin/categories/update";
import * as adminContactDelete from "@/server/api/admin/contact/delete";
import * as adminContactList from "@/server/api/admin/contact/list";
import * as adminContactUpdate from "@/server/api/admin/contact/update";
import * as adminNewsletterDelete from "@/server/api/admin/newsletter/delete";
import * as adminNewsletterExport from "@/server/api/admin/newsletter/export";
import * as adminNewsletterList from "@/server/api/admin/newsletter/list";
import * as adminOrdersDelete from "@/server/api/admin/orders/delete";
import * as adminOrdersExport from "@/server/api/admin/orders/export";
import * as adminOrdersList from "@/server/api/admin/orders/list";
import * as adminOrdersRefundsCreate from "@/server/api/admin/orders/refunds-create";
import * as adminOrdersRefundsList from "@/server/api/admin/orders/refunds-list";
import * as adminOrdersSummary from "@/server/api/admin/orders/summary";
import * as adminOrdersTracking from "@/server/api/admin/orders/tracking";
import * as adminOrdersUpdate from "@/server/api/admin/orders/update";
import * as adminPaymentsKeysSave from "@/server/api/admin/payments/keys-save";
import * as adminPaymentsMethods from "@/server/api/admin/payments/methods";
import * as adminPaymentsSettingsGet from "@/server/api/admin/payments/settings-get";
import * as adminPaymentsTest from "@/server/api/admin/payments/test";
import * as adminPaymentsWebhook from "@/server/api/admin/payments/webhook";
import * as adminProductsGet from "@/server/api/admin/products-get";
import * as adminPromosCreate from "@/server/api/admin/promos-create";
import * as adminPromosDelete from "@/server/api/admin/promos-delete";
import * as adminPromosList from "@/server/api/admin/promos-list";
import * as adminPromosToggle from "@/server/api/admin/promos-toggle";
import * as adminPromosUpdate from "@/server/api/admin/promos-update";
import * as adminStorefrontDiscard from "@/server/api/admin/storefront-discard";
import * as adminStorefrontDraftGet from "@/server/api/admin/storefront-draft-get";
import * as adminStorefrontDraftSave from "@/server/api/admin/storefront-draft-save";
import * as adminStorefrontPublish from "@/server/api/admin/storefront-publish";
import * as adminSupportAttachmentGet from "@/server/api/admin/support/attachment-get";
import * as adminSupportConversationClaim from "@/server/api/admin/support/conversation-claim";
import * as adminSupportConversationGet from "@/server/api/admin/support/conversation-get";
import * as adminSupportConversationRead from "@/server/api/admin/support/conversation-read";
import * as adminSupportConversationReply from "@/server/api/admin/support/conversation-reply";
import * as adminSupportConversationStatus from "@/server/api/admin/support/conversation-status";
import * as adminSupportConversationUpload from "@/server/api/admin/support/conversation-upload";
import * as adminSupportFaqDelete from "@/server/api/admin/support/faq-delete";
import * as adminSupportFaqList from "@/server/api/admin/support/faq-list";
import * as adminSupportFaqSave from "@/server/api/admin/support/faq-save";
import * as adminSupportInbox from "@/server/api/admin/support/inbox";
import * as adminSupportProvidersDelete from "@/server/api/admin/support/providers-delete";
import * as adminSupportProvidersList from "@/server/api/admin/support/providers-list";
import * as adminSupportProvidersSave from "@/server/api/admin/support/providers-save";
import * as adminSupportProvidersTest from "@/server/api/admin/support/providers-test";
import * as adminSupportSavedRepliesAdd from "@/server/api/admin/support/saved-replies-add";
import * as adminSupportSavedRepliesDelete from "@/server/api/admin/support/saved-replies-delete";
import * as adminSupportSavedRepliesList from "@/server/api/admin/support/saved-replies-list";
import * as adminSupportSettingsGet from "@/server/api/admin/support/settings-get";
import * as adminSupportSettingsSave from "@/server/api/admin/support/settings-save";
import * as adminSupportUnmatched from "@/server/api/admin/support/unmatched";
import * as adminSupportUnread from "@/server/api/admin/support/unread";
import * as adminUploads from "@/server/api/admin/uploads";
import * as adminUploadsHeroVideo from "@/server/api/admin/uploads-hero-video";
import * as authAdminLogin from "@/server/api/auth/admin-login";
import * as authAdminVerify from "@/server/api/auth/admin-verify";
import * as authForgot from "@/server/api/auth/forgot";
import * as authLogin from "@/server/api/auth/login";
import * as authLogout from "@/server/api/auth/logout";
import * as authMe from "@/server/api/auth/me";
import * as authRegister from "@/server/api/auth/register";
import * as authReset from "@/server/api/auth/reset";
import * as categoriesList from "@/server/api/categories/list";
import * as commerceGet from "@/server/api/commerce/get";
import * as contactCreate from "@/server/api/contact/create";
import * as healthGet from "@/server/api/health/get";
import * as healthLive from "@/server/api/health/live";
import * as healthReady from "@/server/api/health/ready";
import * as newsletterCreate from "@/server/api/newsletter/create";
import * as ordersCreate from "@/server/api/orders/create";
import * as ordersDetails from "@/server/api/orders/details";
import * as ordersList from "@/server/api/orders/list";
import * as ordersLookup from "@/server/api/orders/lookup";
import * as paymentsCardCancel from "@/server/api/payments/card-cancel";
import * as paymentsCardSession from "@/server/api/payments/card-session";
import * as paymentsConfig from "@/server/api/payments/config";
import * as paymentsStatus from "@/server/api/payments/status";
import * as productsBestSellers from "@/server/api/products/best-sellers";
import * as productsByIds from "@/server/api/products/by-ids";
import * as productsBySkus from "@/server/api/products/by-skus";
import * as productsCreate from "@/server/api/products/create";
import * as productsDelete from "@/server/api/products/delete";
import * as productsDetails from "@/server/api/products/details";
import * as productsList from "@/server/api/products/list";
import * as productsSearch from "@/server/api/products/search";
import * as productsSuggest from "@/server/api/products/suggest";
import * as productsUpdate from "@/server/api/products/update";
import * as promosQuote from "@/server/api/promos/quote";
import * as shopCustomLogo from "@/server/api/shop/custom-logo";
import * as storefrontGet from "@/server/api/storefront/get";
import * as supportAttachmentsGet from "@/server/api/support/attachments-get";
import * as supportAttachmentsUpload from "@/server/api/support/attachments-upload";
import * as supportConfig from "@/server/api/support/config";
import * as supportContact from "@/server/api/support/contact";
import * as supportConversation from "@/server/api/support/conversation";
import * as supportEnd from "@/server/api/support/end";
import * as supportHandoff from "@/server/api/support/handoff";
import * as supportMessages from "@/server/api/support/messages";
import * as supportRating from "@/server/api/support/rating";
import * as supportRead from "@/server/api/support/read";
import * as supportSolved from "@/server/api/support/solved";
import { type RegisteredRoute, registerRoute } from "@/server/http/load-routes";
import { ADMIN_UPLOAD_BODY_BYTES, CUSTOM_LOGO_BODY_BYTES } from "@/server/http/upload-limits";

export const ROUTES: readonly RegisteredRoute[] = [
  // Probes (no HMAC; nginx does not expose /api/ publicly).
  registerRoute(healthGet, { auth: "public", rateLimit: "health" }),
  registerRoute(healthLive, { auth: "public", rateLimit: "health" }),
  registerRoute(healthReady, { auth: "public", rateLimit: "health" }),

  // Auth
  registerRoute(authLogin, { rateLimit: "login" }),
  registerRoute(authAdminLogin, { rateLimit: "adminLogin" }),
  registerRoute(authAdminVerify, { rateLimit: "adminVerify" }),
  registerRoute(authRegister, { rateLimit: "register", successStatus: 201 }),
  registerRoute(authForgot, { rateLimit: "forgotPassword" }),
  registerRoute(authReset, { rateLimit: "resetPassword" }),
  registerRoute(authLogout),
  registerRoute(authMe),

  // Account
  registerRoute(accountProfile),
  registerRoute(accountPassword, { rateLimit: "login" }),
  registerRoute(accountAddressesList),
  registerRoute(accountAddressesSave),
  registerRoute(accountAddressesDelete),
  registerRoute(accountBagGet),
  registerRoute(accountBagPut),

  // Catalog & storefront
  registerRoute(categoriesList),
  registerRoute(productsList),
  registerRoute(productsSearch, { rateLimit: "search" }),
  registerRoute(productsSuggest, { rateLimit: "search" }),
  registerRoute(productsBestSellers),
  registerRoute(productsByIds),
  registerRoute(productsBySkus),
  registerRoute(productsDetails),
  registerRoute(productsCreate, { successStatus: 201 }),
  registerRoute(productsUpdate),
  registerRoute(productsDelete),
  registerRoute(storefrontGet, { cacheControl: "no-store, max-age=0" }),
  registerRoute(commerceGet),

  // Orders
  registerRoute(ordersCreate, { rateLimit: "checkout", successStatus: 201, checkoutMetric: true }),
  registerRoute(promosQuote, { rateLimit: "promoQuote" }),
  registerRoute(ordersLookup, { rateLimit: "orderLookup" }),
  registerRoute(ordersList),
  registerRoute(ordersDetails),

  // Payments (Stripe webhooks arrive at /webhooks/stripe, handled before routing)
  registerRoute(paymentsConfig),
  registerRoute(paymentsCardSession, { rateLimit: "cardSession" }),
  registerRoute(paymentsStatus, { rateLimit: "paymentStatus" }),
  registerRoute(paymentsCardCancel, { rateLimit: "cardCancel" }),

  // Support chat (visitor token travels in X-Support-Token, set by the BFF)
  registerRoute(supportConfig),
  registerRoute(supportConversation, { rateLimit: "supportPoll" }),
  registerRoute(supportMessages, { rateLimit: "supportMessage" }),
  registerRoute(supportEnd, { rateLimit: "supportMessage" }),
  registerRoute(supportHandoff, { rateLimit: "supportMessage" }),
  registerRoute(supportSolved, { rateLimit: "supportMessage" }),
  registerRoute(supportContact, { rateLimit: "supportMessage" }),
  registerRoute(supportRating, { rateLimit: "supportMessage" }),
  registerRoute(supportRead, { rateLimit: "supportPoll" }),
  registerRoute(supportAttachmentsUpload, { rateLimit: "supportUpload", successStatus: 201, maxBodyBytes: SUPPORT_UPLOAD_BODY_BYTES }),
  registerRoute(supportAttachmentsGet, { rateLimit: "supportPoll" }),

  // Contact & newsletter
  registerRoute(contactCreate, { rateLimit: "contact", successStatus: 201 }),
  registerRoute(newsletterCreate, { rateLimit: "newsletter" }),

  // Shop uploads
  registerRoute(shopCustomLogo, { rateLimit: "customLogo", successStatus: 201, maxBodyBytes: CUSTOM_LOGO_BODY_BYTES }),

  // Admin
  registerRoute(adminAlerts),
  registerRoute(adminOrdersList),
  registerRoute(adminOrdersExport),
  registerRoute(adminOrdersSummary),
  registerRoute(adminOrdersUpdate),
  registerRoute(adminOrdersTracking),
  registerRoute(adminOrdersDelete),
  registerRoute(adminOrdersRefundsList),
  registerRoute(adminOrdersRefundsCreate, { successStatus: 201 }),
  registerRoute(adminPaymentsSettingsGet),
  registerRoute(adminPaymentsKeysSave),
  registerRoute(adminPaymentsTest),
  registerRoute(adminPaymentsWebhook),
  registerRoute(adminPaymentsMethods),
  registerRoute(adminProductsGet),
  registerRoute(adminCategoriesList),
  registerRoute(adminCategoriesCreate, { successStatus: 201 }),
  registerRoute(adminCategoriesUpdate),
  registerRoute(adminCategoriesDelete),
  registerRoute(adminContactList),
  registerRoute(adminContactUpdate),
  registerRoute(adminContactDelete),
  registerRoute(adminNewsletterList),
  registerRoute(adminNewsletterExport),
  registerRoute(adminNewsletterDelete),
  registerRoute(adminPromosList),
  registerRoute(adminPromosCreate, { successStatus: 201 }),
  registerRoute(adminPromosToggle),
  registerRoute(adminPromosUpdate),
  registerRoute(adminPromosDelete),
  registerRoute(adminStorefrontDraftGet),
  registerRoute(adminStorefrontDraftSave, { maxBodyBytes: STOREFRONT_BODY_BYTES }),
  registerRoute(adminStorefrontPublish),
  registerRoute(adminStorefrontDiscard),
  registerRoute(adminUploads, { rateLimit: "adminMedia", successStatus: 201, maxBodyBytes: ADMIN_UPLOAD_BODY_BYTES }),
  registerRoute(adminSupportInbox),
  registerRoute(adminSupportUnread),
  registerRoute(adminSupportConversationGet),
  registerRoute(adminSupportConversationRead),
  registerRoute(adminSupportConversationClaim),
  registerRoute(adminSupportConversationReply),
  registerRoute(adminSupportConversationStatus),
  registerRoute(adminSupportConversationUpload, { rateLimit: "adminMedia", maxBodyBytes: SUPPORT_UPLOAD_BODY_BYTES }),
  registerRoute(adminSupportAttachmentGet),
  registerRoute(adminSupportSettingsGet),
  registerRoute(adminSupportSettingsSave),
  registerRoute(adminSupportFaqList),
  registerRoute(adminSupportFaqSave),
  registerRoute(adminSupportFaqDelete),
  registerRoute(adminSupportUnmatched),
  registerRoute(adminSupportProvidersList),
  registerRoute(adminSupportProvidersSave),
  registerRoute(adminSupportProvidersDelete),
  registerRoute(adminSupportProvidersTest),
  registerRoute(adminSupportSavedRepliesList),
  registerRoute(adminSupportSavedRepliesAdd),
  registerRoute(adminSupportSavedRepliesDelete),
  registerRoute(adminUploadsHeroVideo, { rateLimit: "adminMedia", successStatus: 201, maxBodyBytes: ADMIN_UPLOAD_BODY_BYTES }),
];
