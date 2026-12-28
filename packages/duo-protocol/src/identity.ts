import { z } from "zod";
import { profile } from "./index";

const slug = z.string().regex(/^[a-z0-9-]{1,64}$/);
export const seedAccount = z.strictObject({
  profile,
  favourites: z.array(slug).max(200),
});
export const accountView = seedAccount.extend({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  recent: z.array(slug).max(12),
  revision: z.int().nonnegative(),
});
export type AccountView = z.infer<typeof accountView>;
export const changeAccount = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("profile"), profile, revision: z.int().nonnegative() }),
  z.strictObject({ type: z.literal("favourite"), slug, on: z.boolean() }),
  z.strictObject({ type: z.literal("played"), slug }),
]);
export type AccountChange = z.infer<typeof changeAccount>;
