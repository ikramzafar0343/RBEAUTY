"use client";

import {
  BookOpen,
  ChevronRight,
  CircleHelp,
  FileText,
  Flag,
  Images,
  Layers,
  LayoutGrid,
  type LucideIcon,
  Menu,
  Palette,
  PanelBottom,
  PanelTop,
  Scissors,
  Shirt,
  ShoppingCart,
  Sparkles,
  Star,
} from "lucide-react";

import { cn } from "@/lib/cn";

import {
  EDITOR_SECTIONS,
  type EditorSection,
  type EditorSectionIcon,
  type EditorSectionId,
  SECTION_GROUP_LABELS,
} from "./model/sections";

const ICONS: Record<EditorSectionIcon, LucideIcon> = {
  hero: PanelTop,
  grid: LayoutGrid,
  star: Star,
  sparkles: Sparkles,
  scissors: Scissors,
  book: BookOpen,
  images: Images,
  help: CircleHelp,
  flag: Flag,
  footer: PanelBottom,
  palette: Palette,
  menu: Menu,
  layers: Layers,
  shirt: Shirt,
  file: FileText,
  cart: ShoppingCart,
};

const GROUPS = Object.keys(SECTION_GROUP_LABELS) as Array<EditorSection["group"]>;

/** Left pane: every editable section, homepage sections in page order. */
export function SectionNav({
  selected,
  onSelect,
}: {
  selected: EditorSectionId | null;
  onSelect: (id: EditorSectionId) => void;
}) {
  return (
    <nav aria-label="Store sections" className="flex flex-col gap-5 px-3 py-4">
      {GROUPS.map((group) => (
        <div key={group}>
          <h2 className="px-2.5 pb-1.5 text-[11.5px] font-semibold tracking-[0.08em] text-(--a-fg-3) uppercase">
            {SECTION_GROUP_LABELS[group]}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {EDITOR_SECTIONS.filter((section) => section.group === group).map((section) => {
              const Icon = ICONS[section.icon];
              const active = section.id === selected;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(section.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[13.5px] transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--a-primary)",
                      active
                        ? "bg-(--a-primary-soft) font-medium text-(--a-primary)"
                        : "text-(--a-fg) hover:bg-(--a-hover)",
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn("size-4 shrink-0", active ? "text-(--a-primary)" : "text-(--a-fg-3)")}
                    />
                    <span className="min-w-0 flex-1 truncate">{section.label}</span>
                    <ChevronRight aria-hidden="true" className="size-3.5 text-(--a-fg-3) lg:hidden" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
