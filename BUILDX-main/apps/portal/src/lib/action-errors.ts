/** Helpers for next-safe-action results (formatted validation errors: `{ field: { _errors: [] } }`). */
type ActionError = { serverError?: string; validationErrors?: unknown } | undefined;
type Formatted = { _errors?: string[] } & Record<string, unknown>;

export function fieldError(error: ActionError, field: string): string | undefined {
  const v = error?.validationErrors as Record<string, Formatted | undefined> | undefined;
  return v?.[field]?._errors?.[0];
}

export function firstError(error: ActionError): string | undefined {
  if (!error) return undefined;
  if (error.serverError) return error.serverError;
  const v = error.validationErrors as Formatted | undefined;
  if (v?._errors?.[0]) return v._errors[0];
  for (const [k, val] of Object.entries(v ?? {})) {
    if (k !== "_errors" && (val as Formatted | undefined)?._errors?.[0])
      return (val as Formatted)._errors![0];
  }
  return undefined;
}
