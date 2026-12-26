/** The store delivers inside the United States only (50 states and the District of Columbia). */
export const US_STATES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska",
  NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina",
  ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
} as const;

export type UsStateCode = keyof typeof US_STATES;

export const DELIVERY_COUNTRY = "United States";

export const US_STATE_CODES = Object.keys(US_STATES) as [UsStateCode, ...UsStateCode[]];

export type AddressParts = {
  readonly address: string;
  /** Apartment, suite or unit. */
  readonly address2?: string | null | undefined;
  readonly city: string;
  /** Missing on orders placed before the store collected it. */
  readonly state?: string | null | undefined;
  readonly postalCode: string;
};

/** The last address line, e.g. "Chicago, IL 60612". */
export function formatCityLine(parts: Pick<AddressParts, "city" | "state" | "postalCode">): string {
  const region = [parts.state, parts.postalCode].filter(Boolean).join(" ");
  return [parts.city, region].filter(Boolean).join(", ");
}

/** One line, e.g. "1600 W Madison St, Apt 4, Chicago, IL 60612". */
export function formatAddress(parts: AddressParts): string {
  return [parts.address, parts.address2, formatCityLine(parts)].filter(Boolean).join(", ");
}

const PHONE_EXTENSION = /\s*(?:,|;)?\s*(?:extension|ext\.?|x|#)\s*(\d{1,6})$/i;

/** US number as "+1 301-555-0123", with " ext. 12" when there is an extension; null when it is not a US number. */
export function normalizeUsPhone(value: string): string | null {
  const trimmed = value.trim();
  const extension = PHONE_EXTENSION.exec(trimmed)?.[1];
  const main = trimmed.replace(PHONE_EXTENSION, "");
  const match = /^1?([2-9]\d{2})([2-9]\d{2})(\d{4})$/.exec(main.replace(/\D/g, ""));
  if (!match || !/^[\d\s().+-]+$/.test(main)) {
    return null;
  }
  return `+1 ${match[1]}-${match[2]}-${match[3]}${extension ? ` ext. ${extension}` : ""}`;
}
