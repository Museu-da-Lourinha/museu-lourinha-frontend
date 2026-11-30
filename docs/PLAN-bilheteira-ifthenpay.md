# Plano: Bilheteira própria com ifthenpay (substituir o Regiondo)

Branch: `feature/bilheteira-ifthenpay` (a partir de `redesign/prototipo`, onde está o site novo).
Estudo de base: https://claude.ai/artifact/CscHF5Jjj1LHxf9tZffiBV (30/11/2026).

## Objetivo

O visitante compra bilhetes no site do Museu, escolhe data e sessão, paga com **MB WAY, referência Multibanco ou cartão** (ifthenpay) e recebe por email o bilhete com QR code e o documento fiscal certificado. O Regiondo deixa de ser usado.

## Fora do âmbito (1.ª versão)

- **Visitas escolares**: continuam como pedido de marcação (formulário em `/visitar#visitas-escolares`) e são faturadas pelo Museu, como hoje. Ver decisão D5.
- Vales de oferta, códigos de desconto, revendedores (GetYourGuide, Viator…), avaliações.
- Venda ao balcão (POS): o balcão continua com o sistema atual.

## Arquitetura

```
Visitante ──▶ /[locale]/bilheteira (Next.js)
               │ escolhe produto, data, sessão, bilhetes
               ▼
           POST /api/bilheteira/orders ──▶ BD: encomenda "pendente" + lugares reservados (15 min / até à expiração)
               │
               ▼
           ifthenpay (Pay by Link: MB WAY · Multibanco · cartão)
               │ pagamento confirmado
               ▼
           GET /api/bilheteira/ifthenpay/callback  (verifica chave anti-phishing, valor e encomenda)
               │
               ├─▶ Software de faturação certificado (API) ──▶ nº, ATCUD, QR, PDF
               └─▶ Email (bilhete com QR + documento fiscal)
                                  │
Balcão ──▶ /[locale]/bilheteira/checkin (protegido) ──▶ marca bilhete como usado
```

- **Tudo no servidor** (Route Handlers do Next.js, runtime Node, no Vercel). Nenhuma chave da ifthenpay ou da faturação chega ao browser.
- **Pagamento**: começar pelo **Pay by Link / Pinpay** (página alojada da ifthenpay com os três métodos). É o mais rápido e o Museu não toca em dados de cartão. MB WAY direto na página (API MB WAY v2, sem redirect) fica como melhoria na fase 5.
- **Confirmação**: só o callback da ifthenpay marca a encomenda como paga. O redirect de sucesso só mostra "a confirmar…". Uma tarefa diária reconcilia encomendas pendentes com o estado na ifthenpay.
- **Faturação**: uma interface `InvoiceProvider` no código, com a implementação do software que o contabilista indicar (InvoiceXpress, Moloni, Vendus ou o que o GEAL já usa). Se a emissão falhar, a encomenda fica marcada e é tentada de novo; nunca se envia bilhete sem documento.

## Dados

| Entidade | Campos principais | Onde |
|---|---|---|
| Produto | slug, nome PT/EN, descrição, imagem, grupo (público/escolas), ativo | Strapi (fase 1: ficheiro `src/data/bilheteira.ts`) |
| Tipo de bilhete | produto, nome PT/EN, preço, IVA/código de isenção | Strapi (idem) |
| Sessão | produto, data, janela (10:00–13:00 / 14:30–18:00), lotação | Gerada a partir do horário do Museu (`museum-hours.ts`) + lotação por produto; exceções no Strapi |
| Encomenda | id, estado (pendente/paga/expirada/reembolsada), linhas, total, método, ref. ifthenpay, email, nome, NIF opcional, idioma | Base de dados (Postgres) |
| Bilhete | encomenda, código único (QR), estado (válido/usado), usado_em | Base de dados |
| Documento fiscal | encomenda, nº, ATCUD, PDF, estado de emissão | Base de dados + software de faturação |

Os produtos e preços hoje no Regiondo (10 produtos, p.ex. Visita Simples com 7 tipos de bilhete) passam para o ficheiro/Strapi.

## Fases

### Fase 0 · Preparação (bloqueia o resto)
- [ ] Contrato ifthenpay: Gateway Key (Pay by Link), chave anti-phishing, conta de testes, confirmar taxas (Multibanco) e certificação PCI.
- [ ] Contabilista: software certificado com API, códigos de isenção de IVA por produto, bilhete-fatura vs fatura-recibo, regra para NIF.
- [ ] Museu: lotação por sessão e produto, política de reembolso/cancelamento, termos e condições, entidade RAL.
- [ ] Aprovar dependências novas (ver abaixo).

### Fase 1 · Catálogo e escolha (front-end)
- [ ] Modelo de dados (`src/data/bilheteira.ts`) com os produtos, tipos e preços atuais.
- [ ] Página Bilheteira com os componentes do site: separadores (Público em geral / Escolas), cartões de produto (`.card`), página de produto, escolha de data (dias de abertura reais), sessão e quantidades (estilo dos `.price`/formulário).
- [ ] Resumo da encomenda e dados do comprador (nome, email, NIF opcional), aceitação dos termos.
- [ ] PT e EN.

### Fase 2 · Encomendas e pagamento
- [ ] Base de dados (Postgres via Vercel Marketplace, p.ex. Neon) e migrações.
- [ ] `POST /api/bilheteira/orders`: valida no servidor (preços nunca vêm do browser), verifica lotação, cria encomenda pendente e devolve o link de pagamento ifthenpay.
- [ ] `GET /api/bilheteira/ifthenpay/callback`: valida chave anti-phishing, valor e id; idempotente; marca paga.
- [ ] Páginas de retorno: sucesso ("a confirmar"), cancelado, erro.
- [ ] Expiração de encomendas pendentes e libertação de lugares (Multibanco: só oferecer se a visita for daqui a ≥ 3 dias, a validar).
- [ ] Reconciliação diária (Vercel Cron).

### Fase 3 · Documento fiscal e email
- [ ] `InvoiceProvider` + implementação do software escolhido; motivo de isenção configurável por tipo de bilhete.
- [ ] Email transacional (p.ex. Resend) com bilhete, QR code e PDF do documento; aviso de que o pagamento aparece como "ifthenpay" no extrato.
- [ ] Reenvio de email e nova tentativa de emissão automática.

### Fase 4 · Operação
- [ ] Página de check-in protegida (telemóvel/tablet no balcão): ler QR com a câmara ou procurar por código/email; marcar como usado.
- [ ] Lista de encomendas (pesquisa, filtro por dia, exportação CSV) para o Museu.
- [ ] Reembolsos: reembolso na ifthenpay + nota de crédito no software de faturação.
- [ ] Termos e condições, política de privacidade e informação RAL no site.

### Fase 5 · Lançamento e remoção do Regiondo
- [ ] Testes em ambiente de testes ifthenpay (MB WAY, Multibanco, cartão, expiração, callback repetido, falha de faturação).
- [ ] Período em paralelo: a loja própria ativa atrás de uma flag (`NEXT_PUBLIC_BILHETEIRA=propria|regiondo`), Regiondo ainda disponível.
- [ ] Remover `RegiondoWidget`, `regiondo-theme.ts`, o script externo e as referências ao Regiondo; desativar produtos no Regiondo e rescindir o contrato (prazo de aviso!).
- [ ] Melhoria opcional: MB WAY direto na página (API MB WAY v2).

## Variáveis de ambiente (servidor)

```
IFTHENPAY_GATEWAY_KEY=          # Pay by Link
IFTHENPAY_ANTI_PHISHING_KEY=    # validação do callback
IFTHENPAY_MBWAY_KEY=            # fase 5 (opcional)
DATABASE_URL=
INVOICE_PROVIDER=               # ex. invoicexpress | moloni
INVOICE_API_KEY=
RESEND_API_KEY=
BILHETEIRA_EMAIL_FROM=
CHECKIN_PASSWORD=               # ou autenticação via Strapi
NEXT_PUBLIC_BILHETEIRA=regiondo # 'propria' quando for ao ar
```

## Dependências novas (a aprovar)

- Cliente Postgres + ORM leve (p.ex. `drizzle-orm` + driver Neon) para encomendas.
- `zod` para validar pedidos e callbacks.
- `resend` (ou SMTP do Museu) para emails.
- `qrcode` para gerar os QR dos bilhetes; leitor de QR no check-in (p.ex. `@zxing/browser`) ou só pesquisa manual na 1.ª versão.
- O SDK do software de faturação, se existir (senão `fetch`).

## Segurança

- Preços e lotação calculados só no servidor.
- Callback: chave anti-phishing, valor exato, encomenda existente e pendente; idempotente; registado.
- Códigos de bilhete aleatórios (não sequenciais); check-in protegido.
- Dados pessoais mínimos (nome, email, NIF opcional); acordos de subcontratação (ifthenpay, faturação, email, base de dados).

## Decisões em aberto

| # | Decisão | Quem |
|---|---|---|
| D1 | Software de faturação certificado e documento a emitir (bilhete como fatura vs fatura-recibo) | Contabilista |
| D2 | Códigos de isenção de IVA por produto | Contabilista |
| D3 | Lotação por sessão/produto; aceitar Multibanco para visitas próximas? | Museu |
| D4 | Política de cancelamento/reembolso; bilhetes datados ou abertos | Museu / jurídico |
| D5 | Escolas: pedido de marcação (recomendado) ou compra online | Museu |
| D6 | Check-in com leitor de QR ou só pesquisa | Museu |
| D7 | Prazo de rescisão do contrato Regiondo | Museu |

## Referências

- Documentação ifthenpay: https://ifthenpay.com/docs/en/
- Pay by Link / Pinpay (API): https://helpdesk.ifthenpay.com/en/support/solutions/articles/79000143271-api-paybylink-pinpay
- MB WAY API v2: https://helpdesk.ifthenpay.com/en/support/solutions/articles/79000141345-api-mbway-v2-rest
- Simple Checkout: https://ifthenpay.com/docs/en/guides/simple-checkout/
