import { messages } from "@/lib/messages/pt-br";
import { ExternalPage } from "./ExternalPage";

/** Bing lets its results be framed (Google does not), with adult content filtered. */
export function bingImagesUrl(term: string) {
  return `https://www.bing.com/images/search?${new URLSearchParams({ q: term, adlt: "strict", setlang: "pt-BR", mkt: "pt-BR" })}`;
}

/** The address Bing's own tabs lead to: going through one of them is what brought back an empty result. */
export function bingReloadUrl(term: string) {
  return `${bingImagesUrl(term)}&form=HDRSC2&first=1`;
}

export function googleImagesUrl(term: string) {
  return `https://www.google.com/search?${new URLSearchParams({ udm: "2", q: term, safe: "active" })}`;
}

/** Not tinted: recoloring would spoil the pictures. */
export function Images({ term }: { term: string }) {
  const { dictionary } = messages;
  return <ExternalPage name="images" src={bingImagesUrl(term)} title={dictionary.images} offline={dictionary.imagesOffline}
    reload={{ src: bingReloadUrl(term), label: dictionary.reloadImages }}
    link={{ href: googleImagesUrl(term), label: dictionary.openGoogle }} />;
}
