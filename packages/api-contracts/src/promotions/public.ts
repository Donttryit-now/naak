import { z } from "zod";
import { WireMoneySchema } from "../common/money-weight";

export const PromotionVisibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

export type PromotionVisibility = z.infer<typeof PromotionVisibilitySchema>;

export const PublicPromotionItemSchema = z.strictObject({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  discountKind: z.enum([
    "FLAT_PAISE",
    "PERCENT_BPS",
    "MAKING_CHARGE_PERCENT_BPS"
  ]),
  discountValue: z.number().int().positive(),
  minOrder: WireMoneySchema,
  maxDiscount: WireMoneySchema.nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable()
});

export type PublicPromotionItem = z.infer<typeof PublicPromotionItemSchema>;

export const ActivePromotionsResponseSchema = z.strictObject({
  items: z.array(PublicPromotionItemSchema)
});

export type ActivePromotionsResponse = z.infer<
  typeof ActivePromotionsResponseSchema
>;

export const CheckoutEligiblePromotionItemSchema = z.strictObject({
  id: z.string(),
  code: z.string(),
  title: z.string(),
  discountKind: z.enum([
    "FLAT_PAISE",
    "PERCENT_BPS",
    "MAKING_CHARGE_PERCENT_BPS"
  ]),
  discountValue: z.number().int().positive(),
  minOrder: WireMoneySchema,
  maxDiscount: WireMoneySchema.nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable(),
  visibility: PromotionVisibilitySchema,
  usageLimitPerCustomer: z.number().int().positive().nullable(),
  customerUsedCount: z.number().int().min(0)
});

export type CheckoutEligiblePromotionItem = z.infer<
  typeof CheckoutEligiblePromotionItemSchema
>;

export const CheckoutEligiblePromotionsResponseSchema = z.strictObject({
  items: z.array(CheckoutEligiblePromotionItemSchema)
});

export type CheckoutEligiblePromotionsResponse = z.infer<
  typeof CheckoutEligiblePromotionsResponseSchema
>;
