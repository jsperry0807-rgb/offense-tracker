"use client";

import type { ReactNode } from "react";

/**
 * Small form wrapper that asks for confirmation before submitting.
 *
 * Used for archive/delete/remove actions where a mis-tap would be costly.
 * Hidden fields are rendered from `hidden` so callers can pass IDs declaratively.
 */
export function ConfirmForm({
  action,
  confirmMessage,
  hidden = {},
  className,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  confirmMessage: string;
  hidden?: Record<string, string>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
      className={className}
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
    </form>
  );
}
