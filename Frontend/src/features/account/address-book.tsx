"use client";

import { useActionState, useEffect, useState } from "react";

import { type AccountFormState, deleteAddressAction, saveAddressAction } from "@/features/account/account-actions";
import { AccountField, FormError, SubmitButton } from "@/features/account/auth-forms";
import type { SavedAddress } from "@/lib/api/account";

function AddressForm({ address, onDone }: { address: SavedAddress | null; onDone: () => void }) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(saveAddressAction, {});
  useEffect(() => {
    if (state.ok) {
      onDone();
    }
  }, [state, onDone]);
  const field = state.fields ?? {};
  const typed = state.values;
  return (
    <form action={action} className="account-form account-address-form" noValidate>
      {address ? <input type="hidden" name="id" value={address.id} /> : null}
      <div className="account-form-grid">
        <AccountField label="Name for this address" error={field.label}>
          <input name="label" defaultValue={typed?.label ?? address?.label ?? "Home"} maxLength={40} className="auth-input" />
        </AccountField>
        <AccountField label="Recipient's full name" error={field.fullName}>
          <input name="fullName" autoComplete="name" defaultValue={typed?.fullName ?? address?.fullName ?? ""} className="auth-input" />
        </AccountField>
        <AccountField label="Phone" error={field.phone}>
          <input name="phone" type="tel" autoComplete="tel" defaultValue={typed?.phone ?? address?.phone ?? ""} className="auth-input" />
        </AccountField>
        <AccountField label="Street address" error={field.address}>
          <input
            name="address"
            autoComplete="street-address"
            defaultValue={typed?.address ?? address?.address ?? ""}
            className="auth-input"
          />
        </AccountField>
        <AccountField label="City" error={field.city}>
          <input name="city" autoComplete="address-level2" defaultValue={typed?.city ?? address?.city ?? ""} className="auth-input" />
        </AccountField>
        <AccountField label="Postal code" error={field.postalCode}>
          <input
            name="postalCode"
            autoComplete="postal-code"
            defaultValue={typed?.postalCode ?? address?.postalCode ?? ""}
            className="auth-input"
          />
        </AccountField>
      </div>
      <label className="account-check">
        <input type="checkbox" name="isDefault" defaultChecked={typed ? typed.isDefault === "on" : (address?.isDefault ?? false)} />
        Use this address at checkout
      </label>
      <FormError message={state.error} />
      <div className="account-bag-foot">
        <SubmitButton pending={pending}>{address ? "Save changes" : "Save address"}</SubmitButton>
        <button type="button" className="luxury-button-outline" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function AddressBook({ addresses }: { addresses: SavedAddress[] }) {
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(addresses.length === 0 ? "new" : null);
  const close = () => setEditing(null);
  return (
    <div className="account-stack">
      {addresses.length > 0 ? (
        <ul className="account-address-list">
          {addresses.map((address) => (
            <li key={address.id} className="account-address">
              <div className="account-card-head">
                <p className="account-address-label">
                  {address.label}
                  {address.isDefault ? <span className="account-status account-status--default">Default</span> : null}
                </p>
              </div>
              <p>{address.fullName}</p>
              <p>{address.address}</p>
              <p>
                {address.city} {address.postalCode}
              </p>
              <p className="account-order-meta">{address.phone}</p>
              <div className="account-address-actions">
                <button type="button" className="account-link" onClick={() => setEditing(address)}>
                  Edit
                </button>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={address.id} />
                  <button type="submit" className="account-link account-link--danger">
                    Delete
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {editing ? (
        <AddressForm key={editing === "new" ? "new" : editing.id} address={editing === "new" ? null : editing} onDone={close} />
      ) : (
        <div>
          <button type="button" className="luxury-button-outline" onClick={() => setEditing("new")}>
            Add an address
          </button>
        </div>
      )}
    </div>
  );
}
