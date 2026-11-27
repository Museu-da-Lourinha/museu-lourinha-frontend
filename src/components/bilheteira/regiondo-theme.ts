/**
 * Tema do widget de reservas do Regiondo, com o aspeto dos componentes do site.
 *
 * O widget (Material UI) vive num shadow DOM. O Regiondo copia os <style> de
 * um <template> indicado no atributo `styles-template-id` para dentro desse
 * shadow DOM, depois dos estilos dele — por isso estas regras ganham.
 * As variáveis CSS do site (--azulao, --lima, …) atravessam o shadow DOM.
 *
 * Mapeamento para os componentes do protótipo:
 *  - cartão de produto  → .card (fundo branco, cantos retos, barra azulão, hover)
 *  - botões             → .btn .btn-az (Dosis, maiúsculas, hover lima) / .btn-ol
 *  - campos de filtro   → inputs do formulário de visitas escolares
 *  - preço              → .price (.k para a etiqueta, Dosis 800 azulão para o valor)
 *
 * Atenção: o atributo `styles-template-id` não está documentado pelo Regiondo
 * e as classes `Mui*` / `regiondo-*` podem mudar numa atualização do widget.
 * Se o aspeto partir, é aqui que se corrige.
 */
export const REGIONDO_THEME_CSS = /* css */ `
/* Ao abrir um produto o widget faz root.scrollIntoView(): deixar espaço para a nav fixa. */
#root { scroll-margin-top: 140px; }

/* Filtros do widget escondidos: a Bilheteira usa os separadores do site. */
div:has(> .regiondo-catalog-filters-more-button),
.regiondo-catalog-filters-applied,
div:has(> div > .regiondo-catalog-filters-applied-reset),
div:has(> .regiondo-catalog-filters-mobile-badge),
.regiondo-catalog-filters-mobile-button,
.regiondo-catalog-filters-sliding-drawer { display: none !important; }

/* Selo "Booking Software by Regiondo" (link para regiondo.pt/.com): escondido. */
div:has(> a[href^="https://regiondo."]), a[href^="https://regiondo."] { display: none !important; }

/* Etiqueta "Segurança COVID-19": escondida em todo o lado. */
.regiondo-product-label-covid19, .regiondo-product-information-item-covid19 { display: none !important; }

:host, .MuiScopedCssBaseline-root {
  font-family: "Barlow", system-ui, sans-serif !important;
  color: var(--ink, #161a24);
}
.MuiTypography-root, .MuiInputBase-root, .MuiInputBase-input, .MuiFormLabel-root,
.MuiButtonBase-root, .MuiMenuItem-root, .MuiAutocomplete-option, .MuiChip-root,
.MuiOutlinedInput-notchedOutline legend {
  font-family: "Barlow", system-ui, sans-serif !important;
}

/* ---------- Grelha (alinhada com o .container e o gap de 28px de .cards) ---------- */
.regiondo-catalog { padding: 0 !important; background: transparent !important; }
.regiondo-catalog-list { margin: 0 -14px !important; }
.regiondo-catalog-list > div { padding: 14px !important; }
/* Desktop: 3 colunas a ocupar toda a largura do .container (o widget limita-as a 400px). */
@media (min-width: 1101px) {
  .regiondo-catalog-list > div { width: 33.3333% !important; max-width: 33.3333% !important; }
}
/* O link à volta de cada cartão traz uma sombra difusa (contorno cinzento): remover. */
a:has(> .regiondo-list-product) { box-shadow: none !important; }

/* ---------- Cartões de produto (.card) ---------- */
.regiondo-list-product {
  border: 0 !important;
  border-radius: 0 !important;
  background: #fff !important;
  box-shadow: 0 1px 0 var(--line) !important;
  overflow: hidden;
  transition: transform .45s var(--ease), box-shadow .45s var(--ease) !important;
}
/* O Regiondo desenha um contorno cinzento num ::before por cima do cartão. */
.regiondo-list-product::before { display: none !important; }
.regiondo-list-product:hover {
  transform: translateY(-6px);
  box-shadow: 0 24px 40px -24px rgba(37, 64, 143, .5) !important;
}
.regiondo-list-product > div:first-child { overflow: hidden; background: var(--lima); }
.regiondo-list-product-image { transition: transform 1.2s var(--ease) !important; }
.regiondo-list-product:hover .regiondo-list-product-image { transform: scale(1.06); }
.regiondo-list-product-content {
  border: 0 !important;
  border-top: 6px solid var(--azulao) !important;
}
.regiondo-list-product-header {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 800 !important;
  font-size: 22px !important;
  line-height: 1.1 !important;
  text-transform: uppercase;
  color: var(--azulao) !important;
}
.regiondo-list-product-description, .regiondo-list-product-description p {
  font-size: 15px !important;
  line-height: 1.55 !important;
  color: var(--muted) !important;
}
.regiondo-list-product-location, .regiondo-list-product-duration { color: var(--muted) !important; }

/* ---------- Preço (.price) ---------- */
.regiondo-list-product-price-label {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 12px !important;
  letter-spacing: .2em;
  text-transform: uppercase;
  color: var(--muted) !important;
}
.regiondo-list-product-price-value {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 800 !important;
  font-size: 26px !important;
  line-height: 1.1 !important;
  color: var(--azulao) !important;
}

/* ---------- Botões (.btn) ---------- */
.MuiButton-root {
  border-radius: 0 !important;
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 15px !important;
  letter-spacing: .05em !important;
  text-transform: uppercase !important;
  box-shadow: none !important;
  transition: background .3s var(--ease), color .3s var(--ease), border-color .3s var(--ease) !important;
}
.MuiButton-contained { background: var(--azulao) !important; color: #fff !important; padding: 12px 20px !important; }
.MuiButton-contained:hover { background: var(--lima) !important; color: var(--azulao) !important; }
.MuiButton-outlined { border: 1.5px solid var(--azulao) !important; color: var(--azulao) !important; background: transparent !important; }
.MuiButton-outlined:hover { background: var(--azulao) !important; color: #fff !important; }
.MuiButton-text { color: var(--azulao) !important; }
.MuiTouchRipple-root { display: none; }

/* ---------- Campos (formulário de visitas escolares) ---------- */
.MuiOutlinedInput-root { border-radius: 0 !important; background: var(--paper) !important; }
.MuiOutlinedInput-notchedOutline { border: 1.5px solid var(--line) !important; border-radius: 0 !important; }
.MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline { border-color: rgba(37, 64, 143, .45) !important; }
.MuiOutlinedInput-root.Mui-focused { background: #fff !important; }
.MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline { border-color: var(--azulao) !important; }
.MuiInputLabel-root { color: var(--muted) !important; font-weight: 600 !important; overflow: visible !important; line-height: 1.25 !important; }
/* O "recorte" da borda tem de ter a mesma fonte/peso da etiqueta, senão a etiqueta fica cortada. */
.MuiOutlinedInput-notchedOutline legend { font-weight: 600 !important; }
.MuiInputLabel-root.Mui-focused { color: var(--azulao) !important; }
.MuiInputAdornment-root, .MuiSvgIcon-root { color: var(--azulao); }

/* ---------- Página de produto ---------- */
.regiondo-product-header {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 800 !important;
  font-size: clamp(30px, 3vw, 44px) !important;
  line-height: 1.05 !important;
  color: var(--azulao) !important;
}
.regiondo-product-details h2.MuiTypography-root, .regiondo-cross-selling-header, .regiondo-reviews-header h2 {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  color: var(--azulao) !important;
}
.regiondo-product-information-item-header {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 14px !important;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: var(--azulao) !important;
}
.regiondo-product-short-description, .regiondo-product-description-body { color: var(--muted); }
.regiondo-product-image, .regiondo-product-gallery img, .regiondo-product-gallery div { border-radius: 0 !important; }
.regiondo-booking-header h1, .regiondo-booking-header h2 {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 800 !important;
  color: var(--azulao) !important;
}

/* ---------- Painel de reserva (.price + formulário) ---------- */
.regiondo-widget {
  background: var(--paper) !important;
  border-top: 6px solid var(--azulao) !important;
  border-radius: 0 !important;
  font-family: "Barlow", system-ui, sans-serif !important;
  color: var(--ink) !important;
}
.regiondo-booking-price-label {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 12px !important;
  letter-spacing: .2em;
  text-transform: uppercase;
  color: var(--muted) !important;
}
.regiondo-booking-price-value {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 800 !important;
  font-size: 32px !important;
  color: var(--azulao) !important;
}
.regiondo-intro-text { color: var(--muted) !important; font-size: 15px !important; }
.regiondo-step__title {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 13px !important;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--azulao) !important;
}
.regiondo-step__value, .regiondo-total__title, .regiondo-total__value { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 700 !important; color: var(--ink) !important; }
.regiondo-total__grandtotal { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 800 !important; color: var(--azulao) !important; }
.regiondo-total__vat { color: var(--muted) !important; }

/* Passos concluídos */
.regiondo-step--selected .regiondo-step__header { background: rgba(37, 64, 143, .06) !important; }

/* Horários (como os dias disponíveis do calendário) */
.regiondo-time {
  border-radius: 0 !important;
  border: 1.5px solid var(--line) !important;
  background: #fff !important;
  color: var(--muted) !important;
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  transition: background .25s var(--ease), color .25s var(--ease), border-color .25s var(--ease);
}
.regiondo-time--green { background: var(--lima) !important; border-color: var(--lima) !important; color: var(--azulao) !important; cursor: pointer; }
.regiondo-time--green:hover, .regiondo-time--selected {
  background: var(--azulao) !important;
  border-color: var(--azulao) !important;
  color: #fff !important;
}
.regiondo-times__period { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 700 !important; color: var(--azulao) !important; }

/* Bilhetes (opções, preços e quantidade) */
.regiondo-option__border { border-color: var(--line) !important; border-radius: 0 !important; }
.regiondo-option__name, .regiondo-option__title { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 700 !important; color: var(--ink) !important; }
.regiondo-price, .regiondo-price__regular { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 800 !important; color: var(--azulao) !important; }
.regiondo-qty { border-radius: 0 !important; }
.regiondo-qty__minus, .regiondo-qty__plus {
  border-radius: 0 !important;
  border: 1.5px solid var(--azulao) !important;
  background: #fff !important;
  color: var(--azulao) !important;
  transition: background .25s var(--ease), color .25s var(--ease);
}
.regiondo-qty__minus:hover, .regiondo-qty__plus:hover { background: var(--azulao) !important; color: #fff !important; }
.regiondo-qty__minus svg, .regiondo-qty__plus svg, .regiondo-qty__minus path, .regiondo-qty__plus path { fill: currentColor !important; stroke: currentColor !important; color: inherit !important; }
.regiondo-qty--disabled .regiondo-qty__minus, .regiondo-qty__minus[disabled] { opacity: .35; }
.regiondo-qty input { border-radius: 0 !important; font-family: "Dosis", system-ui, sans-serif !important; font-weight: 700 !important; }
.regiondo-msg-options-error { color: var(--laranja) !important; }

/* Calendário (react-day-picker) */
.DayPicker-Caption { font-family: "Dosis", system-ui, sans-serif !important; font-weight: 700 !important; color: var(--azulao) !important; }
.DayPicker-Weekday, .DayPicker-Weekday abbr {
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 11px !important;
  letter-spacing: .04em;
  text-transform: uppercase;
  text-decoration: none !important;
  color: var(--muted) !important;
}
.DayPicker-Day .day { border-radius: 0 !important; color: var(--muted); font-weight: 600 !important; }
.DayPicker-Day--green .day { background: var(--lima) !important; color: var(--azulao) !important; font-weight: 800 !important; cursor: pointer; }
.DayPicker-Day--green:hover .day { background: var(--azulao) !important; color: #fff !important; }
.DayPicker-Day--selected .day { background: var(--azulao) !important; color: #fff !important; border-color: var(--azulao) !important; }
.DayPicker-Day--today .day { border-color: var(--line) !important; }
.DayPicker-NavButton { filter: none; }

/* Botões próprios do widget de reserva (.btn .btn-az) */
.regiondo-button {
  border-radius: 0 !important;
  background: var(--azulao) !important;
  color: #fff !important;
  font-family: "Dosis", system-ui, sans-serif !important;
  font-weight: 700 !important;
  font-size: 15px !important;
  letter-spacing: .05em !important;
  text-transform: uppercase !important;
  transition: background .3s var(--ease), color .3s var(--ease) !important;
}
.regiondo-button:hover { background: var(--lima) !important; color: var(--azulao) !important; }
.regiondo-addtocart--disabled .regiondo-button { opacity: .45; cursor: not-allowed; }
.regiondo-addtocart--disabled .regiondo-button:hover { background: var(--azulao) !important; color: #fff !important; }

/* ---------- Diálogos, menus, calendário, paginação ---------- */
.MuiPaper-root { border-radius: 0 !important; }
.MuiMenuItem-root.Mui-selected, .MuiAutocomplete-option[aria-selected="true"] { background: rgba(37, 64, 143, .08) !important; }
.MuiPickersDay-root, .MuiPaginationItem-root, .MuiChip-root { border-radius: 0 !important; }
.MuiPickersDay-root.Mui-selected, .MuiPaginationItem-root.Mui-selected {
  background: var(--azulao) !important;
  color: #fff !important;
}
.MuiCheckbox-root.Mui-checked, .MuiRadio-root.Mui-checked, .MuiSwitch-switchBase.Mui-checked { color: var(--azulao) !important; }
.MuiRating-iconFilled { color: var(--laranja) !important; }
.MuiLink-root, a { color: var(--azulao); }
`;
