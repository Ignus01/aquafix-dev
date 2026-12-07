"use client";

import { useTransition } from "react";
import { setUserRole } from "./actions";
import type { MasterdataRole } from "@/lib/auth";
import { ALL_ROLES, canToggleRole } from "@/lib/users/roles";

export function RoleToggles({
  userId,
  roles,
  callerRoles,
  self,
}: {
  userId: string;
  roles: MasterdataRole[];
  // The signed-in manager's roles, and whether this row is their own: a
  // usermanagement_admin can't change their own roles or anything
  // privileged (the server checks again).
  callerRoles: MasterdataRole[];
  self: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const isSystemAdmin = callerRoles.includes("system_admin");

  return (
    <div className="flex flex-wrap gap-1.5">
      {ALL_ROLES.map((role) => {
        const checked = roles.includes(role);
        const allowed = isSystemAdmin || (!self && canToggleRole(callerRoles, roles, role));
        return (
          <button
            key={role}
            type="button"
            disabled={isPending || !allowed}
            aria-pressed={checked}
            title={allowed ? undefined : "Only a system admin can change this role"}
            onClick={() => {
              const next = !checked;
              startTransition(async () => {
                await setUserRole(userId, role, next);
              });
            }}
            className={`h-[28px] rounded-full border px-2.5 text-xs font-medium transition-colors disabled:opacity-60 ${
              checked
                ? "border-primary bg-primary/10 text-primary-hover"
                : "border-border bg-white text-muted hover:bg-black/[.02]"
            } ${allowed ? "" : "cursor-not-allowed"}`}
          >
            {role}
          </button>
        );
      })}
    </div>
  );
}
