import Fastify from "fastify";

const app = Fastify({
  logger: true,
});

const USER_SERVICE_URL = (process.env.USER_SERVICE_URL || "http://localhost:3001").replace(
  /\/+$/,
  "",
);
const PORT = Number(process.env.PORT) || Number(process.env.API_GATEWAY_PORT) || 3000;

const configuredOrigins = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isAllowedOrigin(origin: string): boolean {
  const normalized = origin.replace(/\/+$/, "");
  if (configuredOrigins.includes(normalized)) {
    return true;
  }
  return (
    /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(normalized) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  );
}

app.addHook("onRequest", async (request, reply) => {
  const origin = request.headers.origin;
  if (typeof origin === "string" && isAllowedOrigin(origin)) {
    reply.header("Access-Control-Allow-Origin", origin);
    reply.header("Vary", "Origin");
    reply.header("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    reply.header("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }
  if (request.method === "OPTIONS") {
    return reply.code(204).send();
  }
});

async function forwardJson(response: globalThis.Response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

app.get("/health", async () => {
  return {
    status: "ok",
    service: "api-gateway",
  };
});

app.get("/users", async (_request, reply) => {
  try {
    const response = await fetch(`${USER_SERVICE_URL}/users`);
    const data = await forwardJson(response);
    return reply.code(response.status).send(data);
  } catch (error) {
    app.log.error(error);
    return reply.code(503).send({
      error: "User service unavailable",
    });
  }
});

app.get("/users/:id", async (request, reply) => {
  try {
    const { id } = request.params as { id: string };
    const response = await fetch(`${USER_SERVICE_URL}/users/${encodeURIComponent(id)}`);
    const data = await forwardJson(response);
    return reply.code(response.status).send(data);
  } catch (error) {
    app.log.error(error);
    return reply.code(503).send({
      error: "User service unavailable",
    });
  }
});

app.post("/users", async (request, reply) => {
  try {
    const response = await fetch(`${USER_SERVICE_URL}/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request.body),
    });
    const data = await forwardJson(response);
    return reply.code(response.status).send(data);
  } catch (error) {
    app.log.error(error);
    return reply.code(503).send({
      error: "User service unavailable",
    });
  }
});

const start = async () => {
  try {
    await app.listen({
      port: PORT,
      host: "0.0.0.0",
    });
    console.log(`API Gateway running on http://0.0.0.0:${PORT}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
