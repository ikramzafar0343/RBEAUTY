"use client";

import { type KeyboardEvent, useId, useRef, useState } from "react";

import { DEFAULT_RETURN_POLICY } from "@/constants/catalog";

type TabsModel = {
  description: { intro: string; detail: string; highlights: string[] };
  returnPolicy: string;
};

const TABS = ["Description", "Return Policy"] as const;

export function ProductTabs({ product }: { product: TabsModel }) {
  const [active, setActive] = useState<(typeof TABS)[number]>("Description");
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const activeIndex = TABS.indexOf(active);
  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowRight: (activeIndex + 1) % TABS.length,
      ArrowLeft: (activeIndex + TABS.length - 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const index = steps[event.key];
    const next = index === undefined ? undefined : TABS[index];
    if (index === undefined || !next) {
      return;
    }
    event.preventDefault();
    setActive(next);
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };
  const policy = (product.returnPolicy || DEFAULT_RETURN_POLICY)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="product-tabs-wrap">
      <div ref={listRef} className="product-tabs-nav" role="tablist" aria-label="Product details" onKeyDown={onKeyDown}>
        {TABS.map((tab, index) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`${baseId}-tab-${index}`}
            aria-selected={active === tab}
            aria-controls={`${baseId}-panel`}
            tabIndex={active === tab ? 0 : -1}
            onClick={() => setActive(tab)}
            className={`product-tab-btn ${active === tab ? "product-tab-btn-active" : "product-tab-btn-inactive"}`}
          >
            {tab}
            {active === tab ? <span className="product-tab-indicator" /> : null}
          </button>
        ))}
      </div>
      <div className="product-tab-panel" role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${activeIndex}`} tabIndex={0}>
        <div className="product-tab-content">
          {active === "Description" ? (
            <div className="product-tab-prose">
              <p>
                {product.description.detail && product.description.detail !== product.description.intro
                  ? product.description.detail
                  : product.description.intro}
              </p>
              {product.description.highlights.length > 0 ? (
                <ul className="product-tab-list">
                  {product.description.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {active === "Return Policy" ? (
            <div className="product-tab-details">
              {policy.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
