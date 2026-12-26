import { controlProps, FieldShell, FORM_THEMES, type FormTheme, TextField } from "@/components/forms/text-field";
import { DELIVERY_COUNTRY, US_STATE_CODES, US_STATES } from "@/constants/address";

export type DeliveryFieldName = "fullName" | "phone" | "address" | "address2" | "city" | "state" | "postalCode";

type Values = Partial<Record<DeliveryFieldName, string | null>> | undefined;
type Errors = Partial<Record<string, string>>;

export function PhoneField({ theme, values, errors }: { theme: FormTheme; values: Values; errors: Errors }) {
  return (
    <TextField
      theme={theme}
      label="Phone"
      name="phone"
      error={errors.phone}
      type="tel"
      autoComplete="tel"
      required
      maxLength={40}
      defaultValue={values?.phone ?? ""}
      placeholder="301-555-0123"
    />
  );
}

/** US delivery address: used at checkout and in the account's address book. */
export function AddressFields({ theme, values, errors }: { theme: FormTheme; values: Values; errors: Errors }) {
  const state = { theme, name: "state", label: "State", error: errors.state };
  return (
    <>
      <TextField
        theme={theme}
        label="Street address or PO box"
        name="address"
        error={errors.address}
        wide
        autoComplete="address-line1"
        required
        maxLength={300}
        defaultValue={values?.address ?? ""}
        placeholder="1600 W Madison St"
      />
      <TextField
        theme={theme}
        label="Apartment, suite or unit (optional)"
        name="address2"
        error={errors.address2}
        wide
        autoComplete="address-line2"
        maxLength={100}
        defaultValue={values?.address2 ?? ""}
        placeholder="Apt 4"
      />
      <TextField
        theme={theme}
        label="City"
        name="city"
        error={errors.city}
        autoComplete="address-level2"
        required
        maxLength={80}
        defaultValue={values?.city ?? ""}
        placeholder="Chicago"
      />
      <FieldShell {...state}>
        <select {...controlProps(state)} autoComplete="address-level1" required defaultValue={values?.state ?? ""}>
          <option value="">Choose a state</option>
          {US_STATE_CODES.map((code) => (
            <option key={code} value={code}>
              {US_STATES[code]}
            </option>
          ))}
        </select>
      </FieldShell>
      <TextField
        theme={theme}
        label="ZIP code"
        name="postalCode"
        error={errors.postalCode}
        // Not a numeric keypad: ZIP+4 needs the "-" key.
        inputMode="text"
        autoComplete="postal-code"
        required
        maxLength={10}
        defaultValue={values?.postalCode ?? ""}
        placeholder="60612"
      />
      <p className={`${FORM_THEMES[theme].field} form-country`}>
        <span className={FORM_THEMES[theme].label}>Country</span>
        {DELIVERY_COUNTRY}
      </p>
    </>
  );
}
