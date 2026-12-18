export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] };

export type Article = {
  slug: string;
  title: string;
  description: string;
  h1: string;
  redirectsFrom: string[];
  blocks: Block[];
  faq: { q: string; a: string }[];
  cta: { heading: string; text: string };
  sources: { label: string; href: string }[];
};
