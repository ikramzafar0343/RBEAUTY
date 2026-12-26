"use client";

import { type FormEvent, useRef, useState, useTransition } from "react";

import { AddressFields, PhoneField } from "@/components/forms/delivery-fields";
import { TextField } from "@/components/forms/text-field";
import { useFocusFirstError } from "@/components/forms/use-focus-first-error";
import { formatCityLine } from "@/constants/address";
import { type AccountFormState, deleteAddressAction, saveAddressAction } from "@/features/account/account-actions";
import { FormError, SubmitButton } from "@/features/account/auth-forms";
import { actionFailureMessage } from "@/lib/action-failure";
import type { SavedAddress } from "@/lib/api/account";

function AddressForm({ address, onDone }: { address: SavedAddress | null; onDone: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<AccountFormState>({});
  const [pending, startTransition] = useTransition();
  useFocusFirstError(formRef, state);
  const errors = state.fields ?? {};

  // Submitted by hand, not with `action`: React would clear what was typed when a field is refused.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await saveAddressAction({}, formData);
        if (result.ok) {
          onDone();
          return;
        }
        setState(result);
      } catch (error) {
        setState({ error: actionFailureMessage(error, "We could not save this address. Check your connection and try again.") });
      }
    });
  };

  return (
    <form ref={formRef} method="post" onSubmit={submit} className="account-form account-address-form" noValidate>
      {address ? <input type="hidden" name="id" value={address.id} /> : null}
      <div className="account-form-grid">
        <TextField
          theme="account"
          label="Name for this address"
          name="label"
          error={errors.label}
          defaultValue={address?.label ?? "Home"}
          maxLength={40}
          wide
        />
        <TextField
          theme="account"
          label="Recipient's full name"
          name="fullName"
          error={errors.fullName}
          autoComplete="name"
          required
          maxLength={120}
          defaultValue={address?.fullName ?? ""}
        />
        <PhoneField theme="account" values={address ?? undefined} errors={errors} />
        <AddressFields theme="account" values={address ?? undefined} errors={errors} />
      </div>
      <label className="account-check">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault ?? false} />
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
              {address.address2 ? <p>{address.address2}</p> : null}
              <p>{formatCityLine(address)}</p>
              {address.state ? null : <p className="account-field-error">Add the state before using this address.</p>}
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
