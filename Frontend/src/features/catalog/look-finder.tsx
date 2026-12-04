"use client";

import { useRouter } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { IconArrowRight } from "@/components/icons/icons";

const CONCERNS = [
  { label: "Clippers & Trimmers", href: "/collections/clippers-trimmers" },
  { label: "Shears & Scissors", href: "/collections/shears-scissors" },
  { label: "Styling Products", href: "/collections/styling-products" },
  { label: "Tools & Accessories", href: "/collections/tools-accessories" },
  { label: "Barber Kits", href: "/collections/barber-kits" },
] as const;

const ROUTINES = [
  { label: "New arrivals", href: "/collections/new" },
  { label: "Shop all", href: "/collections/all" },
  { label: "Barber Kits", href: "/collections/barber-kits" },
] as const;

type Option = { label: string; href: string };

function FinderSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (href: string) => void;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.find((item) => item.href === value) ?? options[0];

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div className={`ritual-finder-field${open ? " is-open" : ""}`} ref={rootRef}>
      <span className="sr-only" id={`${listId}-label`}>
        {label}
      </span>
      <button
        type="button"
        className="ritual-finder-select"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${listId}-label`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="ritual-finder-select-value">{selected?.label}</span>
      </button>
      {open ? (
        <ul className="ritual-finder-menu" id={listId} role="listbox" aria-labelledby={`${listId}-label`}>
          {options.map((item) => {
            const active = item.href === value;
            return (
              <li key={item.href} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`ritual-finder-option${active ? " is-active" : ""}`}
                  onClick={() => {
                    onChange(item.href);
                    setOpen(false);
                  }}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function LookFinder() {
  const router = useRouter();
  const [concern, setConcern] = useState<string>(CONCERNS[0].href);
  const [routine, setRoutine] = useState<string>(ROUTINES[0].href);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = routine === "/collections/all" ? concern : routine;
    router.push(target);
  };

  return (
    <section className="ritual-finder" aria-labelledby="ritual-finder-title">
      <div className="ritual-finder-inner">
        <h2 id="ritual-finder-title" className="ritual-finder-title">
          Find the <span className="section-mark">right gear</span> for your station
        </h2>
        <form className="ritual-finder-bar" onSubmit={onSubmit}>
          <FinderSelect label="What you need" options={CONCERNS} value={concern} onChange={setConcern} />
          <FinderSelect label="Collection" options={ROUTINES} value={routine} onChange={setRoutine} />
          <button type="submit" className="ritual-finder-submit">
            Search
            <IconArrowRight className="ritual-finder-submit-icon" />
          </button>
        </form>
      </div>
    </section>
  );
}
