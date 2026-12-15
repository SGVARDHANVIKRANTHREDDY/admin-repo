import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

type FieldChild = React.ReactElement<{
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}>;

/** Accessible field wrapper used with react-hook-form. Links label, description and error. */
export function FormField({
  id,
  htmlFor,
  label,
  description,
  hint,
  required,
  error,
  className,
  children,
}: {
  id?: string;
  htmlFor?: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  hint?: React.ReactNode;
  required?: boolean;
  error?: string;
  className?: string;
  children: FieldChild;
}) {
  const fieldId = id ?? htmlFor ?? "";
  const descText = description ?? hint;
  const descId = descText && fieldId ? `${fieldId}-description` : undefined;
  const errId = error && fieldId ? `${fieldId}-error` : undefined;
  const describedBy = [descId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("grid gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={fieldId}>
          {label}
          {required ? <span className="text-danger ml-0.5">*</span> : null}
        </Label>
        {hint && !description ? (
          <span id={descId} className="text-muted-foreground text-xs">
            {hint}
          </span>
        ) : null}
      </div>
      {React.cloneElement(children, {
        ...(fieldId ? { id: fieldId } : {}),
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })}
      {description ? (
        <p id={descId} className="text-muted-foreground text-xs">
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={errId} role="alert" className="text-danger text-xs font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
