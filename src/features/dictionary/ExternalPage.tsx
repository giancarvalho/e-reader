"use client";

import { Link } from "@/design-system/components/Link";
import { Notice } from "@/design-system/components/Notice";
import { Text } from "@/design-system/components/Text";
import { WebFrame } from "@/design-system/components/WebFrame";
import { useOnline } from "@/lib/online";
import { useFrameLog } from "./useFrameLog";

type Props = {
  /** Name of the page in the diagnostics log. */
  name: "michaelis" | "images";
  src: string;
  title: string;
  tint?: boolean;
  offline: string;
  link: { href: string; label: string };
};

/** A page from another site in the panel, with a way out to the browser. Nothing is sent until this is on screen. */
export function ExternalPage({ name, src, title, tint, offline, link }: Props) {
  const online = useOnline();
  const logLoad = useFrameLog(name, src, online);
  if (!online) return <Notice>{offline}</Notice>;
  return <>
    <WebFrame key={src} src={src} title={title} tint={tint} onLoad={logLoad} />
    <Text variant="label" tone="muted">
      <Link tone="muted" href={link.href} target="_blank" rel="noreferrer">{link.label}</Link>
    </Text>
  </>;
}
