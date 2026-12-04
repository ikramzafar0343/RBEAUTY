import { SUPPORT_EMAIL } from "@/constants/site";
import { PolicySection as Section } from "@/features/content/policy-section";

/** Terms & Conditions: IP, permitted use, liability, law and contact (sections 19–29). */
export function TermsLegal() {
  return (
    <>
      <Section title="19. Intellectual Property">
        <p>All content appearing in the RBEAUTY online store, including but not limited to:</p>
        <ul>
          <li>Logos;</li>
          <li>Product photographs;</li>
          <li>Graphics;</li>
          <li>Videos;</li>
          <li>Website designs;</li>
          <li>Product descriptions;</li>
          <li>Written content;</li>
          <li>Branding;</li>
          <li>Icons;</li>
          <li>Artwork; and</li>
          <li>Other original materials</li>
        </ul>
        <p>
          is owned by or licensed to RBEAUTY and may be protected by copyright, trademark, and other intellectual
          property laws.
        </p>
        <p>
          You may not reproduce, distribute, copy, modify, republish, sell, commercially exploit, or create derivative
          works from our content without prior written permission.
        </p>
      </Section>
      <Section title="20. Prohibited Use">
        <p>You may not use our website:</p>
        <ul>
          <li>For unlawful purposes;</li>
          <li>To commit fraud;</li>
          <li>To interfere with website security;</li>
          <li>To distribute malicious code;</li>
          <li>To obtain unauthorized access to systems or accounts;</li>
          <li>To scrape or extract website content in violation of applicable law;</li>
          <li>To infringe intellectual property rights; or</li>
          <li>To misuse our brand, images, or product information.</li>
        </ul>
        <p>We reserve the right to restrict or terminate access where misuse is identified.</p>
      </Section>
      <Section title="21. Third-Party Services">
        <p>Our website may use third-party services including:</p>
        <ul>
          <li>Payment processors;</li>
          <li>Shipping carriers;</li>
          <li>Analytics providers;</li>
          <li>Hosting providers;</li>
          <li>Marketing platforms; and</li>
          <li>Other technology providers.</li>
        </ul>
        <p>
          We are not responsible for the independent actions, policies, availability, or content of third-party
          providers except where required by applicable law.
        </p>
      </Section>
      <Section title="22. Website Availability">
        <p>
          We aim to keep the RBEAUTY online store available and functioning correctly, but uninterrupted or error-free
          access cannot be guaranteed.
        </p>
        <p>The website may occasionally be unavailable due to:</p>
        <ul>
          <li>Maintenance;</li>
          <li>Updates;</li>
          <li>Technical problems;</li>
          <li>Hosting interruptions;</li>
          <li>Security issues; or</li>
          <li>Circumstances outside our control.</li>
        </ul>
      </Section>
      <Section title="23. Limitation of Liability">
        <p>
          To the maximum extent permitted by applicable law, RBEAUTY will not be liable for indirect, incidental,
          special, consequential, or punitive damages arising from the use of our website, products, or services.
        </p>
        <p>
          Nothing in these Terms &amp; Conditions excludes or limits any rights or liabilities that cannot legally be
          excluded under applicable consumer protection law.
        </p>
      </Section>
      <Section title="24. Indemnification">
        <p>
          To the extent permitted by law, you agree to indemnify and hold RBEAUTY harmless from claims,
          liabilities, losses, damages, and reasonable expenses resulting from your unlawful use of the website, breach
          of these Terms &amp; Conditions, or infringement of another party&apos;s rights.
        </p>
      </Section>
      <Section title="25. Privacy">
        <p>
          Personal information submitted through the RBEAUTY online store is handled in accordance with our Privacy
          Policy and applicable data protection requirements.
        </p>
        <p>
          Customers should review the Privacy Policy to understand how personal information may be collected, used,
          stored, and disclosed.
        </p>
      </Section>
      <Section title="26. Consumer Rights">
        <p>
          Nothing in these Terms &amp; Conditions is intended to remove or restrict any mandatory consumer rights
          available to you under applicable law.
        </p>
        <p>
          Where local consumer law provides rights that conflict with any provision of these Terms &amp; Conditions, the
          mandatory legal rights will apply.
        </p>
      </Section>
      <Section title="27. Governing Law">
        <p>
          These Terms &amp; Conditions shall be governed by the laws applicable to RBEAUTY&apos;s operating
          entity, subject to any mandatory consumer protection rights that apply in the customer&apos;s jurisdiction.
        </p>
        <p>
          Any dispute shall be handled by the competent courts or dispute-resolution authorities having jurisdiction
          under applicable law.
        </p>
      </Section>
      <Section title="28. Changes to These Terms">
        <p>RBEAUTY may revise these Terms &amp; Conditions periodically.</p>
        <p>
          The latest version will be published in the RBEAUTY online store together with the applicable &quot;Last
          Updated&quot; date.
        </p>
      </Section>
      <Section title="29. Contact Us">
        <p>
          For questions regarding these Terms &amp; Conditions, orders, products, or customer service matters, please
          email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="info-page-link">
            {SUPPORT_EMAIL}
          </a>{" "}
          or use the contact information provided in the RBEAUTY online store.
        </p>
      </Section>
    </>
  );
}
