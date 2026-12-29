import { z } from "zod";
import { introduction } from "./party-v2";

const { avatar, color } = introduction.shape.profile.shape;
export const roomName = z
  .string()
  .max(512)
  .refine((value) => !/[\p{Cc}\p{Bidi_Control}\p{Cs}\u2028\u2029]/u.test(value))
  .transform((value) => value.trim().replace(/\s+/gu, " "))
  .refine(
    (value) =>
      !value ||
      (/[^\p{Cf}\p{M} ]/u.test(value) &&
        Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value))
          .length <= 24),
  );
export const roomStyle = z.strictObject({ name: roomName, avatar, color }).partial();
export type RoomStyle = z.infer<typeof roomStyle>;
