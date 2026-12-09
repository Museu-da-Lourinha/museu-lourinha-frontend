/**
 * Site v2: bilheteira própria, Loja do Museu e área de sócio (pagamentos pela ifthenpay).
 *
 * `NEXT_PUBLIC_BILHETEIRA=propria` liga tudo (Preview, `.env.local`, branch site_v2).
 * Outro valor (Production hoje: `regiondo`) mostra o widget do Regiondo na Bilheteira e
 * esconde a Loja, a área de sócio e as secções correspondentes do backoffice: as páginas
 * respondem 404 e os links desaparecem. Ver docs/PLAN-bilheteira-ifthenpay.md.
 */
export const SITE_V2 = process.env.NEXT_PUBLIC_BILHETEIRA === "propria";
