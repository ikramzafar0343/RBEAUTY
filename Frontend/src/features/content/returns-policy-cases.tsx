import { SUPPORT_EMAIL } from "@/constants/site";
import { PolicySection as Section } from "@/features/content/policy-section";

/** Return & Refund Policy: special cases, delivery issues, rights and contact (sections 12–23). */
export function ReturnsSpecialCases() {
  return (
    <>
      <Section title="12. Customized and Made-to-Order Products">
        <p>
          Because customized barber kits, personalized capes, and made-to-order products are assembled or altered
          according to customer specifications, they are generally <strong>non-refundable and non-returnable</strong>.
        </p>
        <p>Customers are responsible for ensuring that all submitted:</p>
        <ul>
          <li>Clipper and trimmer models;</li>
          <li>Blade sizes and preferences;</li>
          <li>Tool and product selections;</li>
          <li>Barber or shop names;</li>
          <li>Cape or kit colors;</li>
          <li>Personalization details; and</li>
          <li>Other specifications</li>
        </ul>
        <p>are correct before production begins.</p>
        <p>
          This restriction does not apply where a custom item is defective, materially damaged upon delivery, or does
          not match the specifications accepted by RBEAUTY.
        </p>
      </Section>
      <Section title="13. Damaged Products">
        <p>If your order arrives damaged, please contact RBEAUTY as soon as reasonably possible after delivery.</p>
        <p>You may be asked to provide:</p>
        <ul>
          <li>Photographs of the product;</li>
          <li>Photographs of the packaging;</li>
          <li>Shipping label photographs;</li>
          <li>Video evidence where appropriate; and</li>
          <li>Your order number.</li>
        </ul>
        <p>Please retain the original packaging until the matter has been reviewed.</p>
        <p>
          Where the damage is verified, RBEAUTY may provide an appropriate remedy, including replacement, repair,
          refund, or another suitable solution.
        </p>
      </Section>
      <Section title="14. Defective Products">
        <p>
          If you believe a product has a manufacturing defect, contact us with your order number and clear details of
          the issue.
        </p>
        <p>
          Normal wear and tear, accidental damage, improper care, incorrect installation, improper fitting, misuse,
          neglect, unauthorized modification, or damage resulting from use outside the product&apos;s intended purpose
          will generally not be considered manufacturing defects.
        </p>
      </Section>
      <Section title="15. Incorrect Products">
        <p>
          If RBEAUTY sends you a product different from the item confirmed in your order, please contact us
          promptly.
        </p>
        <p>After verification, we will provide instructions for resolving the issue.</p>
        <p>
          Where RBEAUTY is responsible for sending the incorrect product, reasonable return shipping expenses may
          be covered by RBEAUTY in accordance with the return instructions provided.
        </p>
      </Section>
      <Section title="16. Compatibility and Selection">
        <p>
          Customers are responsible for reviewing available dimensions, voltage, blade compatibility, model information,
          and product specifications before placing an order.
        </p>
        <p>
          If the correct item was supplied but is unsuitable because the wrong model or variation was selected, it may
          still qualify for return within the 30-day period if all other return conditions are satisfied.
        </p>
        <p>
          In such circumstances, <strong>the customer is responsible for return shipping and any replacement shipping
          costs</strong>.
        </p>
      </Section>
      <Section title="17. Refused and Unclaimed Deliveries">
        <p>
          If a customer refuses delivery or fails to collect a shipment without prior authorization, any costs incurred
          for:
        </p>
        <ul>
          <li>Return shipping;</li>
          <li>Customs;</li>
          <li>Duties;</li>
          <li>Courier handling;</li>
          <li>Storage; or</li>
          <li>Redelivery</li>
        </ul>
        <p>may be deducted from any available refund where permitted by law.</p>
      </Section>
      <Section title="18. International Returns">
        <p>
          Customers returning products internationally are responsible for correctly declaring the shipment as a{" "}
          <strong>returned product</strong>, where permitted, and complying with applicable customs requirements.
        </p>
        <p>
          RBEAUTY is not responsible for additional customs duties, taxes, brokerage fees, or charges caused by
          incorrect return documentation.
        </p>
        <p>International customers are responsible for return shipping costs unless RBEAUTY confirms otherwise.</p>
      </Section>
      <Section title="19. Lost Return Shipments">
        <p>
          The customer remains responsible for the returned product until it is successfully delivered to the designated
          return address.
        </p>
        <p>For this reason, we recommend:</p>
        <ul>
          <li>Tracking;</li>
          <li>Delivery confirmation; and</li>
          <li>Shipping insurance where appropriate.</li>
        </ul>
        <p>Refunds cannot normally be processed for returned products that never reach us.</p>
      </Section>
      <Section title="20. Promotional and Sale Items">
        <p>
          Unless specifically marked as <strong>Final Sale</strong>, eligible promotional or sale products may be
          returned under the same 30-day return conditions.
        </p>
        <p>
          Items clearly identified as Final Sale may not be returned for change-of-mind reasons, subject to applicable
          consumer protection laws.
        </p>
      </Section>
      <Section title="21. Refund Method">
        <p>Approved refunds will generally be issued using the original payment method.</p>
        <p>
          If the original payment method cannot reasonably be used, RBEAUTY may arrange another appropriate refund
          method.
        </p>
      </Section>
      <Section title="22. Consumer Rights">
        <p>
          This Return &amp; Refund Policy does not limit any mandatory legal rights available to customers under
          applicable consumer protection laws.
        </p>
        <p>
          Where applicable law provides customers with additional cancellation, refund, replacement, or warranty rights,
          those mandatory rights will continue to apply.
        </p>
      </Section>
      <Section title="23. Contact Us">
        <p>
          To request a return or ask a question regarding a refund, exchange, damaged item, defective product, or
          incorrect shipment, please email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="info-page-link">
            {SUPPORT_EMAIL}
          </a>{" "}
          or use the customer service information provided in our online store.
        </p>
        <p>
          Please include your <strong>order number</strong> in your message so that your request can be reviewed
          efficiently.
        </p>
      </Section>
    </>
  );
}
