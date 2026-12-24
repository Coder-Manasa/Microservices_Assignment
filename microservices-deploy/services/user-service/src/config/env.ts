import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({
  path: "../../.env",
});

const envSchema = z.object({
  PORT: z.coerce.number().optional(),
  USER_SERVICE_PORT: z.coerce.number().default(3001),
  USER_DATABASE_URL: z.string().min(1, "USER_DATABASE_URL is required"),
  NATS_URL: z.string().min(1, "NATS_URL is required"),
  NATS_USER: z.string().min(1, "NATS_USER is required"),
  NATS_PASSWORD: z.string().min(1, "NATS_PASSWORD is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsedEnv.data,
  LISTEN_PORT: parsedEnv.data.PORT ?? parsedEnv.data.USER_SERVICE_PORT,
};
