import { PolicySection as Section } from "@/features/content/policy-section";
import { TermsFulfilment } from "@/features/content/terms-fulfilment";
import { TermsLegal } from "@/features/content/terms-legal";

/** Terms & Conditions: general, products, pricing, orders and payment (sections 1–10). */
export function TermsAndConditionsCopy() {
  return (
    <>
      <p>
        Welcome to <strong>RBEAUTY</strong>. These Terms &amp; Conditions govern your access to and use of our
        website and any purchases made through our online barber supply store.
      </p>
      <p>
        By accessing our website, placing an order, or using any of our services, you agree to be bound by these Terms
        &amp; Conditions. Please read them carefully before making a purchase.
      </p>
      <Section title="1. General">
        <p>
          RBEAUTY operates an online store offering barber products, including clippers and trimmers, shears and
          scissors, styling products, tools and accessories, curated barber kits, and related supplies.
        </p>
        <p>
          We reserve the right to update, modify, suspend, or discontinue any part of the website, products, pricing,
          policies, or services at any time without prior notice.
        </p>
        <p>
          Your continued use of the website following any changes constitutes acceptance of the updated Terms &amp;
          Conditions.
        </p>
      </Section>
      <Section title="2. Eligibility">
        <p>By using this website and placing an order, you confirm that:</p>
        <ul>
          <li>You are legally capable of entering into a binding agreement.</li>
          <li>The information you provide is accurate, complete, and current.</li>
          <li>You are authorized to use the payment method provided for your purchase.</li>
        </ul>
        <p>
          If you are purchasing on behalf of a business or organization, you confirm that you have authority to bind
          that organization to these Terms &amp; Conditions.
        </p>
      </Section>
      <Section title="3. Product Information">
        <p>
          We make every reasonable effort to ensure that product descriptions, specifications, measurements, materials,
          colors, photographs, and other information displayed on our website are accurate.
        </p>
        <p>
          However, because materials, finishes, packaging, and product batches can vary slightly, small differences may
          appear in:
        </p>
        <ul>
          <li>Colour</li>
          <li>Texture or material</li>
          <li>Dimensions or weight</li>
          <li>Blade, guard, or accessory appearance</li>
          <li>Finish</li>
          <li>Styling product consistency or fragrance</li>
          <li>Packaging or hardware appearance</li>
        </ul>
        <p>may occur and are not necessarily considered defects.</p>
        <p>Colours may also appear differently depending on your device, display settings, lighting, and photography.</p>
      </Section>
      <Section title="4. Made-to-Order and Limited Runs">
        <p>Certain RBEAUTY tools, accessories, kits, and styling products may be produced in limited quantities or batches.</p>
        <p>
          Small variations between individual tools, accessories, kit contents, or product batches do not affect product
          quality when they remain within reasonable commercial tolerances.
        </p>
        <p>
          Such reasonable variations are not considered manufacturing defects unless they materially affect product
          performance, compatibility, safety, or intended use.
        </p>
      </Section>
      <Section title="5. Product Availability">
        <p>All products are subject to availability.</p>
        <p>
          Adding an item to your cart does not guarantee that the product will remain available until your order has
          been successfully processed.
        </p>
        <p>If an ordered product becomes unavailable after payment has been received, we may:</p>
        <ul>
          <li>Offer an alternative product;</li>
          <li>Offer a replacement;</li>
          <li>Provide store credit; or</li>
          <li>Issue a refund for the unavailable item.</li>
        </ul>
      </Section>
      <Section title="6. Pricing">
        <p>All prices displayed on the website are shown in the currency indicated at checkout.</p>
        <p>Prices may change without prior notice.</p>
        <p>
          The price applicable to your order will generally be the price displayed at the time the order is successfully
          placed.
        </p>
        <p>We reserve the right to correct pricing errors, typographical mistakes, or incorrect product information.</p>
        <p>
          If a material pricing error occurs after an order is placed, we may contact you before processing or shipping
          the order.
        </p>
      </Section>
      <Section title="7. Taxes, Duties and Import Charges">
        <p>
          International orders may be subject to customs duties, import taxes, brokerage charges, VAT, GST, or other
          government fees imposed by the destination country.
        </p>
        <p>
          Unless expressly stated otherwise at checkout, these charges are not included in the product price or shipping
          cost.
        </p>
        <p>
          The customer is responsible for paying any applicable customs duties, import taxes, clearance fees, or similar
          charges imposed by the destination country.
        </p>
        <p>RBEAUTY is not responsible for delays caused by customs authorities.</p>
      </Section>
      <Section title="8. Orders">
        <p>When you place an order, you agree to provide accurate:</p>
        <ul>
          <li>Name</li>
          <li>Billing information</li>
          <li>Shipping address</li>
          <li>Contact information</li>
          <li>Payment information</li>
        </ul>
        <p>
          We reserve the right to accept, decline, cancel, or limit an order where reasonably necessary, including in
          cases involving:
        </p>
        <ul>
          <li>Suspected fraud;</li>
          <li>Payment authorization issues;</li>
          <li>Incorrect pricing;</li>
          <li>Product unavailability;</li>
          <li>Shipping restrictions;</li>
          <li>Incorrect customer information; or</li>
          <li>Unusual order activity.</li>
        </ul>
        <p>
          If we cancel an order after receiving payment, any amount properly due to you will be refunded through the
          applicable payment method where possible.
        </p>
      </Section>
      <Section title="9. Order Confirmation">
        <p>An automated order confirmation does not necessarily constitute final acceptance of an order.</p>
        <p>
          An order may remain subject to payment verification, inventory confirmation, fraud screening, and shipping
          eligibility.
        </p>
      </Section>
      <Section title="10. Payment">
        <p>
          Customers must pay the full amount shown during checkout using one of the payment methods made available on
          the website.
        </p>
        <p>
          By submitting payment details, you represent that you are authorized to use the selected payment method.
        </p>
        <p>
          RBEAUTY is not responsible for charges imposed by your bank, payment provider, credit card issuer, or
          currency conversion provider.
        </p>
      </Section>
      <TermsFulfilment />
      <TermsLegal />
    </>
  );
}
