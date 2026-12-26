"use client";

import { useEffect, useState } from "react";

import { MiniCart } from "@/features/cart/mini-cart";
import { BAG_EVENT } from "@/lib/bag-events";
import { usePublicPathname } from "@/lib/use-public-pathname";

/**
 * Owns the bag drawer's open state. Anything can open it with `notifyBagOpened()` (header
 * bag button, add-to-bag); it closes on navigation. Composed beside the header in the layout.
 */
export function BagDrawer() {
  const pathname = usePublicPathname();
  const [open, setOpen] = useState(false);
  const [epoch, setEpoch] = useState(pathname);
  if (epoch !== pathname) {
    setEpoch(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onBag = () => setOpen(true);
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, []);

  return <MiniCart open={open} onClose={() => setOpen(false)} />;
}
