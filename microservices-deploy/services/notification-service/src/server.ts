import Fastify from "fastify";
import { env } from "./config/env.js";
import { startNatsSubscriber } from "./lib/nats.js";
import { prisma } from "./lib/prisma.js";

const app = Fastify({
  logger: true,
});

app.get("/health", async () => {
  return {
    status: "ok",
    service: "notification-service",
  };
});

app.get("/notifications", async (_request, reply) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return {
      message: "Notification service is working",
      count: notifications.length,
      notifications,
    };
  } catch (error) {
    app.log.error(error);
    return reply.code(500).send({ error: "Failed to load notifications" });
  }
});

async function connectSubscriberWithRetry() {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      await startNatsSubscriber();
      return;
    } catch (error) {
      const delayMs = Math.min(30000, attempt * 3000);
      app.log.error(
        { err: error, attempt, retryInMs: delayMs },
        "NATS subscriber failed, retrying...",
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

const start = async () => {
  try {
    await app.listen({
      port: env.LISTEN_PORT,
      host: "0.0.0.0",
    });
    console.log(`Notification Service running on http://0.0.0.0:${env.LISTEN_PORT}`);

    // Start NATS subscriber in the background so /health stays responsive during reconnects
    void connectSubscriberWithRetry();
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
