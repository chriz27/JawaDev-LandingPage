import { z } from "zod";

export const favoriteSchema = z.object({
  targetType: z.enum(["project", "article"]),
  targetId: z.string().min(1).max(64),
  action: z.enum(["add", "remove"]),
});
