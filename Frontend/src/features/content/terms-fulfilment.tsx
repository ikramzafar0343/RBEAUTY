import { PolicySection as Section } from "@/features/content/policy-section";

/** Terms & Conditions: shipping, risk, returns, cancellations, care (sections 11–18). */
export function TermsFulfilment() {
  return (
    <>
      <Section title="11. Shipping and Delivery">
        <p>
          Estimated shipping and delivery times provided on the website are estimates only and are not guaranteed unless
          expressly stated otherwise.
        </p>
        <p>Delivery times may be affected by circumstances outside our reasonable control, including:</p>
        <ul>
          <li>Customs clearance;</li>
          <li>Courier delays;</li>
          <li>Weather;</li>
          <li>Public holidays;</li>
          <li>Transportation disruptions;</li>
          <li>Incorrect addresses;</li>
          <li>Import restrictions;</li>
          <li>Remote delivery locations; or</li>
          <li>Other events beyond our control.</li>
        </ul>
        <p>RBEAUTY will make reasonable efforts to process and dispatch orders promptly.</p>
      </Section>
      <Section title="12. Shipping Address">
        <p>Customers are responsible for providing a complete and accurate shipping address.</p>
        <p>
          RBEAUTY is not responsible for delivery delays, losses, additional charges, or failed deliveries
          resulting from an incorrect or incomplete address supplied by the customer.
        </p>
        <p>Where possible, customers should contact us immediately if an address correction is required.</p>
        <p>Address changes cannot be guaranteed after an order has been dispatched.</p>
      </Section>
      <Section title="13. Risk of Loss">
        <p>
          Responsibility for the shipment may transfer in accordance with the applicable courier arrangements and local
          law.
        </p>
        <p>
          Customers should inspect delivered packages promptly and notify us if there is visible transit damage or if an
          item is missing.
        </p>
      </Section>
      <Section title="14. Returns and Refunds">
        <p>
          Returns are governed by our separate <strong>Return &amp; Refund Policy</strong>.
        </p>
        <p>
          Eligible products may generally be returned within <strong>30 days</strong> in accordance with that policy.
        </p>
        <p>
          Unless the return results from our error or a verified defective or incorrect item,{" "}
          <strong>the customer is responsible for all return shipping costs and related return expenses</strong>.
        </p>
      </Section>
      <Section title="15. Customized and Personalized Products">
        <p>
          Products prepared specifically for a customer, including kits assembled to selected blade preferences,
          personalized capes or kit pieces, engraved tools, specially sourced items, or modified products, may not be
          eligible for return or exchange unless they arrive defective, damaged, or materially different from the
          confirmed order.
        </p>
        <p>Customers should carefully review all custom specifications before approving an order.</p>
      </Section>
      <Section title="16. Cancellations">
        <p>If you wish to cancel an order, contact us as soon as possible.</p>
        <p>
          Cancellation is not guaranteed once an order has entered production, processing, personalization, packing, or
          shipment.
        </p>
        <p>Customized or made-to-order products may become non-cancellable once production has begun.</p>
      </Section>
      <Section title="17. Incorrect or Damaged Products">
        <p>
          If you receive a product that is materially damaged, defective, or different from the item ordered, contact
          RBEAUTY promptly and provide:
        </p>
        <ul>
          <li>Your order number;</li>
          <li>A description of the issue;</li>
          <li>Clear photographs or videos where appropriate; and</li>
          <li>Any other information reasonably requested to assess the claim.</li>
        </ul>
        <p>
          We may provide an appropriate remedy depending on the circumstances, including replacement, repair, refund, or
          another suitable resolution.
        </p>
      </Section>
      <Section title="18. Product Use and Care">
        <p>
          Customers are responsible for selecting products that are appropriate for their intended use and compatible
          with their tools, blades, guards, power supply, and station setup.
        </p>
        <p>Products should be:</p>
        <ul>
          <li>Chosen using the model, dimensions, voltage, and compatibility information provided;</li>
          <li>Cleaned, lubricated, charged, stored, or maintained according to the product instructions;</li>
          <li>Inspected on delivery; and</li>
          <li>Used only for their intended barbering, grooming, or styling purpose.</li>
        </ul>
        <p>
          Contact RBEAUTY if you are unsure about compatibility, specifications, or care before ordering.
        </p>
        <p>
          RBEAUTY is not responsible for damage resulting from misuse, improper care, unauthorized modification, normal
          wear and tear, or use contrary to product care instructions.
        </p>
      </Section>
    </>
  );
}
