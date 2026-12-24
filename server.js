// server.ts
import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
app.use(express.json({ limit: "15mb" }));
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
function getErrorStatus(err) {
  const msg = err instanceof Error ? err.message : "Unexpected server error.";
  if (msg.includes("GEMINI_API_KEY is not configured")) {
    return { status: 500, message: msg };
  }
  if (msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: "Please check your Gemini API key in Settings > Secrets."
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return {
      status: 429,
      message: "AI rate limit reached. Please wait a moment and try again."
    };
  }
  return { status: 500, message: msg };
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});
app.post("/api/trips/plan", async (req, res) => {
  try {
    const {
      origin,
      destination,
      days,
      travelers,
      vehicleMode,
      budgetTier,
      currency,
      interests,
      notes,
      existingDocuments
    } = req.body ?? {};
    if (!origin || !destination || !days) {
      res.status(400).json({ error: "Origin, destination, and number of days are required." });
      return;
    }
    const clampedDays = Math.min(Math.max(Number(days) || 3, 1), 14);
    const clampedTravelers = Math.min(Math.max(Number(travelers) || 2, 1), 20);
    const selectedCurrency = ["USD", "EUR", "GBP", "INR", "AUD", "CAD"].includes(currency) ? currency : "USD";
    const selectedVehicle = ["EV", "Hybrid", "Petrol/Diesel", "Motorcycle", "Transit/Flight"].includes(
      vehicleMode
    ) ? vehicleMode : "EV";
    const selectedBudget = ["Budget", "Moderate", "Comfort", "Luxury"].includes(budgetTier) ? budgetTier : "Moderate";
    const docContext = Array.isArray(existingDocuments) && existingDocuments.length > 0 ? existingDocuments.slice(0, 20).map(
      (d) => `- ${String(d.title || "Document")} (${String(d.category || "Other")}, expires: ${String(d.expiryDate || "none")})`
    ).join("\n") : "No saved documents yet.";
    const ai = getGeminiClient();
    const prompt = [
      `Plan a practical, realistic ${clampedDays}-day trip from ${String(origin).slice(0, 120)} to ${String(destination).slice(0, 120)}.`,
      `Travelers: ${clampedTravelers}`,
      `Mode / Vehicle: ${selectedVehicle}`,
      `Budget Tier: ${selectedBudget} (currency: ${selectedCurrency})`,
      interests ? `Interests & style: ${String(interests).slice(0, 400)}` : "",
      notes ? `Additional notes: ${String(notes).slice(0, 400)}` : "",
      `User's current Document Vault:
${docContext}`,
      `Include realistic driving/transit legs, EV charging or fuel stops if applicable, realistic cost estimates in ${selectedCurrency}, a practical document/packing checklist (up to 15 items), and concise safety/road tips (up to 6 items).`
    ].filter(Boolean).join("\n\n");
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: "You are AutoCompanion, an expert road-trip planner and travel compliance advisor. Return practical, geographically accurate itineraries and realistic cost breakdowns in the exact JSON schema requested.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string", description: "Concise trip title." },
            summary: { type: "string", description: "2-3 sentence route overview." },
            totalDistance: { type: "string", description: "Estimated total distance with units, e.g. 640 km." },
            estimatedDuration: { type: "string", description: "Estimated total drive/travel time, e.g. 9h 30m." },
            estimatedBudget: { type: "number", description: "Total estimated trip cost as a number." },
            budgetBreakdown: {
              type: "object",
              properties: {
                fuelOrTransit: { type: "number" },
                stays: { type: "number" },
                food: { type: "number" },
                activitiesAndTolls: { type: "number" }
              },
              required: ["fuelOrTransit", "stays", "food", "activitiesAndTolls"]
            },
            itineraryDays: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  day: { type: "integer" },
                  theme: { type: "string" },
                  stops: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        time: { type: "string" },
                        name: { type: "string" },
                        description: { type: "string" },
                        category: { type: "string", description: "Drive, Charging/Fuel, Landmark, Stay, or Food" },
                        estimatedCost: { type: "number" }
                      },
                      required: ["time", "name", "description", "category", "estimatedCost"]
                    }
                  }
                },
                required: ["day", "theme", "stops"]
              }
            },
            checklist: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  category: { type: "string", description: "Document, Vehicle, or Packing" }
                },
                required: ["label", "category"]
              }
            },
            safetyTips: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: [
            "title",
            "summary",
            "totalDistance",
            "estimatedDuration",
            "estimatedBudget",
            "budgetBreakdown",
            "itineraryDays",
            "checklist",
            "safetyTips"
          ]
        }
      }
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error("The AI service returned an empty itinerary. Please try again.");
    }
    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err) {
    const { status, message } = getErrorStatus(err);
    res.status(status).json({ error: message });
  }
});
app.post("/api/documents/extract", async (req, res) => {
  try {
    const { base64Data, mimeType, rawText } = req.body ?? {};
    if (!base64Data && !rawText) {
      res.status(400).json({ error: "Provide either a document file or pasted text to extract." });
      return;
    }
    const ai = getGeminiClient();
    const allowedMime = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf"
    ];
    const inputBlocks = [];
    if (base64Data && typeof base64Data === "string") {
      const safeMime = allowedMime.includes(mimeType) ? mimeType : "image/jpeg";
      if (safeMime === "application/pdf") {
        inputBlocks.push({
          type: "document",
          mime_type: "application/pdf",
          data: base64Data
        });
      } else {
        inputBlocks.push({
          type: "image",
          mime_type: safeMime,
          data: base64Data
        });
      }
    }
    const instruction = [
      "Extract key structured metadata from this vehicle or travel document.",
      'Use ISO YYYY-MM-DD format for issueDate and expiryDate if present; otherwise return empty string "".',
      "Category must be one of: Vehicle, Personal ID, Insurance, Travel Booking, Other.",
      "Return concise keyDetails (up to 6 short strings covering policy limits, vehicle plate, booking ref, or restrictions).",
      rawText ? `Additional document text:
${String(rawText).slice(0, 8e3)}` : ""
    ].filter(Boolean).join("\n");
    inputBlocks.push({ type: "text", text: instruction });
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputBlocks,
      system_instruction: "You extract accurate metadata from vehicle registrations, driver licenses, insurance policies, passports, emission certificates, and travel bookings. Never invent document numbers or dates not supported by the source.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            category: { type: "string" },
            docNumber: { type: "string" },
            holderName: { type: "string" },
            issuer: { type: "string" },
            issueDate: { type: "string" },
            expiryDate: { type: "string" },
            notes: { type: "string" },
            keyDetails: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: [
            "title",
            "category",
            "docNumber",
            "holderName",
            "issuer",
            "issueDate",
            "expiryDate",
            "notes",
            "keyDetails"
          ]
        }
      }
    });
    const outputText = interaction.output_text?.trim();
    if (!outputText) {
      throw new Error("Could not extract metadata from the provided document.");
    }
    res.json(JSON.parse(outputText));
  } catch (err) {
    const { status, message } = getErrorStatus(err);
    res.status(status).json({ error: message });
  }
});
app.post("/api/assistant/chat", async (req, res) => {
  try {
    const { messages, contextSummary } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "Messages array is required." });
      return;
    }
    const ai = getGeminiClient();
    const conversationTranscript = messages.slice(-12).map((m) => {
      const speaker = m.role === "assistant" ? "Assistant" : "User";
      return `${speaker}: ${String(m.content || "").slice(0, 2e3)}`;
    }).join("\n\n");
    const systemInstruction = [
      "You are AutoCompanion, a helpful, concise road-trip planner and document compliance assistant.",
      "Give practical, grounded answers about routes, EV charging/fuel planning, packing checklists, insurance renewals, and cross-border or domestic vehicle documents.",
      "Keep responses clear, well-structured with short paragraphs or bullet points, and directly reference the user\u2019s trips or documents when provided below.",
      contextSummary ? `Current user context:
${String(contextSummary).slice(0, 3e3)}` : ""
    ].filter(Boolean).join("\n\n");
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: conversationTranscript,
      system_instruction: systemInstruction,
      store: false
    });
    const reply = interaction.output_text?.trim();
    if (!reply) {
      throw new Error("Assistant returned an empty response.");
    }
    res.json({ reply });
  } catch (err) {
    const { status, message } = getErrorStatus(err);
    res.status(status).json({ error: message });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AutoCompanion server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
