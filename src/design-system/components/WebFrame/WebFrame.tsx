import styles from "./WebFrame.module.css";

/**
 * A third-party page shown inside the app. The page cannot be read or restyled from outside, so `tint` recolors
 * the whole frame to follow the theme (inverted on the dark ones). Leave it off for pages that show photos.
 * The frame may run its own scripts but cannot open windows or navigate the app away, and learns nothing about
 * the screen that embeds it.
 */
export function WebFrame({ src, title, tint = false, onLoad }: {
  src: string;
  title: string;
  tint?: boolean;
  /** Fires for every page loaded in the frame, including the ones reached by tapping inside it. */
  onLoad?: (frame: HTMLIFrameElement) => void;
}) {
  return (
    <div className={styles.frame} data-tint={tint || undefined}>
      <iframe src={src} title={title} onLoad={event => onLoad?.(event.currentTarget)}
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms" />
    </div>
  );
}
