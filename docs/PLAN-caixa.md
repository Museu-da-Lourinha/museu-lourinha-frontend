# Caixa (POS) no backoffice

**Estado:** plano · 10/12/2026 · decisões tomadas com o João.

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
| Caixa no Vendus | Segunda caixa do tipo API, "Receção", separada da "Loja online". |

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

- IVA dos produtos da loja (por produto: `shop_products.vat_rate` já existe) e dos bilhetes (provável M07).
- Descontos na receção (ex.: sócios, professores)? Por agora não.
- Quem pode fazer fecho de caixa e reembolsos: proposta, toda a equipa abre e vende; só a administração reembolsa.
