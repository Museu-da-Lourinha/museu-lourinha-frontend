# Plano: Bilheteira própria com ifthenpay (substituir o Regiondo)

Branch: `feature/bilheteira-ifthenpay` (a partir de `redesign/prototipo`, onde está o site novo).
Estudo de base: https://claude.ai/artifact/CscHF5Jjj1LHxf9tZffiBV (30/11/2026).

## Estado atual: Regiondo no site publicado (09/12/2026)

Sem as chaves da ifthenpay, o site publicado volta a usar o **widget do Regiondo** na Bilheteira, com o estilo do site (`RegiondoWidget` + `regiondo-theme.ts`). Todo o código da bilheteira própria continua no `main`; só está desligado.

- **Interruptor:** `NEXT_PUBLIC_BILHETEIRA` no Vercel, lido em `src/lib/features.ts` (`SITE_V2`). `regiondo` (Production) mostra o widget e esconde todo o site v2: bilheteira própria, Loja do Museu e área de sócio (páginas em 404, links fora do menu, rodapé, Ser Guardião, sitemap e pesquisa) e, no backoffice, Estatísticas, Bilheteira, Sócios e Loja (e as tarefas do sino que lhes dizem respeito). Ser Guardião volta aos pedidos por email, como no protótipo. `propria` (Preview e `.env.local`) liga tudo.
- **Branch `site_v2`:** o estado completo do site v2 em 09/12/2026, antes deste interruptor.
- **Ponto de restauro:** tag git `bilheteira-propria-v1` (commit 5ab283e), o último estado com a bilheteira própria ligada em produção.
- **Para voltar à bilheteira própria:**
  1. Pôr no Vercel (Production) `IFTHENPAY_GATEWAY_KEY`, `IFTHENPAY_ANTI_PHISHING_KEY` e `IFTHENPAY_BACKOFFICE_KEY`, e ativar o callback.
  2. Mudar `NEXT_PUBLIC_BILHETEIRA` para `propria` e fazer redeploy (é uma variável `NEXT_PUBLIC`, entra no build).
  3. Testar uma compra real de baixo valor e o email do bilhete.
- **Estudo de custos** (hoje vs. Vercel + ifthenpay + Vendus + Microsoft 365): `docs/custos-site-museu.html`.

## Objetivo

O visitante compra bilhetes no site do Museu, escolhe data e sessão, paga com **MB WAY, referência Multibanco ou cartão** (ifthenpay) e recebe por email os bilhetes com QR code. A fatura é emitida na receção do Museu. O Regiondo deixa de ser usado.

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
               └─▶ Email (bilhetes com QR; fatura emitida à mão na receção)
                                  │
Balcão ──▶ /[locale]/bilheteira/checkin (protegido) ──▶ marca bilhete como usado
```

- **Tudo no servidor** (Route Handlers do Next.js, runtime Node, no Vercel). Nenhuma chave da ifthenpay ou da faturação chega ao browser.
- **Pagamento**: começar pelo **Pay by Link / Pinpay** (página alojada da ifthenpay com os três métodos). É o mais rápido e o Museu não toca em dados de cartão. MB WAY direto na página (API MB WAY v2, sem redirect) fica como melhoria na fase 5.
- **Confirmação**: só o callback da ifthenpay marca a encomenda como paga. O redirect de sucesso só mostra "a confirmar…". Uma tarefa diária reconcilia encomendas pendentes com o estado na ifthenpay.
- **Sem Strapi** (decisão de 01/12/2026): a bilheteira não usa o Strapi. Catálogo, encomendas e bilhetes ficam na nossa base de dados; a gestão faz-se num **backoffice próprio dentro da app Next.js** (`/backoffice`, ver abaixo). A ifthenpay só trata do pagamento: o backoffice dela mostra pagamentos recebidos, mas não sabe nada de bilhetes, sessões, lotação ou check-in.
- **Alojamento e base de dados** (decisão de 01/12/2026): tudo em **Next.js** (sem backend Django separado), alojado no **Vercel Pro** (o plano Hobby não permite uso comercial, e vender bilhetes é uso comercial). Base de dados **Neon Postgres, plano gratuito**, ligada pelo Vercel Marketplace, com **cópia de segurança diária própria** (pg_dump agendado) para compensar o histórico de restauro curto do plano gratuito. O código não depende de funcionalidades exclusivas do Vercel, para se poder mudar de alojamento.
- **Faturação**: manual, na receção do Museu, no dia da visita (ver fase 3). Se no futuro houver software certificado com API, acrescenta-se a emissão automática depois do pagamento.

## Dados

| Entidade | Campos principais | Onde |
|---|---|---|
| Produto | slug, nome PT/EN, descrição, imagem, grupo (público/escolas), ativo | Base de dados (`products`), gerido no backoffice |
| Tipo de bilhete | produto, nome PT/EN, preço, IVA/código de isenção | idem |
| Sessão | produto, dias da semana, horários, lotação, antecedência mínima | idem; datas encerradas/exceções no backoffice |
| Encomenda | id, estado (pendente/paga/expirada/reembolsada), linhas, total, método, ref. ifthenpay, email, nome, NIF opcional, idioma | Base de dados (Postgres) |
| Bilhete | encomenda, código único (QR), estado (válido/usado), usado_em | Base de dados |
| Documento fiscal | encomenda, nº, ATCUD, PDF, estado de emissão | Base de dados + software de faturação |

Os produtos e preços hoje no Regiondo (10 produtos, p.ex. Visita Simples com 7 tipos de bilhete) passam para o ficheiro/Strapi.

## Fases

### Fase 0 · Preparação (bloqueia o resto)
- [ ] Contrato ifthenpay: Gateway Key (Pay by Link), chave anti-phishing, conta de testes, confirmar taxas (Multibanco) e certificação PCI.
- [ ] Contabilista: fatura manual na receção com pagamento antecipado (prazos, quem não comparece), códigos de isenção de IVA por produto.
- [ ] Museu: lotação por sessão e produto, política de reembolso/cancelamento, termos e condições, entidade RAL.
- [ ] Aprovar dependências novas (ver abaixo).

### Fase 1 · Catálogo e escolha (front-end) — feita (01/12/2026)
- [x] Modelo de dados (`src/data/bilheteira.ts`), gerado a partir do Regiondo: 10 produtos, tipos de bilhete, preços, horários, lotação e antecedência.
- [x] Página Bilheteira com separadores (Público em geral / Escolas) e cartões (`.card`); página de produto `/bilheteira/[produto]` com calendário, horário, quantidades, resumo e dados do comprador.
- [x] Lógica partilhada com o servidor: `src/lib/bilheteira/{catalog,availability,order}.ts` (datas, encerramentos, mínimos/máximos, lotação, total).
- [x] Escolas: mostram preços e "Pedir marcação" (formulário em `/visitar#visitas-escolares`), conforme D5.
- [x] PT e EN. Atrás da flag `NEXT_PUBLIC_BILHETEIRA=propria`; sem ela, fica o widget do Regiondo.
- [ ] Museu: traduções EN dos textos dos produtos (o Regiondo só os tem em PT) e revisão da microcopy nova.

### Fase 2 · Encomendas e pagamento — código feito (01/12/2026), falta testar com a ifthenpay
- [x] Base de dados: esquema Drizzle (`src/lib/db/schema.ts`: orders, order_lines, tickets, payment_events), migrações em `drizzle/`, `npm run db:migrate`. Em dev: Postgres local.
- [x] `POST /api/bilheteira/orders`: valida (zod), recalcula com o catálogo, verifica lotação numa transação com lock por sessão (testado: 10 pedidos em simultâneo para 6 lugares → 6 vendidos), reserva os lugares (`BILHETEIRA_HOLD_MINUTES`, 60 por omissão) e devolve o link ifthenpay. Bilhetes gratuitos ficam pagos logo.
- [x] `GET /api/bilheteira/ifthenpay/callback`: chave anti-phishing (tempo constante), valor exato, idempotente, tudo registado em `payment_events`. Pago depois de expirar sem lugar → fica pago com `needs_attention` (para reembolso no backoffice).
- [x] Página da encomenda `/bilheteira/encomenda/[id]?t=…` (retorno da ifthenpay): a confirmar (atualiza sozinha) / paga com códigos dos bilhetes / cancelada / expirada.
- [x] `GET /api/bilheteira/cron` (Vercel Cron, 15 em 15 min, `CRON_SECRET`): reconciliação com a List of Payments das últimas 48 h + expiração e desativação de links.
- [x] Pagamento simulado para desenvolvimento (`PAYMENT_PROVIDER=mock`; nunca em produção).
- [ ] Com a conta de testes ifthenpay: confirmar o valor de REQUEST_STATUS para desativar links, o formato do `amount` na List of Payments, e se o callback de Pay by Link só chega em pagamentos concluídos.
- [ ] Ativar o callback na ifthenpay (backoffice ou API "Activate Callback") com o URL acima.
- [ ] Cópia de segurança diária da base de dados (GitHub Actions + pg_dump).

### Fase 3 · Bilhetes e email — feita (01/12/2026)
- [x] **Sem faturação automática** (decisão de 01/12/2026): a fatura é emitida à mão na receção do Museu, no dia da visita, com o NIF que o comprador indicou. O email e a página da encomenda dizem isso. O backoffice regista o n.º da fatura (`invoice_ref`, `invoiced_at`). A confirmar com o contabilista: prazo de emissão quando o pagamento é feito antes da visita e o caso de quem paga e não vem.
- [x] QR por bilhete (`qrcode`, conteúdo = código aleatório do bilhete), na página da encomenda e no email.
- [x] Email com os bilhetes (`resend`): enviado logo após a confirmação do pagamento (depois da resposta à ifthenpay), com QR inline; sem `RESEND_API_KEY` grava o HTML numa pasta temporária (desenvolvimento).
- [x] Repetição automática: a tarefa agendada reenvia emails que falharam (até 5 tentativas).
- [ ] Domínio de envio verificado no Resend (registos DNS de museulourinha.org) e `BILHETEIRA_EMAIL_FROM` (ex. `Museu da Lourinhã <bilheteira@museulourinha.org>`).
- [ ] Museu: rever os textos do email (PT) e as traduções EN.

### Fase 4 · Backoffice (`/backoffice`, na app Next.js) — primeira versão feita (01/12/2026)
O backoffice é do Museu todo, não só da bilheteira: menu lateral por temas (`src/lib/backoffice/nav.ts`), com a bilheteira em `/backoffice/bilheteira/…`. Próximos temas previstos: Loja online, conteúdos do site.

**Conteúdos do site no backoffice, sem Strapi** (decisão de 01/12/2026):
- [x] Destaques (pop-up da homepage): tabela `site_highlights`, `/api/site/destaque`, backoffice → Site → Destaques (PT/EN, datas, imagem, botão). Substitui `public/destaques.json`.
- [ ] Notícias / convocatórias, eventos, avisos: falta o desenho (não existe no protótipo) e a decisão de onde aparecem.
- [x] Imagens: `src/lib/media/storage.ts` — Vercel Blob em produção (`BLOB_READ_WRITE_TOKEN`), pasta `.uploads/` em desenvolvimento; reduzidas e comprimidas com `sharp` ao carregar.
- [x] Equipa de investigação (página Investigação Científica): tabela `team_members` (carga inicial `npm run team:seed`, igual ao protótipo), backoffice → Site → Equipa de investigação (adicionar, editar, fotografia, enquadramento, ordem, esconder, remover). A página atualiza ao gravar; se a base de dados falhar, mostra a equipa do ficheiro.
- [x] Projetos de investigação e Produção científica (mesma página): tabelas `research_projects` (PT/EN, a decorrer/passados) e `publications` (referência única para PT/EN, por ano; capas dos livros carregáveis). Carga inicial `npm run research:seed`, igual ao protótipo exceto: espaço antes de "Ver artigo" numa referência de 2023 e uma referência de 2021 que estava partida em duas linhas, agora junta. Os números da secção (artigos, livros, período) são calculados. Backoffice → Site → Projetos de investigação / Produção científica.
- [x] Página Investigação Científica em inglês igual à portuguesa: números da Produção Científica, Laboratório (texto traduzido por nós — **rever com o Museu**), Coleções com a mesma organização (introdução da Paleontologia traduzida por nós — **rever**), "Conservation" acrescentada, títulos "Publications" e "Scientific Output" (antes "Scientific Articles"). Dados corrigidos: descrições PT/EN do projeto XTalEggs estavam trocadas; períodos em inglês em falta em 3 projetos; "Nenhum" → "None".
- [x] Login (Better Auth, email + password, sem registo público). Papéis: **Administração** (tudo) e **Receção** (check-in, encomendas, fatura, reenvio de email). Primeira conta: `npm run backoffice:admin -- <email> <nome> <password>`.
- [x] Painel: receita, encomendas, visitantes e valor médio (7/30/90/365 dias), receita por dia, por visita e por método de pagamento, sessões de hoje, alertas (pago sem lugar, email por enviar).
- [x] Sessões: vendidos, a aguardar pagamento, livres e entradas, por sessão.
- [x] Encomendas: pesquisa (n.º, nome, email, NIF), filtros, exportação CSV (Excel PT); detalhe com bilhetes, histórico (pagamentos + ações no backoffice).
- [x] Check-in: código escrito, leitor de QR USB/Bluetooth, ou câmara (Chrome/Android; no iPhone usar leitor ou teclado). Avisa bilhete já usado, de outro dia, anulado; anular entrada.
- [x] Fatura manual: mostra o NIF e regista o n.º da fatura.
- [x] Anular/reembolsar (Administração): anula bilhetes e liberta lugares; o dinheiro devolve-se no backoffice da ifthenpay ou por transferência. Com as chaves, passa a chamar a API Refund.
- [x] Utilizadores (Administração): criar, mudar papel, bloquear, mudar password. Ações registadas em `audit_log`.
- [x] **Catálogo editável** (Administração): tabelas `products`, `ticket_types`, `closures`; carga inicial com `npm run catalog:seed` (a partir de `src/data/bilheteira.ts`, nunca sobrepõe edições). Ecrãs: Catálogo (visitas: nome PT/EN, separador, visível/oculta, imagem, dias, horários, lotação, antecedência, duração, textos PT/EN; bilhetes: nome, nota, preço, mín./máx., pessoas por bilhete, à venda) e Datas fechadas (Museu todo ou uma visita, dia todo ou uma sessão, intervalo de datas, motivo). O site e o servidor de encomendas leem da base de dados a cada pedido.
- [ ] Imagens: hoje escreve-se o caminho de uma imagem já no site; carregar imagens novas precisa de armazenamento (ex. Vercel Blob).
- [ ] Reembolso automático pela API da ifthenpay (precisa da Backoffice Key).

### Fase 5 · Lançamento e remoção do Regiondo
- [ ] Testes em ambiente de testes ifthenpay (MB WAY, Multibanco, cartão, expiração, callback repetido, falha de faturação).
- [ ] Período em paralelo: a loja própria ativa atrás de uma flag (`NEXT_PUBLIC_BILHETEIRA=propria|regiondo`), Regiondo ainda disponível.
- [ ] Remover `RegiondoWidget`, `regiondo-theme.ts`, o script externo e as referências ao Regiondo; desativar produtos no Regiondo e rescindir o contrato (prazo de aviso!).
- [ ] Melhoria opcional: MB WAY direto na página (API MB WAY v2).

## Variáveis de ambiente (servidor)

```
IFTHENPAY_GATEWAY_KEY=          # Pay by Link
IFTHENPAY_ANTI_PHISHING_KEY=    # validação do callback
IFTHENPAY_BACKOFFICE_KEY=       # reconciliação, reembolsos, ativação do callback
IFTHENPAY_MBWAY_KEY=            # fase 5 (opcional)
PAYMENT_PROVIDER=ifthenpay      # mock só em desenvolvimento
BILHETEIRA_HOLD_MINUTES=60
CRON_SECRET=                    # vercel.json: cron diário (o plano Hobby só permite 1×/dia). No Pro, voltar a "*/15 * * * *" (reconciliação ifthenpay e emails de 15 em 15 min). As reservas pendentes libertam os lugares sozinhas quando expiram.

SITE_URL=                       # ex. https://museulourinha.org
DATABASE_URL=
RESEND_API_KEY=
BILHETEIRA_EMAIL_FROM=
BETTER_AUTH_SECRET=             # ≥ 32 caracteres aleatórios (sessões do backoffice)
BETTER_AUTH_URL=                # URL do site
NEXT_PUBLIC_BILHETEIRA=regiondo # 'propria' quando for ao ar
BLOB_READ_WRITE_TOKEN=          # Vercel Blob: imagens e PDFs do backoffice (os PDFs vão diretamente do browser para o Blob)
SCHOOL_VISITS_EMAIL=            # quem recebe os pedidos de visita escolar (por omissão visitasml@museulourinha.org)
```

## Dependências novas (a aprovar)

- Cliente Postgres + ORM leve (p.ex. `drizzle-orm` + driver Neon) para catálogo, encomendas e bilhetes.
- Autenticação do backoffice: `better-auth` (aprovado e instalado). Email/QR: `resend`, `qrcode` (aprovados e instalados).
- `zod` para validar pedidos e callbacks. (Aprovados e instalados: `drizzle-orm`, `postgres` (postgres.js, em vez do driver serverless do Neon: funciona com Neon e com Postgres local), `zod`, `drizzle-kit`.)
- `resend` (ou SMTP do Museu) para emails.
- `qrcode` para gerar os QR dos bilhetes; leitor de QR no check-in (p.ex. `@zxing/browser`) ou só pesquisa manual na 1.ª versão.
- O SDK do software de faturação, se existir (senão `fetch`).
- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (aprovados e instalados, 2026-12-01): arrastar para ordenar listas no backoffice (`components/backoffice/Sortable.tsx`).
- `lucide-react` (aprovado e instalado, 2026-12-01): ícones do backoffice (ex.: lápis para editar).

## Segurança

- Preços e lotação calculados só no servidor.
- Callback: chave anti-phishing, valor exato, encomenda existente e pendente; idempotente; registado.
- Códigos de bilhete aleatórios (não sequenciais); check-in protegido.
- Dados pessoais mínimos (nome, email, NIF opcional); acordos de subcontratação (ifthenpay, faturação, email, base de dados).
- Bilhetes gratuitos (Jornalistas, Menores de 2 anos): com bilhetes pagos, no máximo um gratuito por lugar pago; sem bilhetes pagos, até 2 lugares, uma encomenda destas por email e 3 por IP em 24 h (ficam confirmadas sem pagamento).

## Decisões em aberto

| # | Decisão | Quem |
|---|---|---|
| D1 | ~~Faturação automática~~ → fatura manual na receção (decidido). Confirmar prazos com pagamento antecipado | Contabilista |
| D2 | Códigos de isenção de IVA por produto (para a fatura manual) | Contabilista |
| D3 | Lotação por sessão/produto; aceitar Multibanco para visitas próximas? | Museu |
| D4 | Política de cancelamento/reembolso; bilhetes datados ou abertos | Museu / jurídico |
| D5 | Escolas: pedido de marcação (recomendado) ou compra online | Museu |
| D6 | Check-in com leitor de QR ou só pesquisa | Museu |
| D8 | Vender todos os dias em julho e agosto? (o Regiondo só tem terça a domingo; o Museu abre todos os dias no verão) | Museu |
| D7 | Prazo de rescisão do contrato Regiondo | Museu |
| D10 | Visitas escolares: enviar email automático à escola ao confirmar/recusar? (hoje o Museu responde por email/telefone) | Museu |
| D9 | Jornalistas: reserva online livre (até 2, uma por dia) ou só por pedido/acreditação? | Museu |

## Referências

- Documentação ifthenpay: https://ifthenpay.com/docs/en/
- Pay by Link / Pinpay (API): https://helpdesk.ifthenpay.com/en/support/solutions/articles/79000143271-api-paybylink-pinpay
- MB WAY API v2: https://helpdesk.ifthenpay.com/en/support/solutions/articles/79000141345-api-mbway-v2-rest
- Simple Checkout: https://ifthenpay.com/docs/en/guides/simple-checkout/
