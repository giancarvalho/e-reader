"use client";

import { useState } from "react";
import { TabBar } from "@/design-system/components/TabBar";
import { messages } from "@/lib/messages/pt-br";

export function TabBarExample() {
  const { dictionary } = messages;
  const [tab, setTab] = useState<"definition" | "michaelis">("definition");
  return <TabBar label={dictionary.sources} value={tab} onChange={setTab} items={[
    { value: "definition", label: dictionary.definition, icon: "dictionary" },
    { value: "michaelis", label: dictionary.michaelis, icon: "globe" },
  ]} />;
}
