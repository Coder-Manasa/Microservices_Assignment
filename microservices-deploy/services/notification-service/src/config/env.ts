import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({
  path: "../../.env",
});

const envSchema = z.object({
  PORT: z.coerce.number().optional(),
  NOTIFICATION_SERVICE_PORT: z.coerce.number().default(3002),
  NOTIFICATION_DATABASE_URL: z.string().min(1, "NOTIFICATION_DATABASE_URL is required"),
  NATS_URL: z.string().min(1, "NATS_URL is required"),
  NATS_USER: z.string().min(1, "NATS_USER is required"),
  NATS_PASSWORD: z.string().min(1, "NATS_PASSWORD is required"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsedEnv.data,
  LISTEN_PORT: parsedEnv.data.PORT ?? parsedEnv.data.NOTIFICATION_SERVICE_PORT,
};
