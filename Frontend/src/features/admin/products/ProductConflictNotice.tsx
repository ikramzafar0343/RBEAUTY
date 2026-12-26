import { Button } from "@/features/admin/ui/Button";

/** After a real edit conflict: the form already holds the newer data plus everything typed here. */
export function ProductConflictNotice({ clashes, onDismiss }: { clashes: readonly string[]; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="mb-5 flex flex-col gap-3 rounded-[12px] border border-(--a-warning) bg-(--a-warning-soft) px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-[13.5px]">
        <strong className="font-semibold">This product changed while you were editing.</strong> Your edits are kept and the
        other fields now show the latest values.{" "}
        {clashes.length > 0
          ? `Changed in both places, so check before saving: ${clashes.join(", ")}.`
          : "Look it over, then save again."}
      </p>
      <Button variant="secondary" size="sm" onClick={onDismiss}>
        Got it
      </Button>
    </div>
  );
}
