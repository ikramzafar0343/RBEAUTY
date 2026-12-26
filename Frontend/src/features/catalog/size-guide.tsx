"use client";

import { useId, useState } from "react";

import { IconClose } from "@/components/icons/icons";
import { ModalDialog } from "@/components/ui/modal-dialog";

export function SizeGuide({ sizes }: { sizes: string[] }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  if (sizes.length === 0) {
    return null;
  }
  return (
    <>
      <button type="button" className="product-guide-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Size guide
      </button>
      {open ? (
        <ModalDialog labelledBy={titleId} onClose={() => setOpen(false)}>
          <div className="confirm-dialog-head">
            <h2 id={titleId} className="confirm-dialog-title">
              Size guide
            </h2>
            <button type="button" className="mini-cart-close" aria-label="Close" onClick={() => setOpen(false)}>
              <IconClose />
            </button>
          </div>
          <p className="confirm-dialog-copy">Available sizes: {sizes.join(", ")}</p>
          <button type="button" className="luxury-button-solid" onClick={() => setOpen(false)}>
            Close
          </button>
        </ModalDialog>
      ) : null}
    </>
  );
}
