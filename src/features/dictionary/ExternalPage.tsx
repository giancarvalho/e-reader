"use client";

import { useState } from "react";
import { IconButton } from "@/design-system/components/IconButton";
import { Link } from "@/design-system/components/Link";
import { Notice } from "@/design-system/components/Notice";
import { Text } from "@/design-system/components/Text";
import { WebFrame } from "@/design-system/components/WebFrame";
import { logGesture } from "@/lib/gesture-log";
import { useOnline } from "@/lib/online";
import styles from "./dictionary.module.css";
import { useFrameLog } from "./useFrameLog";

type Props = {
  /** Name of the page in the diagnostics log. */
  name: "michaelis" | "images";
  src: string;
  title: string;
  tint?: boolean;
  offline: string;
  link: { href: string; label: string };
  /** For a site that sometimes answers empty, which the app cannot see: asks for the page again. */
  reload?: { src: string; label: string };
};

/** A page from another site in the panel, with a way out to the browser. Nothing is sent until this is on screen. */
export function ExternalPage({ name, src, title, tint, offline, link, reload }: Props) {
  const online = useOnline();
  const logLoad = useFrameLog(name, src, online);
  // Counted per address, so another word starts from the first request again.
  const [reloads, setReloads] = useState({ src, count: 0 });
  const count = reloads.src === src ? reloads.count : 0;
  if (!online) return <Notice>{offline}</Notice>;
  return <>
    <WebFrame key={`${src} ${count}`} src={count && reload ? reload.src : src} title={title} tint={tint} onLoad={logLoad} />
    <div className={styles.external}>
      <Text variant="label" tone="muted">
        <Link tone="muted" href={link.href} target="_blank" rel="noreferrer">{link.label}</Link>
      </Text>
      {reload && <IconButton icon="reload" label={reload.label} onClick={() => {
        logGesture("web-frame-reload", { page: name });
        setReloads({ src, count: count + 1 });
      }} />}
    </div>
  </>;
}
