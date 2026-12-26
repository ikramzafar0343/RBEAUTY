"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, ExternalLink, LogOut } from "lucide-react";
import { useTransition } from "react";

import { adminLogoutAction } from "@/features/admin/auth/actions";
import { callAction } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Owner",
  ADMIN: "Administrator",
  MANAGER: "Manager",
  STAFF: "Staff",
};

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "A";
}

const itemClass =
  "flex h-9 cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 text-[13.5px] text-(--a-fg) outline-none select-none data-[highlighted]:bg-(--a-hover)";

export function AccountMenu({ name, email, role }: { name: string; email: string; role: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Account menu for ${name || email}`}
        className="flex h-9 items-center gap-2 rounded-[10px] pr-2 pl-1 text-left hover:bg-(--a-hover) data-[state=open]:bg-(--a-hover)"
      >
        <span className="grid size-7 place-items-center rounded-full bg-(--a-primary) text-[11.5px] font-semibold text-white">
          {initials(name, email)}
        </span>
        <span className="hidden max-w-[11rem] truncate text-[13.5px] font-medium sm:block">{name || email}</span>
        <ChevronDown aria-hidden="true" className="hidden size-4 text-(--a-fg-3) sm:block" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          className="admin-root z-[60] min-h-0 w-64 rounded-[12px] border border-(--a-border) bg-(--a-surface) p-1.5 shadow-(--a-shadow-pop)"
        >
          <div className="px-2.5 pt-1.5 pb-2.5">
            <p className="truncate text-[13.5px] font-semibold">{name || "Admin"}</p>
            <p className="truncate text-[12.5px] text-(--a-fg-2)">{email}</p>
            <p className="mt-1.5 inline-flex rounded-full bg-(--a-primary-soft) px-2 py-px text-[11.5px] font-medium text-(--a-primary)">
              {ROLE_LABELS[role] ?? role}
            </p>
          </div>
          <Menu.Separator className="my-1 h-px bg-(--a-border)" />
          <Menu.Item asChild className={itemClass}>
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" className="size-4 text-(--a-fg-2)" />
              View online store
            </a>
          </Menu.Item>
          <Menu.Item
            className={itemClass}
            disabled={pending}
            onSelect={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const failure = await callAction(adminLogoutAction, "No connection. You may still be signed in, try again.");
                if (failure) {
                  notifyFailure(failure);
                }
              });
            }}
          >
            <LogOut aria-hidden="true" className="size-4 text-(--a-fg-2)" />
            {pending ? "Signing out…" : "Sign out"}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
