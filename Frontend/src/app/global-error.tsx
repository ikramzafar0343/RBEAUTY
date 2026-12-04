"use client";

/** Last-resort boundary (root layout failed). Shows the server log reference (`digest`) when present. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-28 text-center" role="alert">
          <h1 className="text-2xl tracking-[0.16em] uppercase">Something went wrong</h1>
          <p className="mt-4 text-neutral-600">
            Please try again. If this continues, refresh the page or write to support.
          </p>
          {error.digest ? <p className="mt-2 text-xs text-neutral-600">Reference: {error.digest}</p> : null}
          <button
            type="button"
            onClick={() => retry()}
            className="mt-8 border border-neutral-900 px-6 py-3 text-sm tracking-[0.12em] uppercase"
          >
            Retry
          </button>
        </div>
      </body>
    </html>
  );
}
