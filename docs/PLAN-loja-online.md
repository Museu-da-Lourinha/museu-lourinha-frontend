# Plano: Loja Online do Museu (gerida no backoffice)

Branch: `feature/loja-online` (a partir de `main`, 08/12/2026).
Referência: **Rijksmuseum Shop** (rijksmuseumshop.nl), na estrutura e na forma de navegar. O aspeto segue o design system do site (Dosis/Barlow, cores por área, hierarquia "British Museum"). Não se copia o visual da Rijksmuseum.

## Objetivo

O visitante compra produtos da loja do Museu no site, escolhe **envio por correio ou levantamento no Museu** e paga com **MB WAY, referência Multibanco ou cartão** (ifthenpay, a mesma da bilheteira).

**Tudo o que é conteúdo ou configuração da loja edita-se no backoffice, sem mexer em código:**
- produtos, fotos, preços, stock, categorias e coleções;
- banners e destaques;
- portes de envio e códigos de desconto;
- textos das páginas de informação.

O código só define a estrutura.

Regra que se mantém (CLAUDE.md): **não se inventam produtos nem preços**. O site arranca vazio, com as 7 categorias já aprovadas. Os produtos e preços são carregados pelo Museu.

## O que tiramos da Rijksmuseum Shop (visto a 08/12/2026)

| Rijksmuseum | Na Loja do Museu da Lourinhã |
|---|---|
| Menu de topo por **categorias** (Books, Prints, Living, Leisure, Accessories) com **subcategorias** numa segunda barra | Categorias e subcategorias aprovadas (Crianças, Família, Livros, Produtos Locais, T-shirts, Têxtil, Sugestões Presentes), editáveis no backoffice |
| Entradas **transversais**: "Current" (exposições), "Artists", "Gift ideas" | **Coleções**: um produto pode estar em várias. Exemplos: "Paleontologia", "Arqueologia", "Etnografia", "Jardim Jurássico" (com as cores de cada área), "Exposição temporária", "Ideias de presente", "Natal". O Museu cria as que quiser. |
| Página inicial da loja feita de **blocos grandes com foto, título, subtítulo e botão** ("Discover the collection") | Banners editáveis (imagem, título, subtítulo, botão, link, datas de início/fim) e ordem dos blocos escolhida no backoffice |
| Página de categoria com **banner (foto + texto de introdução)**, barra de subcategorias e grelha | Igual. Banner e texto por categoria, no backoffice. |
| Cartão de produto: foto, nome, subtítulo, preço, selo **"New"**, favorito | Foto, nome, subtítulo, preço (com preço riscado em promoção), selos **Novo / Promoção / Esgotado** |
| Página de produto: galeria com miniaturas, nome + subtítulo, **"In stock"**, preço, botão grande, 3 garantias ("supports the Rijksmuseum", envio, pagamento seguro), **tabela de características** (referência, dimensões, idioma…), descrição | Igual. A tabela de características é livre (chave/valor: ISBN, páginas, tamanho, material…), mais "Produtos relacionados" e ligação à exposição ou coleção do Museu de onde o produto vem. |
| Rodapé de serviço: Delivery FAQ, Payment, Return policy, Terms, Privacy | Páginas **Envios**, **Pagamentos**, **Trocas e devoluções**, **Termos e condições de venda**, com o texto editável no backoffice, mais Privacidade e Livro de Reclamações (já existem) |
| Conta de cliente, favoritos, Pinterest, etc. | **Fora da 1.ª versão** (ver abaixo) |

## Fora do âmbito (1.ª versão)

- **Coleções: o Museu não as quer (08/12/2026).** Saíram da loja e do backoffice; as tabelas `shop_collections` e `shop_product_collections` ficam na base de dados, sem uso.

- Conta de cliente com login. A compra é sem registo; o cliente recebe por email o link da encomenda, como na bilheteira.
- Lista de favoritos, avaliações, vales de oferta e newsletter.
- Sincronização de stock com a caixa da loja física (POS). O stock é gerido à mão no backoffice (ver D6).
- Faturação automática: as faturas emitem-se à mão (D1).

## Arquitetura (reaproveita a bilheteira)

```
Visitante ──▶ /[locale]/loja …  (Next.js, PT/EN)
               │ navega, junta ao carrinho (guardado no browser)
               ▼
           POST /api/loja/orders ──▶ BD: encomenda "pendente" + stock reservado (até expirar)
               │  recalcula tudo no servidor: preços, promoções, portes, desconto, stock
               ▼
           ifthenpay Pay by Link (MB WAY · Multibanco · cartão)   ← mesmo fornecedor da bilheteira
               │ pagamento confirmado
               ▼
           callback ifthenpay ──▶ encomenda "paga" ──▶ email ao cliente + aviso ao Museu
               │
               ▼
           Backoffice › Loja › Encomendas: preparar → enviar (n.º de seguimento) / pronta para levantar → entregue
```

O que já existe e se reaproveita:
- `src/lib/bilheteira/payments/*` (ifthenpay e mock).
- Email com Resend.
- Upload de imagens para o Vercel Blob (`ImageField`, `image-field.ts`).
- `Sortable` para ordenar listas.
- `audit_log`.
- O cron diário, para expirar encomendas e libertar stock.
- O padrão de páginas e ações do backoffice.
- A página Estatísticas, que passa a ter um bloco "Loja".

**Pagamentos.** A loja usa uma série própria de números de encomenda (ex.: começa em 500001), para o callback da ifthenpay distinguir bilhetes de loja. Falta confirmar com a ifthenpay se fica na mesma conta e chave ou noutra (D5).

## Páginas públicas (PT e EN)

| Rota | Conteúdo |
|---|---|
| `/loja` | Banners · categorias em mosaico · coleções em destaque · "Novidades" · faixa de garantias (portes, levantamento no Museu, pagamento seguro, "a sua compra apoia o Museu") |
| `/loja/[categoria]` e `/loja/[categoria]/[sub]` | Banner + introdução · barra de subcategorias · ordenar (novidades, preço ↑/↓, nome) · filtros simples (subcategoria, coleção, preço, só com stock) · grelha |
| `/loja/colecao/[slug]` | Coleção transversal (com a cor da área, quando é uma das quatro áreas) |
| `/loja/produto/[slug]` | Galeria · variantes (ex.: tamanho de t-shirt) · stock · quantidade · adicionar ao carrinho · garantias · características · descrição · relacionados |
| `/loja/carrinho` (+ gaveta lateral) | Linhas, quantidades, código de desconto, subtotal, portes estimados |
| `/loja/checkout` | Contacto · NIF (opcional, para fatura) · entrega (envio ou levantamento) · morada · mensagem de oferta · aceitar termos (+ "tenho 18 anos" se houver bebidas alcoólicas) → pagamento |
| `/loja/encomenda/[id]` | Estado da encomenda (link secreto, como na bilheteira) |
| `/loja/info/[pagina]` | Envios, Pagamentos, Trocas e devoluções, Termos de venda |

Também:
- Volta a aparecer "Loja Online" no menu e no rodapé; a página atual de categorias é substituída.
- Os produtos entram na pesquisa do site.
- SEO: dados estruturados `Product` e `BreadcrumbList`.
- Movimento: `reveal` e `stagger` como no resto do site, e `prefers-reduced-motion` respeitado.

## Backoffice (novo grupo "Loja")

| Página | O que o Museu faz lá |
|---|---|
| **Produtos** | Criar, editar e duplicar · rascunho/publicado · PT/EN · várias fotos ordenáveis · preço e preço promocional (com datas) · taxa de IVA · referência/EAN/ISBN · peso (para portes) · **variantes** com stock próprio · categorias e coleções (várias) · "Novo até" · características (chave/valor) · relacionados · marcas "só levantamento no Museu" e "bebida alcoólica (18+)" |
| **Stock** | Lista rápida com stock por produto/variante, alertas de stock baixo e acertos com motivo (entrada, quebra, venda na loja física), que ficam em histórico |
| **Categorias** | Árvore categoria › subcategoria · ordem · banner e texto de introdução · mostrar no menu ou não |
| **Coleções** | Nome, imagem, texto e cor da área · produtos e a sua ordem |
| **Montra** (página inicial da loja) | Banners com datas, blocos e a sua ordem, "Novidades" automáticas ou escolhidas à mão |
| **Encomendas** | Filtros por estado e data · detalhe · alterar estado (cada mudança envia email ao cliente) · n.º de seguimento · guia de preparação para imprimir · referência da fatura · cancelar/reembolsar (repõe stock) · exportar CSV |
| **Envios** | Zonas (Portugal continental, Açores/Madeira, UE, resto do mundo, ativas ou não) · tabelas por peso · portes grátis a partir de X € · levantamento no Museu ligado ou desligado |
| **Descontos** | Códigos em % ou € · valor mínimo · validade · limite de utilizações · só para algumas categorias (ex.: Guardiões) |
| **Definições e textos** | Loja aberta/fechada (modo "em breve") · email que recebe as encomendas · aviso no topo da loja · limite de stock baixo · textos das páginas de informação e das garantias |

Permissões:
- **Administração**: tudo.
- **Receção**: pode ver e tratar encomendas (preparar, entregar levantamentos), mas não mexe em preços nem no catálogo.

## Dados (novas tabelas, Drizzle/Neon)

- `shop_categories` (árvore com `parent_id`)
- `shop_collections`
- `shop_products`
- `shop_product_images`
- `shop_variants` (stock e preço próprios opcionais)
- `shop_product_categories`, `shop_product_collections`, `shop_related`
- `shop_orders` (estados: pendente, paga, em preparação, enviada, pronta para levantar, entregue, cancelada, reembolsada) e `shop_order_lines`. As linhas guardam nome, preço e IVA no momento da compra.
- `shop_stock_movements` (venda, reserva, libertação, acerto)
- `shop_shipping_zones`, `shop_shipping_rates`
- `shop_discounts`
- `shop_banners`
- `shop_settings`
- `shop_pages` (textos legais, PT/EN)

Valores em cêntimos, como na bilheteira. A reserva de stock usa transações, para não se vender o último exemplar duas vezes.

## Fases

### Fase 0 · Decisões e maquete
- Fechar D1–D8 com o Museu.
- Maquete de 3 ecrãs (montra da loja, categoria e produto) no estilo do site, para aprovar antes de construir.

### Fase 1 · Catálogo no backoffice · **feita (08/12/2026)**
- Tabelas e migrações.
- Produtos, variantes, fotos, categorias (já com as 7 aprovadas), coleções e stock.
- **Permite ao Museu começar logo a carregar produtos**, com a loja ainda fechada.
- O que ficou feito:
  - Migração `drizzle/0011_loja.sql` e `npm run shop:seed` (7 categorias com subcategorias e 4 coleções das áreas; só em tabelas vazias, sem produtos nem preços).
  - Backoffice › Loja Online (só Administração): Produtos (lista com filtros, criar, editar, duplicar, apagar; rascunho/publicado; fotos várias e ordenáveis; variantes; categorias; coleções; características), Stock (acertos com motivo e histórico, filtro de stock baixo), Categorias (árvore ordenável, banner, texto e cor) e Coleções (ordem dos produtos).
  - Stock baixo: 3 ou menos (`LOW_STOCK` em `src/lib/shop/catalog.ts`; passa para Definições na Fase 4).
  - Fica para depois: produtos relacionados escolhidos à mão (Fase 2 usa os da mesma categoria/coleção) e impedir apagar produtos/variantes com encomendas (Fase 3).
  - Os nomes EN das subcategorias vêm da maquete: confirmar com o Museu.

### Fase 2 · Loja pública (só montra) · **feita (08/12/2026)**
- Montra, categoria, coleção, produto, pesquisa e SEO, em PT/EN, a 1440 e 390 px.
- Fica com "modo em breve" até à Fase 5.
- O que ficou feito:
  - As páginas `/loja-online/…` leem o catálogo publicado (`src/lib/shop/store.server.ts`, em cache com a tag "shop", que o backoffice invalida ao guardar). A maquete (`src/data/loja-maquete.ts`) saiu.
  - Backoffice › Loja Online › Definições: loja aberta/fechada e aviso no topo (tabela `shop_settings`, migração 0012).
  - Fechada: o público vê a página "em breve" com as categorias; as outras páginas dão 404. Quem tem sessão no backoffice vê a loja completa, com uma faixa "Pré-visualização". Fechada, as páginas têm `noindex`.
  - Rascunhos, categorias e coleções ocultas não aparecem. Montra: banners = categorias principais com banner (Fase 4: banners próprios); Novidades = selo "Novo" em vigor, ou os mais recentes.
  - Produto: galeria, opções (variantes) com stock, preço com promoção, avisos "só levantamento" e "18+", características, relacionados (mesma categoria/coleção), dados estruturados `Product` e `BreadcrumbList`.
  - Pesquisa do site: tipo "Loja", só com a loja aberta.
  - O botão "Adicionar ao carrinho" ainda diz que a compra online abre em breve (Fase 3).

### Fase 3 · Carrinho, checkout e pagamento
- Carrinho e checkout.
- Cálculo de portes e descontos no servidor.
- Reserva de stock.
- ifthenpay (mock em desenvolvimento).
- Emails de confirmação ao cliente e de aviso ao Museu.
- Expiração das encomendas pendentes no cron.

### Fase 4 · Gestão de encomendas
- Estados, emails por estado, guia de preparação, levantamentos no Museu.
- Envios, descontos e montra (banners).
- Bloco "Loja" na página Estatísticas: vendas, produtos mais vendidos, stock baixo.

### Fase 5 · Lançamento
- Páginas legais com o texto do Museu.
- Compras de teste reais (MB WAY, Multibanco, cartão; envio e levantamento).
- Testes a 1440/390, sem erros na consola.
- Mostrar "Loja Online" no menu.

## Decisões em aberto

- **D1 · Faturação. Revisto (14/12/2026): automática no Vendus**, caixa "Loja Online" (como os bilhetes). O texto abaixo era a decisão anterior (à mão).
- **D1 (anterior) · Faturação. Decidido (08/12/2026): à mão, por agora.**
  - O Museu emite a fatura no software certificado que já usa, como na bilheteira.
  - O backoffice apoia esse trabalho:
    - O checkout pede o **NIF (opcional)** e o nome/morada de faturação.
    - Em Encomendas há o filtro **"Fatura por emitir"**, com os dados prontos a copiar: cliente, NIF, linhas com IVA de cada uma, portes e desconto.
    - Registam-se o **n.º da fatura** e a data (como `invoiceRef` na bilheteira) e há exportação CSV para a contabilidade.
    - O email de confirmação ao cliente diz que a fatura segue em separado.
  - A ligação automática a InvoiceXpress, Moloni ou Vendus fica para mais tarde, se o volume justificar. O modelo de dados (IVA por linha) já fica preparado para isso.
- **D2 · Envios. Decidido (14/12/2026):** CTT; Portugal e resto do mundo; preços por peso; levantamento no Museu grátis. Tabela de preços (por zona e peso) e valor para portes grátis: a definir pelo Museu no backoffice.
- **D2 (pergunta original) · Envios.**
  - Transportadora (CTT?).
  - Para que zonas se envia: só Portugal, ou também UE e resto do mundo.
  - Preços por peso e a partir de quanto os portes são grátis.
  - Levantamento no Museu grátis?
- **D3 · Bebidas alcoólicas. Decidido (14/12/2026):** vendem-se online; envio só para Portugal (ou levantamento); declaração de maioridade no checkout.
- **D3 (pergunta original) · Bebidas alcoólicas** (aguardente, gin).
  - Vendem-se online?
  - Se sim: declaração de maioridade no checkout e, provavelmente, só envio em Portugal ou só levantamento.
- **D4 · Conta de cliente.**
  - Proposta: sem conta na 1.ª versão (compra como convidado), como na bilheteira.
- **D5 · ifthenpay. Decidido (14/12/2026):** loja e bilhetes com MB WAY e cartão (sem referência Multibanco); Gateway Key própria para quotas e visitas escolares, com Multibanco.
- **D5 (pergunta original) · ifthenpay.**
  - A loja usa a mesma conta e chave da bilheteira, ou outra (contabilidade separada)?
- **D6 · Stock da loja física.**
  - Os mesmos produtos vendem-se ao balcão. Proposta: o stock online é gerido no backoffice, com acertos à mão.
  - Alternativa: um stock só para o online.
- **D7 · Descontos para Guardiões. Decidido (14/12/2026):** por agora, não.
- **D7 (pergunta original) · Descontos para Guardiões** (sócios): na 1.ª versão, ou mais tarde?
- **D8 · Conteúdos do Museu.**
  - Fotos de produto: fundo neutro e igual para todos, para a grelha ficar uniforme.
  - Textos dos produtos.
  - Textos legais: termos de venda, trocas e devoluções com o prazo de 14 dias de livre resolução, e RAL.

## Dependências novas

Nenhuma prevista: reaproveita ifthenpay, Resend, Vercel Blob, Drizzle e zod. Se um dia se ligar a faturação automática, entra o cliente da API, a aprovar na altura.

## Segurança e regras

- O browser nunca define preços: o servidor recalcula tudo a partir da BD.
- A validação do callback é a mesma da bilheteira: chave anti-phishing, valor e número da encomenda.
- Os dados pessoais limitam-se ao necessário para enviar e faturar, e apagam-se como na bilheteira.
- PT é a versão principal. Os textos novos sem tradução ficam assinalados para o Museu traduzir.
