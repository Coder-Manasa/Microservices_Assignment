import Fastify from "fastify";
import { env } from "./config/env.js";
import { userRoutes } from "./routes/user.routes.js";

const app = Fastify({
  logger: true,
});

app.get("/health", async () => {
  return {
    status: "ok",
    service: "user-service",
  };
});

app.register(userRoutes, {
  prefix: "/users",
});

const start = async () => {
  try {
    await app.listen({
      port: env.LISTEN_PORT,
      host: "0.0.0.0",
    });
    console.log(`User Service running on http://0.0.0.0:${env.LISTEN_PORT}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
