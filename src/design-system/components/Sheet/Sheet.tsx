"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { getViewport, hasVisualViewport, observeViewport } from "../../viewport";
import { Heading } from "../Heading";
import { IconButton } from "../IconButton";
import styles from "./Sheet.module.css";

function isBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { top, right, bottom, left } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

export function Sheet({ title, closeLabel, onClose, children, variant, footer }: {
  title: string;
  variant?: "compact";
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
  /** A bar pinned under the content. The sheet then keeps one height, so the bar stays put as content changes. */
  footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const headingId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    function resize() {
      if (!hasVisualViewport() || !element) return;
      const viewport = getViewport();
      element.style.setProperty("--sheet-viewport", `${viewport.height}px`);
      element.style.setProperty("--sheet-bottom", `${viewport.bottomInset}px`);
    }
    resize();
    const stopObserving = observeViewport(resize);
    element.showModal();
    return () => {
      stopObserving();
      element.close();
    };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={headingId} className={styles.dialog} data-variant={variant} data-footer={footer ? "" : undefined}
      onPointerDown={event => { pressedBackdrop.current = event.button === 0 && isBackdrop(event); }}
      onClick={event => {
        const shouldClose = pressedBackdrop.current && isBackdrop(event);
        pressedBackdrop.current = false;
        if (shouldClose) onClose();
      }}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}>
      <div className={styles.content}>
        <div className={styles.header}>
          <div id={headingId}><Heading as="h2">{title}</Heading></div>
          {closeLabel && <IconButton icon="close" label={closeLabel} onClick={onClose} />}
        </div>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </dialog>
  );
}
