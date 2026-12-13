import { z } from "zod";

export const deliveryLocationSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  source: z.enum(["gps", "manual"]),
});
