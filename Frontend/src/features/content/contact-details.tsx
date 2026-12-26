import { IconEnvelope, IconMap, IconPhone } from "@/components/icons/icons";
import { formatSupportPhoneDisplay, SUPPORT_EMAIL, supportPhoneE164, supportWhatsAppUrlFromPhone } from "@/constants/site";

/** Shop contact rows; phone and address are edited under Online Store → Footer & contact. */
export function ContactDetails({ phone, address }: { phone: string; address: string }) {
  const phoneE164 = supportPhoneE164(phone);
  const whatsAppHref = supportWhatsAppUrlFromPhone(phone);
  return (
    <ul className="info-page-contact-list">
      {address ? (
        <li className="info-page-contact-item">
          <IconMap className="info-page-contact-icon" />
          <div>
            <p className="info-page-contact-label">Address</p>
            <address className="info-page-contact-value info-page-contact-address">{address}</address>
          </div>
        </li>
      ) : null}
      {phoneE164 && whatsAppHref ? (
        <li className="info-page-contact-item">
          <IconPhone className="info-page-contact-icon" />
          <div>
            <p className="info-page-contact-label">Call / WhatsApp</p>
            <p className="info-page-contact-value">
              <a href={`tel:${phoneE164}`} className="info-page-link">
                {formatSupportPhoneDisplay(phone)}
              </a>
              {" · "}
              <a href={whatsAppHref} target="_blank" rel="noreferrer" className="info-page-link">
                WhatsApp
              </a>
            </p>
          </div>
        </li>
      ) : null}
      <li className="info-page-contact-item">
        <IconEnvelope className="info-page-contact-icon" />
        <div>
          <p className="info-page-contact-label">Sales email</p>
          <p className="info-page-contact-value">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="info-page-link">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </li>
    </ul>
  );
}
