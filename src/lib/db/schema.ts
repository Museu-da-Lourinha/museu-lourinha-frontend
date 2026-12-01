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
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Base de dados da bilheteira (Postgres: Neon em produção, Postgres local em
 * desenvolvimento). Alterações: editar aqui e correr `npm run db:generate`.
 */

export const orderStatus = pgEnum("order_status", ["pending", "paid", "expired", "cancelled", "refunded"]);
/* "refunded" = encomenda paga e depois anulada/reembolsada no backoffice (bilhetes anulados). */
export const ticketStatus = pgEnum("ticket_status", ["valid", "used", "void"]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número da encomenda: é o `id` enviado à ifthenpay (só algarismos, ≤ 15). */
    number: bigint("number", { mode: "number" }).generatedAlwaysAsIdentity({ startWith: 100001 }).notNull().unique(),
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
    /** Lugares reservados até aqui enquanto o pagamento não chega. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paymentUrl: text("payment_url"),
    paymentPin: text("payment_pin"),
    paymentMethod: text("payment_method"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Email com os bilhetes: enviado em / tentativas (a tarefa agendada repete as falhas). */
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    emailAttempts: integer("email_attempts").notNull().default(0),
    /** Fatura emitida à mão na receção: n.º do documento e quando (backoffice). */
    invoiceRef: text("invoice_ref"),
    invoicedAt: timestamp("invoiced_at", { withTimezone: true }),
    /** Pago depois de expirar e já sem lugar: o backoffice tem de resolver (reembolso). */
    needsAttention: boolean("needs_attention").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tickets_order_idx").on(t.orderId)],
);

/** Registo de tudo o que chega da ifthenpay (callbacks, reconciliação). */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    source: text("source").notNull(),
    outcome: text("outcome").notNull(),
    payload: jsonb("payload").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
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
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_order_idx").on(t.orderId)],
);

export * from "./auth-schema";

export type Order = typeof orders.$inferSelect;
export type OrderLine = typeof orderLines.$inferSelect;
