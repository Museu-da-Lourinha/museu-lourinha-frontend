import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Base de dados da bilheteira (Postgres: Neon em produção, Postgres local em
 * desenvolvimento). Alterações: editar aqui e correr `npm run db:generate`.
 */

/* ---------- Catálogo (editável no backoffice) ---------- */


/** Último estado comum entre o site e o Vendus (preço em cêntimos, IVA em %). */
export type VendusSnapshot = { title: string; price: number; vat?: number; on: boolean };

export const productGroup = pgEnum("product_group", ["publico", "escolas"]);

/** Visita à venda. Textos em listas de parágrafos { pt, en? }. */
export const products = pgTable("products", {
  slug: text("slug").primaryKey(),
  regiondoId: text("regiondo_id"),
  group: productGroup("group").notNull(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  namePt: text("name_pt").notNull(),
  nameEn: text("name_en"),
  image: text("image").notNull(),
  description: jsonb("description")
    .$type<{ pt: string; en?: string }[]>()
    .notNull()
    .default([]),
  details: jsonb("details")
    .$type<{ pt: string; en?: string }[]>()
    .notNull()
    .default([]),
  info: jsonb("info")
    .$type<{ pt: string; en?: string }[]>()
    .notNull()
    .default([]),
  bring: jsonb("bring")
    .$type<{ pt: string; en?: string }[]>()
    .notNull()
    .default([]),
  highlights: jsonb("highlights")
    .$type<{ pt: string; en?: string }[]>()
    .notNull()
    .default([]),
  duration: jsonb("duration").$type<{
    min: number;
    max: number;
    unit: "min" | "h" | "d";
  } | null>(),
  /** Dias da semana (0 = domingo). */
  weekdays: jsonb("weekdays").$type<number[]>().notNull(),
  sessions: jsonb("sessions")
    .$type<{ start: string; end?: string }[]>()
    .notNull(),
  /** Lotação por sessão (null = sem limite). */
  capacity: integer("capacity"),
  leadDays: integer("lead_days").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Tipo de bilhete de uma visita. O id é guardado nas encomendas (não se apaga se já houver vendas). */
export const ticketTypes = pgTable(
  "ticket_types",
  {
    id: text("id").primaryKey(),
    productSlug: text("product_slug")
      .notNull()
      .references(() => products.slug, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en"),
    notePt: text("note_pt"),
    noteEn: text("note_en"),
    priceCents: integer("price_cents").notNull(),
    minQty: integer("min_qty").notNull().default(1),
    maxQty: integer("max_qty").notNull().default(20),
    seats: integer("seats").notNull().default(1),
    /**
     * Pacote (ex.: família): que bilhetes individuais substitui, { idDoBilhete: quantidade }.
     * Com pacotes ou preço de grupo, o cliente escolhe só quem vem e o site escolhe os bilhetes.
     */
    covers: jsonb("covers").$type<Record<string, number> | null>(),
    /** Preço de grupo: bilhetes individuais que pode substituir (a partir de minQty pessoas). */
    groupOf: jsonb("group_of").$type<string[] | null>(),
    /** Pede comprovativo na receção (sénior, estudante, jornalista…). */
    requiresId: boolean("requires_id").notNull().default(false),
    /** Produto (serviço) correspondente no Vendus, categoria "Bilhetes", referência bilhete-<id>. */
    vendusProductId: bigint("vendus_product_id", { mode: "number" }),
    vendusSync: jsonb("vendus_sync").$type<VendusSnapshot | null>(),
    vendusError: text("vendus_error"),
  },
  (t) => [index("ticket_types_product_idx").on(t.productSlug)],
);

/** Datas/sessões sem venda. Sem visita = Museu todo; sem hora = dia todo. */
export const closures = pgTable(
  "closures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    date: date("date").notNull(),
    productSlug: text("product_slug").references(() => products.slug, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    sessionStart: text("session_start"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("closures_date_idx").on(t.date)],
);

export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "expired",
  "cancelled",
  "refunded",
]);
/* "refunded" = encomenda paga e depois anulada/reembolsada no backoffice (bilhetes anulados). */
export const ticketStatus = pgEnum("ticket_status", ["valid", "used", "void"]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número da encomenda: é o `id` enviado à ifthenpay (só algarismos, ≤ 15). */
    number: bigint("number", { mode: "number" })
      .generatedAlwaysAsIdentity({ startWith: 100001 })
      .notNull()
      .unique(),
    /** Segredo do link da página da encomenda (/bilheteira/encomenda/[id]?t=…). */
    accessToken: text("access_token").notNull(),
    status: orderStatus("status").notNull().default("pending"),
    productSlug: text("product_slug").notNull(),
    productName: text("product_name").notNull(),
    visitDate: date("visit_date").notNull(),
    sessionStart: text("session_start").notNull(),
    seats: integer("seats").notNull(),
    totalCents: integer("total_cents").notNull(),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    buyerNif: text("buyer_nif"),
    locale: text("locale").notNull().default("pt"),
    /** IP de quem criou a encomenda (só para limitar abusos; apagar com os dados pessoais). */
    clientIp: text("client_ip"),
    /** Lugares reservados até aqui enquanto o pagamento não chega. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paymentUrl: text("payment_url"),
    paymentPin: text("payment_pin"),
    paymentMethod: text("payment_method"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Email com os bilhetes: enviado em / tentativas (a tarefa agendada repete as falhas). */
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    emailAttempts: integer("email_attempts").notNull().default(0),
    /**
     * Fatura: n.º do documento e quando. Emitida automaticamente no Vendus quando a
     * encomenda é paga (ver lib/vendus) ou registada à mão no backoffice.
     */
    invoiceRef: text("invoice_ref"),
    invoicedAt: timestamp("invoiced_at", { withTimezone: true }),
    /** Id do documento no Vendus (para abrir o PDF a partir do backoffice). */
    vendusDocumentId: bigint("vendus_document_id", { mode: "number" }),
    /** Emissão automática: tentativas, último erro e trinco contra emissões em paralelo. */
    invoiceAttempts: integer("invoice_attempts").notNull().default(0),
    invoiceError: text("invoice_error"),
    invoiceLockedAt: timestamp("invoice_locked_at", { withTimezone: true }),
    /**
     * Venda feita na receção (caixa do backoffice): a fatura é a da venda e não há email.
     * Fica de fora da faturação automática e dos emails de bilhetes.
     */
    posSaleId: uuid("pos_sale_id"),
    /** Pago depois de expirar e já sem lugar: o backoffice tem de resolver (reembolso). */
    needsAttention: boolean("needs_attention").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("orders_session_idx").on(t.productSlug, t.visitDate, t.sessionStart),
    index("orders_status_idx").on(t.status, t.expiresAt),
    index("orders_email_idx").on(sql`lower(${t.buyerEmail})`),
  ],
);

export const orderLines = pgTable("order_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  ticketTypeId: text("ticket_type_id").notNull(),
  /** Nome no momento da compra (o catálogo pode mudar depois). */
  ticketName: text("ticket_name").notNull(),
  qty: integer("qty").notNull(),
  unitCents: integer("unit_cents").notNull(),
  totalCents: integer("total_cents").notNull(),
  seatsPerUnit: integer("seats_per_unit").notNull(),
});

/** Bilhetes emitidos quando a encomenda fica paga (um por unidade comprada). */
export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderLineId: uuid("order_line_id")
      .notNull()
      .references(() => orderLines.id, { onDelete: "cascade" }),
    /** Código do QR: aleatório, não sequencial. */
    code: text("code").notNull().unique(),
    status: ticketStatus("status").notNull().default("valid"),
    usedAt: timestamp("used_at", { withTimezone: true }),
    /** Email de quem fez o check-in. */
    usedBy: text("used_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("tickets_order_idx").on(t.orderId)],
);

/** Registo de tudo o que chega da ifthenpay (callbacks, reconciliação). */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    source: text("source").notNull(),
    outcome: text("outcome").notNull(),
    payload: jsonb("payload").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("payment_events_order_idx").on(t.orderId)],
);

/** Ações feitas no backoffice (quem, o quê, quando). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id"),
    userEmail: text("user_email"),
    action: text("action").notNull(),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("audit_order_idx").on(t.orderId)],
);

/* ---------- Conteúdos do site (editáveis no backoffice) ---------- */

/**
 * Destaques (pop-up da homepage). O site mostra o destaque ativo dentro das
 * datas; havendo vários, o mais recente. PT obrigatório, EN opcional (cai no PT).
 */
export const siteHighlights = pgTable("site_highlights", {
  id: uuid("id").primaryKey().defaultRandom(),
  enabled: boolean("enabled").notNull().default(false),
  startsOn: date("starts_on"),
  endsOn: date("ends_on"),
  eyebrowPt: text("eyebrow_pt"),
  eyebrowEn: text("eyebrow_en"),
  titlePt: text("title_pt").notNull(),
  titleEn: text("title_en"),
  textPt: text("text_pt"),
  textEn: text("text_en"),
  image: text("image"),
  ctaTextPt: text("cta_text_pt"),
  ctaTextEn: text("cta_text_en"),
  /** Caminho no site sem idioma (ex.: /visitar#horarios) ou endereço https://… */
  ctaLink: text("cta_link"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * Equipa de investigação (página Investigação Científica). Textos simples:
 * afiliação = uma linha por linha; bio = parágrafos separados por linha em branco
 * (emails e endereços https viram ligações automaticamente).
 */
export const teamMembers = pgTable("team_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  namePt: text("name_pt").notNull(),
  nameEn: text("name_en"),
  rolePt: text("role_pt").notNull(),
  roleEn: text("role_en"),
  affPt: text("aff_pt"),
  affEn: text("aff_en"),
  bioPt: text("bio_pt"),
  bioEn: text("bio_en"),
  photo: text("photo"),
  /** Enquadramento da foto (object-position), ex. "top" ou "center 25%". */
  photoPosition: text("photo_position"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Projetos de investigação (página Investigação Científica). */
export const researchProjects = pgTable("research_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  active: boolean("active").notNull().default(true),
  /** "ongoing" (a decorrer) ou "past" (passados). */
  status: text("status").notNull().default("ongoing"),
  sort: integer("sort").notNull().default(0),
  titlePt: text("title_pt").notNull(),
  titleEn: text("title_en"),
  /** Linha do financiamento, ex. "Sem financiamento" ou "Financiado por …". */
  fundingPt: text("funding_pt"),
  fundingEn: text("funding_en"),
  descPt: text("desc_pt"),
  descEn: text("desc_en"),
  researchersPt: text("researchers_pt"),
  researchersEn: text("researchers_en"),
  institutionsPt: text("institutions_pt"),
  institutionsEn: text("institutions_en"),
  periodPt: text("period_pt"),
  periodEn: text("period_en"),
  amountPt: text("amount_pt"),
  amountEn: text("amount_en"),
  footnotePt: text("footnote_pt"),
  footnoteEn: text("footnote_en"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Produção científica: artigos/datasets e livros/capítulos. A referência é igual em PT e EN. */
export const publications = pgTable("publications", {
  id: uuid("id").primaryKey().defaultRandom(),
  active: boolean("active").notNull().default(true),
  /** "article" (artigos e datasets) ou "book" (livros e capítulos). */
  kind: text("kind").notNull().default("article"),
  year: integer("year").notNull(),
  sort: integer("sort").notNull().default(0),
  citation: text("citation").notNull(),
  url: text("url"),
  /** Capa (só livros). */
  cover: text("cover"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Colaboradores do GEAL – Museu da Lourinhã (página Museu → Equipa). */
export const museumStaff = pgTable("museum_staff", {
  id: uuid("id").primaryKey().defaultRandom(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  name: text("name").notNull(),
  /** Iniciais no quadrado; vazio = calculadas a partir do nome. */
  initials: text("initials"),
  rolePt: text("role_pt").notNull(),
  roleEn: text("role_en"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/* ---------- GEAL: Órgãos Sociais e documentos da Assembleia Geral (página GEAL) ---------- */

export type GealMember = {
  name: string;
  initials?: string | null;
  rolePt: string;
  roleEn?: string | null;
};

/** Órgão social (Mesa da Assembleia-Geral, Direção, Conselho Fiscal…) com os membros. */
export const gealBodies = pgTable("geal_bodies", {
  id: uuid("id").primaryKey().defaultRandom(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  titlePt: text("title_pt").notNull(),
  titleEn: text("title_en"),
  /** Linha por baixo do título (ex.: "Eleitos a 4 de outubro de 2024, para o triénio 2024/2027."). */
  notePt: text("note_pt"),
  noteEn: text("note_en"),
  members: jsonb("members").$type<GealMember[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Documento da Assembleia Geral (PDF), agrupado por ano e por grupo (ex.: "Plano Anual de Atividades e Orçamento"). */
export const gealDocuments = pgTable(
  "geal_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    active: boolean("active").notNull().default(true),
    year: integer("year").notNull(),
    groupPt: text("group_pt").notNull(),
    groupEn: text("group_en"),
    labelPt: text("label_pt").notNull(),
    labelEn: text("label_en"),
    /** URL do PDF (/ficheiros/… no site, ou Vercel Blob). */
    file: text("file").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("geal_documents_year_idx").on(t.year, t.sort)],
);

/* ---------- Visitas escolares (pedidos do formulário da página Visitar) ---------- */

export const schoolVisitStatus = pgEnum("school_visit_status", [
  "pendente",
  "confirmada",
  "recusada",
  "cancelada",
]);

/** Pedido de marcação de visita escolar. Geridos no backoffice (Visitas escolares). */
export const schoolVisits = pgTable(
  "school_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    status: schoolVisitStatus("status").notNull().default("pendente"),
    visitDate: date("visit_date").notNull(),
    arrival: text("arrival").notNull(),
    endTime: text("end_time").notNull(),
    schoolName: text("school_name").notNull(),
    address: text("address").notNull(),
    schoolYear: text("school_year").notNull(),
    students: integer("students").notNull(),
    companions: integer("companions").notNull(),
    schoolPhone: text("school_phone").notNull(),
    nif: text("nif").notNull(),
    /** Atividade escolhida (texto em PT, da lista do formulário). */
    activity: text("activity").notNull(),
    teacher: text("teacher").notNull(),
    mobile: text("mobile").notNull(),
    email: text("email").notNull(),
    locale: text("locale").notNull().default("pt"),
    /** Pagamento recebido (registado no backoffice; mais tarde, pela ifthenpay). */
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paidBy: text("paid_by"),
    clientIp: text("client_ip"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("school_visits_status_idx").on(t.status, t.visitDate),
    index("school_visits_date_idx").on(t.visitDate),
  ],
);

export type SchoolVisit = typeof schoolVisits.$inferSelect;

/**
 * Pré-reserva feita pela equipa no calendário. Dois tipos (`kind`):
 * - "escola": regista o essencial (contactos, alunos, data, atividade) e a escola recebe
 *   por email um link para o formulário, com esses dados já preenchidos. Quando a escola
 *   envia o formulário, fica ligada ao pedido (estado enviada → preenchida).
 *   Quando o pagamento da visita fica registado, passa a "confirmada" (reserva confirmada).
 * - "grupo": grupo não escolar (ex.: amigos): só email, telefone e nº de pessoas, sem
 *   email nem formulário (estado "marcada").
 * Notas internas em school_notes (continuam no pedido quando a escola envia o formulário).
 */
export const schoolPrebookingStatus = pgEnum("school_prebooking_status", [
  "enviada",
  "preenchida",
  "cancelada",
  "marcada",
  "confirmada",
]);

export type PrebookingKind = "escola" | "grupo";

export const schoolPrebookings = pgTable(
  "school_prebookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Segredo do link enviado por email. */
    token: text("token").notNull().unique(),
    status: schoolPrebookingStatus("status").notNull().default("enviada"),
    kind: text("kind").$type<PrebookingKind>().notNull().default("escola"),
    /** Nome da escola. Só nas de escola. */
    schoolName: text("school_name"),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    /** Nº de alunos (escola) ou de pessoas (grupo). */
    students: integer("students").notNull(),
    visitDate: date("visit_date").notNull(),
    /** Atividade (texto em PT, da lista do formulário). Só nas de escola. */
    activity: text("activity"),
    /** Idioma do email e do link. */
    locale: text("locale").notNull().default("pt"),
    visitId: uuid("visit_id").references(() => schoolVisits.id, { onDelete: "set null" }),
    createdBy: text("created_by"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    filledAt: timestamp("filled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("school_prebookings_status_idx").on(t.status, t.visitDate)],
);

export type SchoolPrebooking = typeof schoolPrebookings.$inferSelect;

/**
 * Notas internas de uma pré-reserva e/ou do pedido de visita (cada nota com quem a
 * escreveu e quando). As notas da pré-reserva passam a estar também no pedido
 * quando a escola envia o formulário (visit_id preenchido).
 */
export const schoolNotes = pgTable(
  "school_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prebookingId: uuid("prebooking_id").references(() => schoolPrebookings.id, { onDelete: "cascade" }),
    visitId: uuid("visit_id").references(() => schoolVisits.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorId: text("author_id"),
    authorName: text("author_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("school_notes_prebooking_idx").on(t.prebookingId, t.createdAt), index("school_notes_visit_idx").on(t.visitId, t.createdAt)],
);

export type SchoolNote = typeof schoolNotes.$inferSelect;

/* ---------- Loja Online (catálogo editável no backoffice; docs/PLAN-loja-online.md) ---------- */

/** Cores de área do site (.a-pal, .a-arq, .a-etn, .a-jar). */
export type ShopArea = "a-pal" | "a-arq" | "a-etn" | "a-jar";

/** Categorias e subcategorias (árvore com parent_id; só dois níveis). */
export const shopCategories = pgTable(
  "shop_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id").references(
      (): AnyPgColumn => shopCategories.id,
      { onDelete: "cascade" },
    ),
    slug: text("slug").notNull(),
    /** Mostrar no menu da loja. */
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en"),
    introPt: text("intro_pt"),
    introEn: text("intro_en"),
    banner: text("banner"),
    icon: text("icon"),
    area: text("area").$type<ShopArea>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("shop_categories_slug_idx").on(t.slug),
    index("shop_categories_parent_idx").on(t.parentId),
  ],
);

/** Coleções transversais. NÃO USADAS: o Museu não quer coleções na loja (08/12/2026); as tabelas ficam, sem UI. */
export const shopCollections = pgTable(
  "shop_collections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en"),
    descPt: text("desc_pt"),
    descEn: text("desc_en"),
    image: text("image"),
    icon: text("icon"),
    area: text("area").$type<ShopArea>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("shop_collections_slug_idx").on(t.slug)],
);

export const shopProductStatus = pgEnum("shop_product_status", [
  "draft",
  "published",
]);

/** Característica livre do produto (ISBN, páginas, material…). */
export type ShopSpec = { kPt: string; kEn?: string; vPt: string; vEn?: string };

/** Produto da loja. Valores em cêntimos, com IVA incluído. */
export const shopProducts = pgTable(
  "shop_products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    status: shopProductStatus("status").notNull().default("draft"),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en"),
    subtitlePt: text("subtitle_pt"),
    subtitleEn: text("subtitle_en"),
    descPt: text("desc_pt"),
    descEn: text("desc_en"),
    priceCents: integer("price_cents").notNull(),
    /** Preço em promoção (opcional), válido entre sale_from e sale_until (inclusive; vazio = sem limite). */
    salePriceCents: integer("sale_price_cents"),
    saleFrom: date("sale_from"),
    saleUntil: date("sale_until"),
    /** Taxa de IVA em % (23, 13, 6 ou 0). */
    vatRate: integer("vat_rate").notNull().default(23),
    sku: text("sku"),
    ean: text("ean"),
    weightGrams: integer("weight_grams"),
    /** Stock do produto (quando não tem variantes; com variantes conta o de cada variante). */
    stock: integer("stock").notNull().default(0),
    /** Produto correspondente no Vendus (mesma referência). O stock vem de lá (ver src/lib/shop/vendus-stock.server.ts). */
    vendusProductId: bigint("vendus_product_id", { mode: "number" }),
    /** Último stock lido do Vendus (antes de descontar as reservas do site). */
    vendusStock: integer("vendus_stock"),
    vendusSyncedAt: timestamp("vendus_synced_at", { withTimezone: true }),
    vendusError: text("vendus_error"),
    /** Valores (nome, preço, IVA, ativo) na última sincronização com o Vendus: base para saber que lado mudou. */
    vendusSync: jsonb("vendus_sync").$type<VendusSnapshot | null>(),
    /** Selo "Novo" até esta data. */
    newUntil: date("new_until"),
    pickupOnly: boolean("pickup_only").notNull().default(false),
    alcohol: boolean("alcohol").notNull().default(false),
    specs: jsonb("specs").$type<ShopSpec[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("shop_products_slug_idx").on(t.slug),
    index("shop_products_status_idx").on(t.status),
  ],
);

export const shopProductImages = pgTable(
  "shop_product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => shopProducts.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    altPt: text("alt_pt"),
    altEn: text("alt_en"),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("shop_product_images_product_idx").on(t.productId)],
);

/** Variante (ex.: tamanho de t-shirt), com stock próprio e preço opcional. */
export const shopVariants = pgTable(
  "shop_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => shopProducts.id, { onDelete: "cascade" }),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en"),
    sku: text("sku"),
    /** Vazio = preço do produto. */
    priceCents: integer("price_cents"),
    stock: integer("stock").notNull().default(0),
    /** Produto correspondente no Vendus (mesma referência). O stock vem de lá (ver src/lib/shop/vendus-stock.server.ts). */
    vendusProductId: bigint("vendus_product_id", { mode: "number" }),
    /** Último stock lido do Vendus (antes de descontar as reservas do site). */
    vendusStock: integer("vendus_stock"),
    vendusSyncedAt: timestamp("vendus_synced_at", { withTimezone: true }),
    vendusError: text("vendus_error"),
    /** Valores (nome, preço, IVA, ativo) na última sincronização com o Vendus: base para saber que lado mudou. */
    vendusSync: jsonb("vendus_sync").$type<VendusSnapshot | null>(),
  },
  (t) => [index("shop_variants_product_idx").on(t.productId)],
);

export const shopProductCategories = pgTable(
  "shop_product_categories",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => shopProducts.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => shopCategories.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.categoryId] }),
    index("shop_product_categories_cat_idx").on(t.categoryId),
  ],
);

export const shopProductCollections = pgTable(
  "shop_product_collections",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => shopProducts.id, { onDelete: "cascade" }),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => shopCollections.id, { onDelete: "cascade" }),
    /** Ordem do produto dentro da coleção. */
    sort: integer("sort").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.collectionId] }),
    index("shop_product_collections_coll_idx").on(t.collectionId),
  ],
);

/** Histórico de stock: cada entrada, quebra, venda ou acerto (delta positivo ou negativo). */
export const shopStockMovements = pgTable(
  "shop_stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => shopProducts.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => shopVariants.id, {
      onDelete: "set null",
    }),
    delta: integer("delta").notNull(),
    /** Stock depois do movimento. */
    after: integer("after").notNull(),
    /** entrada · quebra · venda-loja · acerto · inicial (mais tarde: venda-online, reserva, libertacao). */
    reason: text("reason").notNull(),
    note: text("note"),
    userEmail: text("user_email"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("shop_stock_movements_product_idx").on(t.productId, t.createdAt),
  ],
);

/** Definições da loja (uma só linha, id = 1). */
export const shopSettings = pgTable("shop_settings", {
  id: integer("id").primaryKey().default(1),
  /** Fechada: o público vê "em breve"; a equipa com sessão no backoffice vê a loja em pré-visualização. */
  open: boolean("open").notNull().default(false),
  /** Aviso no topo da loja (opcional). */
  noticePt: text("notice_pt"),
  noticeEn: text("notice_en"),
  /** Última sincronização completa do stock com o Vendus. */
  stockSyncedAt: timestamp("stock_synced_at", { withTimezone: true }),
  /** Problemas da última sincronização do catálogo com o Vendus (ex.: bilhete sem visita). */
  vendusProblems: jsonb("vendus_problems").$type<string[]>(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/* ---------- Loja online: envios e encomendas ---------- */

/** Zona de envio (zonas dos CTT). Nacionais pelo código postal; internacionais por país. */
export const shopZoneKind = pgEnum("shop_zone_kind", ["continente", "acores", "madeira", "internacional"]);

export const shopShippingZones = pgTable("shop_shipping_zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  sort: integer("sort").notNull().default(0),
  kind: shopZoneKind("kind").notNull(),
  namePt: text("name_pt").notNull(),
  nameEn: text("name_en"),
  /** Internacionais: países (ISO 3166, ex.: "ES"). */
  countries: jsonb("countries").$type<string[]>().notNull().default([]),
  /** Internacional "resto do mundo": todos os países que não estão noutra zona. */
  rest: boolean("rest").notNull().default(false),
  /** Portes grátis a partir deste valor de produtos (vazio = nunca). */
  freeFromCents: integer("free_from_cents"),
  active: boolean("active").notNull().default(true),
});

/** Preço dos portes por escalão de peso: vale para encomendas até `max_grams`. */
export const shopShippingRates = pgTable(
  "shop_shipping_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    zoneId: uuid("zone_id")
      .notNull()
      .references(() => shopShippingZones.id, { onDelete: "cascade" }),
    maxGrams: integer("max_grams").notNull(),
    priceCents: integer("price_cents").notNull(),
  },
  (t) => [index("shop_shipping_rates_zone_idx").on(t.zoneId)],
);

export const shopOrderStatus = pgEnum("shop_order_status", ["pending", "paid", "expired", "cancelled", "refunded"]);
/** Preparação no Museu, depois de paga. */
export const shopFulfillment = pgEnum("shop_fulfillment", ["novo", "preparado", "enviado", "entregue"]);
export const shopDelivery = pgEnum("shop_delivery", ["envio", "levantamento"]);

export const shopOrders = pgTable(
  "shop_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número da encomenda e `id` enviado à ifthenpay. Começa em 500000001 (bilhetes < 500000001; quotas ≥ 900000001). */
    number: bigint("number", { mode: "number" })
      .generatedAlwaysAsIdentity({ startWith: 500000001 })
      .notNull()
      .unique(),
    accessToken: text("access_token").notNull(),
    status: shopOrderStatus("status").notNull().default("pending"),
    fulfillment: shopFulfillment("fulfillment").notNull().default("novo"),
    delivery: shopDelivery("delivery").notNull(),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    buyerPhone: text("buyer_phone"),
    buyerNif: text("buyer_nif"),
    /** Morada de envio (só com envio). */
    shipName: text("ship_name"),
    shipAddress: text("ship_address"),
    shipAddress2: text("ship_address2"),
    shipPostalCode: text("ship_postal_code"),
    shipCity: text("ship_city"),
    shipCountry: text("ship_country"),
    shipZoneName: text("ship_zone_name"),
    weightGrams: integer("weight_grams").notNull().default(0),
    itemsCents: integer("items_cents").notNull(),
    shippingCents: integer("shipping_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    /** Declarou ter 18 anos ou mais (encomendas com bebidas alcoólicas). */
    adult: boolean("adult").notNull().default(false),
    note: text("note"),
    locale: text("locale").notNull().default("pt"),
    clientIp: text("client_ip"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paymentMethod: text("payment_method"),
    paymentUrl: text("payment_url"),
    paymentPin: text("payment_pin"),
    /** Paga depois de expirar e sem stock suficiente: o backoffice resolve. */
    needsAttention: boolean("needs_attention").notNull().default(false),
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    emailAttempts: integer("email_attempts").notNull().default(0),
    museumNotifiedAt: timestamp("museum_notified_at", { withTimezone: true }),
    invoiceRef: text("invoice_ref"),
    invoicedAt: timestamp("invoiced_at", { withTimezone: true }),
    vendusDocumentId: bigint("vendus_document_id", { mode: "number" }),
    invoiceAttempts: integer("invoice_attempts").notNull().default(0),
    invoiceError: text("invoice_error"),
    invoiceLockedAt: timestamp("invoice_locked_at", { withTimezone: true }),
    trackingCode: text("tracking_code"),
    preparedAt: timestamp("prepared_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    staffNote: text("staff_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("shop_orders_status_idx").on(t.status, t.expiresAt),
    index("shop_orders_email_idx").on(sql`lower(${t.buyerEmail})`),
    index("shop_orders_created_idx").on(t.createdAt),
  ],
);

export const shopOrderLines = pgTable(
  "shop_order_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => shopOrders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => shopProducts.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => shopVariants.id, { onDelete: "set null" }),
    /** Nome no momento da compra (com a variante). */
    title: text("title").notNull(),
    sku: text("sku"),
    qty: integer("qty").notNull(),
    unitCents: integer("unit_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    vatRate: integer("vat_rate").notNull(),
    weightGrams: integer("weight_grams").notNull().default(0),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("shop_order_lines_order_idx").on(t.orderId)],
);

export type ShopShippingZone = typeof shopShippingZones.$inferSelect;
export type ShopShippingRate = typeof shopShippingRates.$inferSelect;
export type ShopOrder = typeof shopOrders.$inferSelect;
export type ShopOrderLine = typeof shopOrderLines.$inferSelect;

export type ShopCategory = typeof shopCategories.$inferSelect;
export type ShopCollection = typeof shopCollections.$inferSelect;
export type ShopProduct = typeof shopProducts.$inferSelect;
export type ShopVariant = typeof shopVariants.$inferSelect;
export type ShopProductImage = typeof shopProductImages.$inferSelect;

/* ---------- Sócios (Guardiões do Museu) e quotas ---------- */

export const memberTier = pgEnum("member_tier", ["individual", "jovem", "familia", "mecenas"]);
/** pendente: inscrição online à espera do 1.º pagamento (ou de revisão); inativo: deixou de ser sócio. */
export const memberStatus = pgEnum("member_status", ["pendente", "ativo", "inativo"]);
export const memberQuotaStatus = pgEnum("member_quota_status", ["paga", "anulada"]);

/** Sócio do Museu (Guardião). As quotas são por ano civil (janeiro a dezembro). */
export const members = pgTable(
  "members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número de sócio: atribuído quando fica ativo (ou vem da importação). */
    number: integer("number").unique(),
    status: memberStatus("status").notNull().default("pendente"),
    tier: memberTier("tier").notNull(),
    name: text("name").notNull(),
    /** Email de acesso à área de sócio (único). Pode faltar em sócios antigos importados. */
    email: text("email"),
    phone: text("phone"),
    nif: text("nif"),
    address: text("address"),
    postalCode: text("postal_code"),
    city: text("city"),
    birthDate: date("birth_date"),
    /** Modalidade Família: restantes membros do agregado. */
    family: jsonb("family").$type<{ name: string; birthDate?: string }[]>(),
    /** Notas internas do Museu. */
    notes: text("notes"),
    /** online | backoffice | importacao */
    source: text("source").notNull().default("backoffice"),
    locale: text("locale").notNull().default("pt"),
    /** Sócio desde. */
    joinedOn: date("joined_on"),
    /** Aceitou o tratamento dos dados (inscrição online). */
    consentAt: timestamp("consent_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    /** Último lembrete de quota enviado. */
    lastReminderAt: timestamp("last_reminder_at", { withTimezone: true }),
    clientIp: text("client_ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("members_email_uq").on(sql`lower(${t.email})`).where(sql`${t.email} is not null`),
    index("members_status_idx").on(t.status),
  ],
);

/** Quota de um ano (uma por sócio e por ano). Só existe quando está paga (ou foi anulada). */
export const memberQuotas = pgTable(
  "member_quotas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: memberQuotaStatus("status").notNull().default("paga"),
    /** online | rececao | transferencia | mbway | numerario | importacao | outro */
    method: text("method").notNull(),
    paidOn: date("paid_on").notNull(),
    paymentId: uuid("payment_id"),
    /** Quem registou (email da equipa) ou "online". */
    recordedBy: text("recorded_by"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("member_quotas_member_year_uq").on(t.memberId, t.year), index("member_quotas_year_idx").on(t.year, t.status)],
);

/** Pagamento online de uma quota (ifthenpay). O número é o `id` enviado à ifthenpay. */
export const memberPayments = pgTable(
  "member_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Começa em 900000001 para nunca coincidir com os números das encomendas da bilheteira. */
    number: bigint("number", { mode: "number" })
      .generatedAlwaysAsIdentity({ startWith: 900000001 })
      .notNull()
      .unique(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: orderStatus("status").notNull().default("pending"),
    paymentUrl: text("payment_url"),
    paymentMethod: text("payment_method"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Fatura-Recibo emitida automaticamente no Vendus (ver lib/socios/invoice.server.ts). */
    invoiceRef: text("invoice_ref"),
    invoicedAt: timestamp("invoiced_at", { withTimezone: true }),
    vendusDocumentId: bigint("vendus_document_id", { mode: "number" }),
    invoiceAttempts: integer("invoice_attempts").notNull().default(0),
    invoiceError: text("invoice_error"),
    invoiceLockedAt: timestamp("invoice_locked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("member_payments_member_idx").on(t.memberId, t.createdAt)],
);

/** Links de acesso à área de sócio (guardado só o hash; uso único). */
export const memberLoginTokens = pgTable("member_login_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Member = typeof members.$inferSelect;
export type MemberQuota = typeof memberQuotas.$inferSelect;
export type MemberPayment = typeof memberPayments.$inferSelect;

export * from "./auth-schema";

export type Order = typeof orders.$inferSelect;
export type OrderLine = typeof orderLines.$inferSelect;

/* ---------- Caixa (vendas na receção) ---------- */

/** Forma de pagamento na receção. O TPA não está integrado: o valor escreve-se no terminal. */
export const posMethod = pgEnum("pos_method", ["numerario", "cartao", "mbway"]);
export const posSaleStatus = pgEnum("pos_sale_status", ["paga", "anulada"]);

/** Venda na receção: bilhetes e/ou produtos da loja, com Fatura-Recibo no Vendus. */
export const posSales = pgTable(
  "pos_sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: bigint("number", { mode: "number" }).generatedAlwaysAsIdentity({ startWith: 1 }).notNull().unique(),
    status: posSaleStatus("status").notNull().default("paga"),
    method: posMethod("method").notNull(),
    totalCents: integer("total_cents").notNull(),
    /** Numerário: valor entregue e troco. */
    cashGivenCents: integer("cash_given_cents"),
    changeCents: integer("change_cents"),
    buyerName: text("buyer_name"),
    buyerNif: text("buyer_nif"),
    buyerEmail: text("buyer_email"),
    staffId: text("staff_id").notNull(),
    staffEmail: text("staff_email").notNull(),
    /** Fatura-Recibo no Vendus (caixa "Receção"). */
    invoiceRef: text("invoice_ref"),
    invoicedAt: timestamp("invoiced_at", { withTimezone: true }),
    vendusDocumentId: bigint("vendus_document_id", { mode: "number" }),
    invoiceAttempts: integer("invoice_attempts").notNull().default(0),
    invoiceError: text("invoice_error"),
    invoiceLockedAt: timestamp("invoice_locked_at", { withTimezone: true }),
    /** Abertura de caixa em que a venda foi feita. */
    tillSessionId: uuid("till_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pos_sales_created_idx").on(t.createdAt), index("pos_sales_till_idx").on(t.tillSessionId)],
);

/** Linha de uma venda na receção. `kind` bilhete: ligada à encomenda criada para a sessão. */
export const posSaleLines = pgTable(
  "pos_sale_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => posSales.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull().default(0),
    /** bilhete | loja */
    kind: text("kind").notNull(),
    /** Bilhete: id do tipo de bilhete; loja: id do produto. */
    refId: text("ref_id").notNull(),
    variantId: uuid("variant_id"),
    orderId: uuid("order_id"),
    /** Texto da linha no momento da venda (vai para a fatura). */
    title: text("title").notNull(),
    sku: text("sku"),
    qty: integer("qty").notNull(),
    unitCents: integer("unit_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    /** IVA em %; null = o dos bilhetes (VENDUS_TICKET_TAX). */
    vatRate: integer("vat_rate"),
    /** Unidades já devolvidas (notas de crédito). */
    refundedQty: integer("refunded_qty").notNull().default(0),
  },
  (t) => [index("pos_sale_lines_sale_idx").on(t.saleId)],
);

export type PosSale = typeof posSales.$inferSelect;
export type PosSaleLine = typeof posSaleLines.$inferSelect;

/* ---------- Caixa: abertura, fecho e movimentos de dinheiro ---------- */

export const tillStatus = pgEnum("till_status", ["aberta", "fechada"]);

/** Uma abertura de caixa da receção (só pode haver uma aberta). */
export const tillSessions = pgTable(
  "till_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: bigint("number", { mode: "number" }).generatedAlwaysAsIdentity({ startWith: 1 }).notNull().unique(),
    status: tillStatus("status").notNull().default("aberta"),
    /** Fundo de caixa (numerário) na abertura. */
    openingFloatCents: integer("opening_float_cents").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    openedBy: text("opened_by").notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: text("closed_by"),
    /** Numerário contado no fecho, o esperado e a diferença (contado − esperado). */
    countedCents: integer("counted_cents"),
    expectedCents: integer("expected_cents"),
    differenceCents: integer("difference_cents"),
    /** Resumo no fecho (totais por forma de pagamento, reembolsos, entradas e saídas). */
    totals: jsonb("totals"),
    note: text("note"),
    /** Último erro ao registar a abertura/fecho/movimentos no Vendus (não impede nada). */
    vendusError: text("vendus_error"),
  },
  (t) => [uniqueIndex("till_sessions_one_open_idx").on(t.status).where(sql`status = 'aberta'`)],
);

export const tillMovementKind = pgEnum("till_movement_kind", ["entrada", "saida", "reembolso"]);

/** Entradas e saídas de numerário na caixa (reembolso = devolução em numerário). */
export const tillMovements = pgTable(
  "till_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => tillSessions.id, { onDelete: "cascade" }),
    kind: tillMovementKind("kind").notNull(),
    /** Sempre positivo; o sentido vem do tipo. */
    amountCents: integer("amount_cents").notNull(),
    reason: text("reason").notNull(),
    creditNoteId: uuid("credit_note_id"),
    staffEmail: text("staff_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("till_movements_session_idx").on(t.sessionId)],
);

/* ---------- Notas de crédito (reembolsos) ---------- */

/** pendente: falta a NC no Vendus · emitida · sem-documento: a venda nunca foi faturada. */
export const creditNoteStatus = pgEnum("credit_note_status", ["pendente", "emitida", "sem-documento"]);

/** Reembolso (total ou parcial) de uma venda da receção ou de uma encomenda online. */
export const creditNotes = pgTable(
  "credit_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: bigint("number", { mode: "number" }).generatedAlwaysAsIdentity({ startWith: 1 }).notNull().unique(),
    posSaleId: uuid("pos_sale_id"),
    orderId: uuid("order_id"),
    status: creditNoteStatus("status").notNull().default("pendente"),
    amountCents: integer("amount_cents").notNull(),
    reason: text("reason").notNull(),
    /** numerario · cartao · mbway (receção) · ifthenpay · transferencia (online). */
    refundMethod: text("refund_method").notNull(),
    /** Linhas devolvidas: [{ lineId, qty, title, unitCents }] (linha da venda ou da encomenda). */
    lines: jsonb("lines").notNull(),
    tillSessionId: uuid("till_session_id"),
    staffEmail: text("staff_email").notNull(),
    documentRef: text("document_ref"),
    vendusDocumentId: bigint("vendus_document_id", { mode: "number" }),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("credit_notes_sale_idx").on(t.posSaleId), index("credit_notes_order_idx").on(t.orderId)],
);

export type TillSession = typeof tillSessions.$inferSelect;
export type TillMovement = typeof tillMovements.$inferSelect;
export type CreditNote = typeof creditNotes.$inferSelect;
