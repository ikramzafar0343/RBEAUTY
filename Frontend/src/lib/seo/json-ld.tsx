/**
 * Structured data rendered as an inert `application/ld+json` script (not executed, so the
 * nonce CSP does not apply). `<` is escaped so content can never close the script element.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
