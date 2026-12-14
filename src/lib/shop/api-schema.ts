import { z } from "zod";
import { MAX_LINES, MAX_QTY_PER_LINE } from "./checkout";

/** Linhas do carrinho enviadas pelo browser (só escolhas: preços e stock vêm do servidor). */
export const CartItems = z
  .array(
    z.object({
      productId: z.string().max(40),
      variantId: z.string().max(40).nullable(),
      qty: z.number().int().min(0).max(MAX_QTY_PER_LINE),
    }),
  )
  .max(MAX_LINES);
