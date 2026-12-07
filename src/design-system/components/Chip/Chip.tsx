import type { ComponentProps } from "react";
import styles from "./Chip.module.css";

type ChipVariant = "toggle" | "add" | "choice";
type ChipProps = Omit<ComponentProps<"button">, "className" | "aria-label" | "aria-pressed"> & {
  /** The accessible name. Required: the content is often just an emoji and a number. */
  label: string;
  /** `toggle` is a pill that can be on (a count with its emoji), `add` the round "+" that opens a choice, `choice` one option in that choice. */
  variant?: ChipVariant;
  pressed?: boolean;
};

export function Chip({ label, variant = "toggle", pressed, type = "button", children, ...props }: ChipProps) {
  return (
    <button {...props} type={type} className={styles.chip} data-variant={variant} aria-label={label} aria-pressed={pressed}>
      {children}
    </button>
  );
}
