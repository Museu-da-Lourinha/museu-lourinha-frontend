/* eslint-disable @next/next/no-img-element */
import { Accordion } from "@/components/site/Accordion";
import { TeamCard } from "./TeamCard";
import { cssFrom } from "@/lib/css";
import type { AccItem, Block, Img, Part } from "./types";

const ProtoImg = ({ img }: { img: Img }) => (
  <img alt={img.alt} src={img.src} data-par={img.par ? "" : undefined} style={cssFrom(img.style)} />
);

function Accs({ items }: { items: AccItem[] }) {
  return (
    <>
      {items.map((it, k) => (
        it.nested ? (
          <Accordion key={k} titleHtml={it.title} bodyClassName={it.bodyCls}>
            <div className={it.nestedCls}>
              <Accs items={it.nested} />
            </div>
          </Accordion>
        ) : (
          <Accordion key={k} titleHtml={it.title} bodyClassName={it.bodyCls} bodyHtml={it.body ?? ""} />
        )
      ))}
    </>
  );
}

function PartView({ part }: { part: Part }) {
  switch (part.t) {
    case "shead":
      return (
        <div className="shead">
          <div className="eyebrow">{part.eyebrow}</div>
          <h2>{part.title}</h2>
        </div>
      );
    case "prose":
      return <div className={part.cls} dangerouslySetInnerHTML={{ __html: part.html }} />;
    case "frame":
      return (
        <div className={part.cls} style={cssFrom(part.style)}>
          <ProtoImg img={part.img} />
        </div>
      );
    case "gallery":
      return (
        <div className={part.cls}>
          {part.frames.map((f) => (
            <div key={f.img.src} className={f.cls}>
              <ProtoImg img={f.img} />
            </div>
          ))}
        </div>
      );
  }
}

export function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case "h3":
      return <h3 className={block.cls} style={cssFrom(block.style)} dangerouslySetInnerHTML={{ __html: block.html }} />;
    case "p":
      return <p className={block.cls} style={cssFrom(block.style)} dangerouslySetInnerHTML={{ __html: block.html }} />;
    case "prose":
      return <div className={block.cls} style={cssFrom(block.style)} dangerouslySetInnerHTML={{ __html: block.html }} />;
    case "keys":
      return (
        <div className={block.cls}>
          {block.items.map(([b, s]) => (
            <div key={s}>
              <b>{b}</b>
              <span>{s}</span>
            </div>
          ))}
        </div>
      );
    case "accs":
      return (
        <div className={block.cls}>
          <Accs items={block.items} />
        </div>
      );
    case "team":
      return (
        <div className={block.cls}>
          {block.cards.map((c) => (
            <TeamCard key={c.name} card={c} />
          ))}
        </div>
      );
    case "split":
      return (
        <div className={block.cls}>
          {block.cols.map((col, k) => (
            <div key={k} className={col.cls}>
              {col.parts.map((p, j) => (
                <PartView key={j} part={p} />
              ))}
            </div>
          ))}
        </div>
      );
  }
}
