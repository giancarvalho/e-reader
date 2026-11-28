import type { MetadataRoute } from "next";
import { messages } from "../lib/messages/pt-br";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: messages.appName,
    short_name: messages.appName,
    description: messages.description,
    lang: "pt-BR",
    start_url: "/estante",
    scope: "/",
    display: "standalone",
    background_color: "#17130F",
    theme_color: "#17130F",
    icons: [
      { src: "/icons/book-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/book-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
