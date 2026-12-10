/* eslint-disable @next/next/no-img-element */
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NAV, ROUTES } from "@/data/navigation";
import { LEGAL_PATHS } from "@/data/legal";

const PARTNERS = [
  { key: "geoparque", src: "/img/parceiros/geoparque.svg" },
  { key: "dinoParque", src: "/img/parceiros/dino-parque.png" },
  { key: "cml", src: "/img/parceiros/cml.png" },
  { key: "jfl", src: "/img/parceiros/jfl.png" },
  { key: "bombeiros", src: "/img/parceiros/bombeiros.png" },
  { key: "gao", src: "/img/parceiros/gao.jpg" },
  { key: "louricoop", src: "/img/parceiros/louricoop.jpg" },
  { key: "oesteSafe", src: "/img/parceiros/oeste-safe.png" },
  { key: "hvl", src: "/img/parceiros/hvl.png" },
];

const PATRONS = [
  { key: "caixaAgricola", src: "/img/patronos/caixa-agricola.png" },
  { key: "valouro", src: "/img/patronos/valouro.png" },
];


export function SiteFooter({ shopOpen = false }: { shopOpen?: boolean }) {
  const t = useTranslations("Site");
  const f = (k: string) => t(`footer.${k}`);

  return (
    <footer>
      <div className="container">
        <div className="f-top">
          <div className="f-logo">
            <img alt="Museu da Lourinhã" src="/img/logo-branco.png" />
            <div className="sig">{f("signature")}</div>
            <div className="soc">
              <a aria-label={f("social.facebook")} href="https://facebook.com/museudalourinha">
                <svg fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 8h3V4h-3c-2.8 0-4 1.7-4 4.2V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.6-.6z" />
                </svg>
              </a>
              <a aria-label={f("social.instagram")} href="https://instagram.com/museulourinha">
                <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect height="18" rx="5" width="18" x="3" y="3" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" fill="currentColor" r="1" />
                </svg>
              </a>
            </div>
          </div>
          <div className="f-cert">
            <img alt={f("certAlt")} src="/img/geoguia.svg" />
          </div>
          <div className="f-museum">
            <h4>{f("museum")}</h4>
            <p>
              Rua João Luís de Moura, 95
              <br />
              2530-158 Lourinhã
            </p>
            <p style={{ marginTop: 10 }}>
              <a href="tel:+351261414003">+351 261 414 003</a> · <a href="tel:+351261423887">+351 261 423 887</a>
              <br />
              <a href="mailto:geral@museulourinha.org">geral@museulourinha.org</a>
              <br />
              <a href="mailto:reservas@museulourinha.org">reservas@museulourinha.org</a>
            </p>
          </div>
          <div>
            <h4>{f("explore")}</h4>
            <ul>
              {NAV.map((g) => (
                <li key={g.key}>
                  <Link href={g.href}>{t(`nav.${g.key}.label`)}</Link>
                </li>
              ))}
              {shopOpen && (
                <li>
                  <Link href={ROUTES.loja}>{t("shopLink")}</Link>
                </li>
              )}
              <li>
                <a href="/ficheiros/codigo-conduta-etica.pdf" rel="noopener" target="_blank">
                  {f("conduct")}
                </a>
              </li>
              <li>
                <a href="/ficheiros/regulamento-do-museu.pdf" rel="noopener" target="_blank">
                  {f("regulations")}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4>{f("hours")}</h4>
            <p>{f("hoursDays")}</p>
            <p>{f("hoursTimes")}</p>
            <p style={{ marginTop: 10 }}>{f("hoursSummer")}</p>
          </div>
        </div>
        {/* Patronos primeiro, parceiros a seguir. */}
        <div className="f-logos">
          <div className="partners patrons">
            <span className="k">{f("patrons")}</span>
            <div className="logos">
              {PATRONS.map((p) => (
                <span key={p.key} className="chip">
                  <img alt={f(`logos.${p.key}`)} src={p.src} />
                </span>
              ))}
            </div>
          </div>
          <div className="partners">
            <span className="k">{f("partners")}</span>
            <div className="logos">
              {PARTNERS.map((p) => (
                <span key={p.key} className="chip">
                  <img alt={f(`logos.${p.key}`)} src={p.src} />
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="f-bot">
          <div className="legal">
            <a href="https://www.livroreclamacoes.pt" rel="noopener" target="_blank">
              <img alt={f("complaintsAlt")} src="/img/livro-reclamacoes.png" />
            </a>
            <a href="/ficheiros/estagios-profissionais.pdf" rel="noopener" target="_blank">
              {f("internships")}
            </a>
            <Link href={LEGAL_PATHS.privacidade}>{f("privacy")}</Link>
            <Link href={LEGAL_PATHS.cookies}>{f("cookies")}</Link>
          </div>
          <span>{f("copyright")}</span>
        </div>
      </div>
    </footer>
  );
}
