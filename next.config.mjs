import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import withSerwistInit from "@serwist/next";

const revision = process.env.GITHUB_SHA ?? crypto.randomUUID();
// Hashed by content, so a deploy does not make every device download the synonyms again.
const synonyms = createHash("sha256").update(readFileSync("public/wordnet/pt.json")).digest("hex");

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // The default reloads the page on every `online` event, which aborts taps and drops open notes. Screens react through `useOnline`.
  reloadOnOnline: false,
  additionalPrecacheEntries: [
    "/", "/estante-offline", "/ler", "/diagnostico", "/dicionarios", "/creditos", "/manifest.webmanifest",
    "/icons/book-192.png", "/icons/book-512.png",
  ].map(url => ({ url, revision })).concat({ url: "/wordnet/pt.json", revision: synonyms }),
});

const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
const supabase = URL.parse(process.env.SUPABASE_URL ?? "");
const dictionaries = supabase && (supabase.protocol === "https:" || supabase.protocol === "http:")
  ? `${supabase.origin}/storage/v1/object/public/dictionaries`
  : null;

export default withSerwist({
  reactStrictMode: true,
  agentRules: false,
  env: { NEXT_PUBLIC_APP_VERSION: commit?.slice(0, 12) ?? "" },
  async rewrites() {
    if (!dictionaries) return [];
    return {
      fallback: [
        {
          source: "/dict/:language(pt|en)/manifest.json",
          destination: `${dictionaries}/:language/manifest.json`,
        },
        {
          source: "/dict/:language(pt|en)/:prefix([a-z]{1,2}|other).json",
          has: [{ type: "query", key: "v", value: "(?<revision>[a-f0-9]{64})" }],
          destination: `${dictionaries}/:language/:revision/:prefix.json`,
        },
      ],
    };
  },
});
