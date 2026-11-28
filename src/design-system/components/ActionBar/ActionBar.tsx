import type { FocusEventHandler, ReactNode } from "react";
import styles from "./ActionBar.module.css";

/**
 * A short row of actions docked at the bottom of the nearest positioned
 * ancestor, above its footer, wrapping onto more lines on narrow screens.
 * Focus handlers let a bar that leaves by itself notice a keyboard user on it.
 */
export function ActionBar({ label, children, onFocus, onBlur }: {
  label: string;
  children: ReactNode;
  onFocus?: FocusEventHandler<HTMLDivElement>;
  onBlur?: FocusEventHandler<HTMLDivElement>;
}) {
  return <div className={styles.bar} role="group" aria-label={label} onFocus={onFocus} onBlur={onBlur}>{children}</div>;
}
