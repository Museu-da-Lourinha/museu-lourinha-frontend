# Caixa (POS) no backoffice

**Estado:** fases 1, 2 e 3 feitas (10–11/12/2026) · decisões tomadas com o João.

A receção passa a vender no backoffice (bilhetes e loja), como na loja online. O Vendus fica só
como motor fiscal: emite os documentos pela API e comunica-os à AT. A app POS do Vendus fica
instalada na receção como **reserva** (funciona sem internet).

## Decisões

| Tema | Decisão |
|---|---|
| Impressão | A receção tem impressora de talões (80 mm) e impressora normal. O operador escolhe: talão (ESC/POS ou HTML 80 mm) ou A4 (PDF). |
| Terminal de pagamento (TPA) | Não é integrado. O operador escreve o valor no TPA, como hoje, e escolhe "Cartão" no backoffice. |
| Sem internet | Vende-se na app POS do Vendus (reserva). Depois, essas vendas não entram no stock do backoffice: ajuste manual. |
| Abertura e fecho de caixa | Sim, no backoffice: fundo de caixa, entradas e saídas de dinheiro, contagem e relatório do dia. |
| Reembolsos | Notas de crédito emitidas no backoffice pela API (bilheteira, loja e caixa). |
| Caixa no Vendus | Segunda caixa do tipo API, "Receção", separada da "Loja online" (`VENDUS_POS_REGISTER_ID`). |
| IVA da loja | 23% (taxa por produto em `shop_products.vat_rate`; 0% = isento com `VENDUS_SHOP_EXEMPTION`, por omissão M07). |
| Descontos na receção | Não, por agora. |
| Reembolsos: quem | Só a administração. Toda a equipa abre a caixa e vende. |

## O que a API do Vendus permite (v1.1, verificado na documentação)

- `POST /documents/` tipo FR (e FS, se se quiser fatura simplificada), `output`: `pdf_url`, `pdf`, `html`, `escpos`.
- `GET /documents/{id}/?output=html|escpos|pdf_url`: reimprimir; 2.ª via com `output_version=SECOND`.
- Notas de crédito: `type: NC`, cada linha com `reference_document { document_number, document_row }` e `notes` com o motivo.
- Caixa: `POST /registers/{id}/movements/` com `operation` open, close, in, out, point; `type` NU, CD, CC, MBWAY…; devolve o resumo em pdf, html ou escpos.
- `tx_id` em todos os documentos (evita duplicados).
- Nunca enviar `fiscal_id` 999999990 (consumidor final = sem NIF).

## Fases

### Fase 1 · Venda na receção
- Página **Caixa** no backoffice (todos os utilizadores da equipa):
  - bilhetes de hoje: produto, sessão, lugares livres, tipos de bilhete;
  - produtos da loja com stock (pesquisa e código de barras pelo SKU);
  - carrinho com quantidades, NIF, nome e email opcionais;
  - método: numerário (com troco), cartão, MB WAY.
- Ao confirmar, numa só transação:
  - os bilhetes contam para a lotação (uma encomenda `paid` com origem "receção", e os bilhetes ficam já usados);
  - o stock dos produtos desce (movimento de stock "venda receção");
  - Vendus emite a FR na caixa "Receção" e o backoffice imprime o talão ou o PDF.
- Lista **Vendas** (receção + online) com filtro por dia, operador e método.

### Fase 2 · Abertura e fecho de caixa
- Abrir caixa com fundo inicial; entradas e saídas de dinheiro com motivo.
- Fecho: contagem do numerário, diferença para o esperado, totais por método (numerário, cartão, MB WAY).
- Relatório do dia (impressão em talão ou A4) e registo no Vendus (`movements` open/close).
- Não se vende com a caixa fechada.

### Fase 3 · Reembolsos e notas de crédito
- Botão "Anular / reembolsar" numa venda ou encomenda: total ou por linhas.
- Emite NC no Vendus a referir a FR original; anula os bilhetes, repõe o stock.
- Reembolso em numerário entra como saída na caixa do dia; online continua pela ifthenpay.
- Substitui o aviso atual "a fatura tem de ser anulada no Vendus com uma nota de crédito".

## Novas tabelas (migração, nas duas bases de dados)

- `till_sessions`: abertura e fecho (quem, quando, fundo inicial, contado, esperado, diferença).
- `till_movements`: entradas e saídas de dinheiro (sessão, tipo, valor, motivo, quem).
- `pos_sales` + `pos_sale_lines`: vendas da receção (sessão, operador, método, total, cliente, documento Vendus, estado).
- `credit_notes`: notas de crédito (venda ou encomenda de origem, linhas, valor, motivo, documento Vendus).

## A confirmar com o Museu

- IVA dos bilhetes (provável M07, `VENDUS_TICKET_TAX`).
- Quem pode fazer o fecho de caixa (proposta: toda a equipa).

## Fase 1 · o que ficou feito

- Backoffice → Caixa → **Vender** (`/backoffice/caixa`) e **Vendas da receção** (`/backoffice/caixa/vendas`).
- Tabelas `pos_sales` e `pos_sale_lines`; `orders.pos_sale_id` liga os bilhetes vendidos na receção (migração 0017).
- Bilhetes de hoje: contam para a lotação, ficam já usados, não recebem email nem fatura da loja online.
- Loja: o stock desce com um movimento "Caixa · venda n.º N".
- Fatura-Recibo no Vendus (`C<n.º>`), talão 80 mm (HTML do Vendus, 2.ª via) ou PDF A4; falhas repetidas pela tarefa agendada.
- Sem Vendus ligado, a venda fica registada sem fatura (aviso na caixa).

## Fases 2 e 3 · o que ficou feito

- **Abertura e fecho** (`/backoffice/caixa/sessao`, histórico em `/backoffice/caixa/sessoes`), toda a equipa:
  - abrir com o fundo de caixa; só uma caixa aberta de cada vez; sem caixa aberta não se vende;
  - entradas e saídas de numerário com motivo (a saída não pode passar do numerário na gaveta);
  - fecho com contagem: esperado = fundo + vendas em numerário + entradas − saídas − devoluções em numerário; diferença guardada;
  - relatório imprimível; abertura, fecho, entradas e saídas registadas também no Vendus (sem bloquear se falhar).
- **Devoluções** (só administração), na página da venda: por linhas ou tudo; numerário (sai da caixa aberta), cartão (TPA) ou MB WAY.
  - Loja: o stock volta (movimento "devolucao"). Bilhetes: anulados e lugares libertados.
  - Nota de crédito (NC) no Vendus a referir a FR original e a linha. Se a FR ainda não existe, a NC fica pendente e sai depois dela (tarefa agendada).
  - Venda anulada por inteiro antes de ter fatura: não há FR nem NC.
- **Encomendas online:** "Anular e reembolsar" passa a emitir a NC no Vendus automaticamente. As encomendas da receção reembolsam-se na venda.
- Migração 0018: `till_sessions`, `till_movements`, `credit_notes`, `pos_sales.till_session_id`, `pos_sale_lines.refunded_qty`.
- Por testar com o Vendus (bloqueado pelo ATCUD): emissão real da NC e dos movimentos de caixa.
