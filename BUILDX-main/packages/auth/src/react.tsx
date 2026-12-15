"use client";

import type { Permission } from "@buildx/validators";
import * as React from "react";
import { type Access, can, type Scope } from "./access";

const AccessContext = React.createContext<Access | null>(null);

/** Server layouts pass the result of getAccess() so client components can hide UI. */
export function AccessProvider({
  access,
  children,
}: {
  access: Access | null;
  children: React.ReactNode;
}) {
  return <AccessContext.Provider value={access}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  return React.useContext(AccessContext);
}

export function useCan(permission: Permission, scope?: Scope) {
  return can(React.useContext(AccessContext), permission, scope);
}

/** Renders children only when the user holds `permission`. UX only — the server enforces. */
export function Can({
  permission,
  scope,
  children,
  fallback = null,
}: {
  permission: Permission;
  scope?: Scope;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return useCan(permission, scope) ? <>{children}</> : <>{fallback}</>;
}
