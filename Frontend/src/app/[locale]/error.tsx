"use client";

import Link from "next/link";

/**
 * Route error boundary. The server already logged the failure (instrumentation `onRequestError`);
 * `error.digest` is the id that links this screen to that log line, shown so support can find it.
 */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-28 text-center" role="alert">
      <h1 className="text-2xl tracking-[0.16em] uppercase">Something went wrong</h1>
      <p className="mt-4 text-text-sub">
        Please try again or continue shopping. If this continues, write to support.
      </p>
      {error.digest ? <p className="mt-2 text-xs text-text-sub">Reference: {error.digest}</p> : null}
      <button
        type="button"
        onClick={() => retry()}
        className="mt-8 border border-current px-6 py-3 text-sm tracking-[0.12em] uppercase"
      >
        Retry
      </button>
      <p className="mt-6">
        <Link href="/collections/all" className="underline underline-offset-4">
          Continue shopping
        </Link>
      </p>
    </div>
  );
}
