"use client";

import { useState, useTransition } from "react";

import { IconBag, IconHeart, IconMinus, IconPlus, IconShield, IconTruck } from "@/components/icons/icons";
import { choiceStock, isCustomSize, optionLabel, variantCombinations } from "@/constants/catalog";
import { formatMoney } from "@/constants/storefront";
import { buyNowAction } from "@/features/cart/actions";
import { AddToBagForm } from "@/features/catalog/add-to-bag-form";
import { CustomSizePanel } from "@/features/catalog/custom-size-panel";
import { colorForSize, optionAvailability } from "@/features/catalog/option-availability";
import { showProductImage } from "@/features/catalog/product-view-events";
import { ShareProduct } from "@/features/catalog/share-product";
import { SizeGuide } from "@/features/catalog/size-guide";
import { toggleWishlistAction } from "@/features/wishlist/actions";
import { actionFailureMessage } from "@/lib/action-failure";
import { notifyToast } from "@/lib/bag-events";
import { uploadCustomLogo } from "@/lib/upload-client";
import type { LineCustomization } from "@/schemas/order";
import type { ProductVariant } from "@/types/product";

export type ProductBuyModel = {
  id: string;
  title: string;
  sku: string;
  category: string;
  intro: string;
  price: number;
  originalPrice?: number | null;
  sizes: string[];
  colors: Array<{ name: string; hex: string; imageUrl: string | null }>;
  wished: boolean;
  stock: number;
  /** Stock per size/colour; empty when the product keeps one number. */
  variants: ProductVariant[];
};

export function ProductBuyBox({ product, payment, currency = "USD" }: { product: ProductBuyModel; payment: string; currency?: string }) {
  const first = variantCombinations(product).find((choice) => choiceStock(product, choice) > 0);
  const [size, setSize] = useState(first?.size ?? product.sizes[0] ?? "");
  const [color, setColor] = useState(first?.color ?? product.colors[0]?.name ?? "");
  const [switched, setSwitched] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [customName, setCustomName] = useState("");
  const [customColor, setCustomColor] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null);
  const [customLogoLabel, setCustomLogoLabel] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hasSale = Boolean(product.originalPrice && product.originalPrice > product.price);
  const stock = choiceStock(product, { size, color });
  const soldOut = stock < 1;
  const maxQty = Math.max(1, Math.min(20, stock));
  const lowStock = stock > 0 && stock <= 8;
  // A size is off when no colour of it is left; a colour is off when it is sold out in the chosen size.
  const availability = optionAvailability(product, size);
  const selectedColor = product.colors.find((item) => item.name === color);
  const customSelected = isCustomSize(size);
  const customReady = !customSelected || customName.trim().length > 0;
  const actionsDisabled = soldOut || !customReady || logoUploading;
  const customization: LineCustomization | null =
    customSelected && customName.trim()
      ? {
          name: customName.trim(),
          logoUrl: customLogoUrl,
          color: /^#[0-9A-Fa-f]{6}$/.test(customColor.trim()) ? customColor.trim() : null,
          notes: customNotes.trim() || null,
        }
      : null;

  function choose(next: { size: string; color: string }, note: string | null) {
    setSize(next.size);
    setColor(next.color);
    setSwitched(note);
    setQuantity((value) => Math.max(1, Math.min(value, choiceStock(product, next), 20)));
    const image = next.color === color ? null : product.colors.find((item) => item.name === next.color)?.imageUrl;
    if (image) {
      showProductImage(image);
    }
  }

  function chooseSize(value: string) {
    const other = colorForSize(product, value, color);
    choose({ size: value, color: other }, other === color ? null : `${color} is sold out in ${value}, so ${other} is selected.`);
  }

  async function handleLogoFile(file: File | null) {
    if (!file) {
      setCustomLogoUrl(null);
      setCustomLogoLabel(null);
      setLogoError(null);
      return;
    }
    setLogoUploading(true);
    setLogoError(null);
    const result = await uploadCustomLogo(file);
    setLogoUploading(false);
    if (result.error || !result.url) {
      setLogoError(result.error ?? "Unable to upload logo.");
      notifyToast(result.error ?? "Unable to upload logo.", "error");
      return;
    }
    setCustomLogoUrl(result.url);
    setCustomLogoLabel(file.name);
  }

  return (
    <div className="product-info">
      <div className="product-info-head">
        {product.category ? <p className="product-eyebrow">{product.category}</p> : null}
        <h1 className="product-title">{product.title}</h1>
        {product.intro ? <p className="product-lead">{product.intro}</p> : null}
        <p className="product-price-row">
          {hasSale && product.originalPrice ? (
            <span className="product-price-original">{formatMoney(product.originalPrice, currency)}</span>
          ) : null}
          <span className="product-price">{formatMoney(product.price, currency)}</span>
        </p>
        <p className="product-sku">{product.sku}</p>
        {soldOut ? <p className="product-stock product-stock--out">Out of stock</p> : null}
        {lowStock ? (
          <p className="product-stock">
            Only {stock} left{product.variants.length > 0 ? ` in ${optionLabel({ size, color })}` : ""}
          </p>
        ) : null}
      </div>
      {product.sizes.length > 0 ? (
        <div className="product-option">
          <span className="product-option-label" id="product-size-label">Size</span>
          <div className="product-size-list" role="group" aria-labelledby="product-size-label">
            {product.sizes.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={size === value}
                disabled={availability.soldOutSizes.includes(value)}
                onClick={() => chooseSize(value)}
                className={`product-size-btn ${size === value ? "product-size-btn-active" : "product-size-btn-inactive"}`}
              >
                {value}
              </button>
            ))}
          </div>
          {customSelected ? (
            <CustomSizePanel
              name={customName}
              color={customColor}
              notes={customNotes}
              logoUrl={customLogoUrl}
              logoLabel={customLogoLabel}
              uploading={logoUploading}
              error={logoError}
              onNameChange={setCustomName}
              onColorChange={setCustomColor}
              onNotesChange={setCustomNotes}
              onLogoFile={(file) => {
                void handleLogoFile(file);
              }}
              onClearLogo={() => {
                setCustomLogoUrl(null);
                setCustomLogoLabel(null);
                setLogoError(null);
              }}
            />
          ) : null}
        </div>
      ) : null}
      {product.colors.length > 0 ? (
        <div className="product-option">
          <span className="product-option-label" id="product-shade-label">Shade</span>
          <div className="product-size-list" role="group" aria-labelledby="product-shade-label">
            {product.colors.map((item) => (
              <button
                key={item.name}
                type="button"
                aria-pressed={color === item.name}
                disabled={availability.soldOutColors.includes(item.name)}
                onClick={() => choose({ size, color: item.name }, null)}
                className={`product-size-btn product-color-btn ${color === item.name ? "product-size-btn-active" : "product-size-btn-inactive"}`}
              >
                <span aria-hidden="true" className="product-color-dot" style={{ backgroundColor: item.hex }} />
                {item.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {availability.note ? <p className="product-option-note">{availability.note}</p> : null}
      <p className="product-option-note" role="status">
        {switched}
      </p>
      <SizeGuide sizes={product.sizes} />
      <div className="product-option">
        <span className="product-option-label">Quantity</span>
        <div className="product-qty">
          <button
            type="button"
            className="product-qty-btn"
            aria-label="Decrease quantity"
            disabled={soldOut}
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
          >
            <IconMinus />
          </button>
          <span className="product-qty-value" aria-live="polite">{quantity}</span>
          <button
            type="button"
            className="product-qty-btn"
            aria-label="Increase quantity"
            disabled={soldOut || quantity >= maxQty}
            onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}
          >
            <IconPlus />
          </button>
        </div>
      </div>
      {customSelected && !customReady ? (
        <p className="product-custom-error" role="status">
          Enter a name or initials to add this custom size.
        </p>
      ) : null}
      <div className="product-actions">
        <AddToBagForm
          productId={product.id}
          quantity={quantity}
          size={size}
          color={color}
          colorHex={selectedColor?.hex}
          customization={customization}
          disabled={actionsDisabled}
        >
          <button type="submit" className="product-btn-cart" disabled={actionsDisabled}>
            <IconBag />
            {soldOut ? "Out Of Stock" : "Add To Cart"}
          </button>
        </AddToBagForm>
        <form
          action={(formData) => {
            startTransition(async () => {
              try {
                const result = await buyNowAction(formData);
                if (result?.error) {
                  notifyToast(result.error, "error");
                }
              } catch (error) {
                notifyToast(actionFailureMessage(error, "We could not add this to your bag. Check your connection and try again."), "error");
              }
            });
          }}
        >
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="quantity" value={quantity} />
          {size ? <input type="hidden" name="size" value={size} /> : null}
          {color ? <input type="hidden" name="color" value={color} /> : null}
          {selectedColor ? <input type="hidden" name="colorHex" value={selectedColor.hex} /> : null}
          {customization ? <input type="hidden" name="customization" value={JSON.stringify(customization)} /> : null}
          <button type="submit" className="product-btn-buy" disabled={actionsDisabled || pending}>
            Buy It Now
          </button>
        </form>
        <form action={toggleWishlistAction}>
          <input type="hidden" name="productId" value={product.id} />
          <button type="submit" className="product-wishlist-btn">
            <IconHeart />
            {product.wished ? "Saved to Wishlist" : "Add to Wishlist"}
          </button>
        </form>
        <ShareProduct title={product.title} />
      </div>
      <div className="product-trust-row">
        <div className="product-trust-item">
          <IconTruck />
          Delivery across the US
        </div>
        <div className="product-trust-item">
          <IconShield />
          30-day returns
        </div>
        <div className="product-trust-item">
          <IconBag />
          {payment}
        </div>
      </div>
    </div>
  );
}
