import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(320);
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128)
  .regex(/[a-z]/, "Must include a lowercase letter")
  .regex(/[A-Z]/, "Must include an uppercase letter")
  .regex(/[0-9]/, "Must include a digit");

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const pairSchema = z.object({
  partnerCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,10}$/, "Invalid partner code format")
    .optional(),
  action: z.enum(["generate", "join"]).default("join"),
  splitRatio: z.number().int().min(10).max(90).optional(),
});

export const dissolveSchema = z.object({
  confirm: z.literal("DISSOLVE"),
  reason: z.string().trim().max(280).optional(),
});

export const coupleIdSchema = z.object({
  coupleId: z.string().min(5).max(64),
});

export const walletSchema = z.object({
  message: z.string().min(20).max(2000),
  signature: z.string().regex(/^0x[a-fA-F0-9]+$/, "Invalid signature"),
});

export const siweNonceSchema = z.object({ origin: z.string().url().max(200) });

export const adminUserActionSchema = z.object({
  userId: z.string().min(5).max(64),
  action: z.enum(["ban", "unban", "promote", "demote", "grant_plus", "grant_pro", "revoke_plan"]),
  reason: z.string().trim().max(280).optional(),
});
