/**
 * Formato do conteúdo de src/content/investigacao/{pt,en}.json, extraído do
 * protótipo (investigacao.html / investigacao-en.html). Os campos `html` são
 * fragmentos do próprio protótipo (links, itálicos) e são renderizados tal como estão.
 */
export type Img = { src: string; alt: string; par: boolean; style?: string | null };

export type TeamCardData = { cls: string; img: Img; role: string; name: string; aff: string; bio: string; more: [string, string] };

export type AccItem = { title: string; bodyCls: string; body?: string; nestedCls?: string; nested?: AccItem[] };

export type Part =
  | { t: "shead"; eyebrow: string; title: string }
  | { t: "prose"; cls: string; html: string }
  | { t: "frame"; cls: string; style?: string | null; img: Img }
  | { t: "gallery"; cls: string; frames: { cls: string; img: Img }[] };

export type Block =
  | { t: "h3"; cls: string; style?: string | null; html: string }
  | { t: "p"; cls: string; style?: string | null; html: string }
  | { t: "prose"; cls: string; style?: string | null; html: string }
  | { t: "keys"; cls: string; items: [string, string][] }
  | { t: "accs"; cls: string; items: AccItem[] }
  | { t: "team"; cls: string; cards: TeamCardData[] }
  | { t: "split"; cls: string; cols: { cls: string; parts: Part[] }[] };

export type Section = { id: string; cls: string; shead: { eyebrow: string; title: string } | null; blocks: Block[] };

export type InvestigacaoContent = {
  hero: { crumb: string; eyebrow: string; title: string; art: string };
  subnav: { label: string; items: [string, string][] };
  sections: Section[];
  next: { href: string; small: string; label: string };
};
