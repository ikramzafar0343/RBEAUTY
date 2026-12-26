"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";

import { IconClose, IconSearch } from "@/components/icons/icons";
import { formatMoney } from "@/constants/storefront";
import { resolvePublicAssetSrc } from "@/lib/public-assets";
import { lockScroll } from "@/lib/scroll-lock";
import type { SearchHit } from "@/lib/search-hit";

const MIN_QUERY = 2;
const DEBOUNCE_MS = 280;

async function fetchSearchHits(query: string, signal: AbortSignal): Promise<SearchHit[]> {
  const response = await fetch(`/bff/search?q=${encodeURIComponent(query)}`, { signal, credentials: "same-origin" });
  const body = (await response.json().catch(() => null)) as { hits?: SearchHit[]; error?: string } | null;
  if (!response.ok || !body?.hits) {
    throw new Error(body?.error ?? "Search is unavailable right now. Please try again.");
  }
  return body.hits;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const router = useRouter();

  const handleClose = useCallback(() => {
    requestIdRef.current += 1;
    setQuery("");
    setResults([]);
    setLoading(false);
    setHasSearched(false);
    setSearchError(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const opener = document.activeElement;
    const unlock = lockScroll();
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      unlock();
      window.clearTimeout(focusTimer);
      if (opener instanceof HTMLElement) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
        return;
      }
      if (event.key !== "Tab") {
        return;
      }
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const nodes = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1,
      );
      if (nodes.length < 2) {
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleClose]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      setSearchError(null);
      fetchSearchHits(trimmed, controller.signal)
        .then((hits) => {
          if (requestId === requestIdRef.current) {
            setResults(hits);
            setHasSearched(true);
          }
        })
        .catch((error: unknown) => {
          if (requestId === requestIdRef.current && !controller.signal.aborted) {
            setResults([]);
            setSearchError(error instanceof Error ? error.message : "Search is unavailable right now.");
          }
        })
        .finally(() => {
          if (requestId === requestIdRef.current) {
            setLoading(false);
          }
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const tooShort = query.trim().length < MIN_QUERY;
  const resultsHref = `/search?q=${encodeURIComponent(query.trim())}`;
  const openResults = (event: FormEvent) => {
    event.preventDefault();
    if (!tooShort) {
      router.push(resultsHref);
      handleClose();
    }
  };
  const visibleResults = tooShort ? [] : results;

  if (!open) {
    return null;
  }

  return (
    <div className="search-modal">
      <button type="button" className="search-modal-backdrop" aria-label="Close search" onClick={handleClose} />
      <div className="search-modal-shell">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="search-modal-panel"
        >
          <h2 id={titleId} className="sr-only">
            Search products
          </h2>
          <form className="search-modal-form" role="search" onSubmit={openResults}>
            <IconSearch />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="search-modal-input"
              aria-label="Search products"
              maxLength={80}
              enterKeyHint="search"
              placeholder="Search products"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="button" className="search-modal-close" aria-label="Close search" onClick={handleClose}>
              <IconClose />
            </button>
          </form>
          <div className="search-modal-body">
            <p className="sr-only" role="status">
              {!tooShort && !loading && hasSearched && !searchError
                ? `${visibleResults.length} suggestion${visibleResults.length === 1 ? "" : "s"} shown`
                : ""}
            </p>
            {tooShort ? <p className="search-modal-hint">Type at least 2 characters to search.</p> : null}
            {!tooShort && loading ? <p className="search-modal-status">Searching...</p> : null}
            {!tooShort && !loading && searchError ? (
              <p className="search-modal-status" role="alert">
                {searchError}
              </p>
            ) : null}
            {!tooShort && !loading && !searchError && hasSearched && visibleResults.length === 0 ? (
              <p className="search-modal-status">No products found for “{query.trim()}”.</p>
            ) : null}
            {!tooShort && !loading && visibleResults.length > 0 ? (
              <ul className="search-modal-results">
                {visibleResults.map((product) => (
                  <li key={product.id}>
                    <Link href={`/product/${product.id}`} className="search-modal-result" onClick={handleClose}>
                      <div className="search-modal-result-media">
                        {product.image ? (
                          <Image
                            src={resolvePublicAssetSrc(product.image)}
                            alt=""
                            width={56}
                            height={72}
                            className="search-modal-result-image"
                            unoptimized
                          />
                        ) : (
                          <span className="search-modal-result-fallback" aria-hidden="true" />
                        )}
                      </div>
                      <div className="search-modal-result-copy">
                        <span className="search-modal-result-name">{product.title}</span>
                        {product.sku ? <span className="search-modal-result-meta">{product.sku}</span> : null}
                      </div>
                      <span className="search-modal-result-price">{formatMoney(product.price, product.currency)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            {!tooShort && !loading && visibleResults.length > 0 ? (
              <Link href={resultsHref} className="search-modal-all" onClick={handleClose}>
                See all results for “{query.trim()}”
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
