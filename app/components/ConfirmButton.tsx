"use client";

import { useEffect, useState, type ReactNode } from "react";
import { buttonClass, type ButtonVariant } from "./ui";

/** How long an armed button waits for the second click. */
const ARMED_MS = 4000;

/**
 * A button that needs two clicks: the first arms it and changes the label, the
 * second runs `onConfirm`. It disarms on blur and after a few seconds, because
 * Safari and Firefox on macOS don't focus a clicked button, so blur alone would
 * leave it armed for a later stray click.
 */
export function ConfirmButton({
  children,
  confirmLabel,
  pendingLabel = "…",
  pending,
  disabled = false,
  onConfirm,
  variant = "danger",
  className = "",
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  confirmLabel: ReactNode;
  pendingLabel?: ReactNode;
  /** This button's own action is running: shows the pending label. */
  pending: boolean;
  /** Something else is running: blocks clicks without the pending label. */
  disabled?: boolean;
  onConfirm: () => void;
  variant?: ButtonVariant;
  className?: string;
  "aria-label"?: string;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), ARMED_MS);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={pending || disabled}
      aria-label={ariaLabel}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
      onBlur={() => setArmed(false)}
      className={buttonClass(variant, "sm", `shrink-0 self-start ${className}`)}
    >
      <span aria-live="polite">{pending ? pendingLabel : armed ? confirmLabel : children}</span>
    </button>
  );
}
