"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Copy text to the clipboard, falling back to a temporary textarea when the
 * async Clipboard API is unavailable (for example on plain-HTTP origins).
 *
 * The fallback keeps the button useful on plain-HTTP dev servers and older
 * classroom hardware, where the secure-context Clipboard API is missing.
 */
async function writeClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();

  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Copy failed");
}

type CopyState = "idle" | "copied" | "failed";

/**
 * Button that copies `text` and briefly reports success or failure.
 *
 * `compact` renders the small inline variant used in report rows; the default
 * is the primary button style.
 */
export function CopyButton({
  text,
  label = "Copy",
  compact = false,
}: {
  text: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timeout = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(timeout);
  }, [state]);

  /** Copy the current text and reflect success or failure for ~1.8 seconds. */
  async function handleCopy() {
    try {
      await writeClipboard(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  const Icon = state === "copied" ? Check : Copy;
  const textLabel = state === "copied" ? "Copied" : state === "failed" ? "Try again" : label;

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-live="polite"
      className={
        compact
          ? "flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[10px] font-bold text-muted transition-colors hover:border-line-strong hover:text-brand"
          : "flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold text-white transition-opacity hover:opacity-90"
      }
    >
      <Icon size={compact ? 13 : 15} />
      {textLabel}
    </button>
  );
}
