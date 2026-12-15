import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.post("/api/ai/analyze", async (req, res) => {
  const { prompt, context } = req.body ?? {};
  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "A valid analysis prompt is required." });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets to enable live AI analysis.",
    });
    return;
  }

  try {
    const contextSummary = context
      ? JSON.stringify({
          instrument: context.instrument,
          currentPrice: context.currentPrice,
          priceChangePct: context.priceChangePct,
          digitDistribution: context.digitDistribution,
          recentDigits: context.recentDigits,
          sessionStats: context.sessionStats,
          riskSettings: context.riskSettings,
          accountType: context.accountType,
          balance: context.balance,
        })
      : "No live market context provided.";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Market & Session Snapshot:\n${contextSummary}\n\nTrader Question:\n${prompt}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          "You are Traderprofx Quantitative Desk Analyst. Provide concise, objective, data-grounded insights about synthetic volatility indices, digit distribution frequencies, contract mechanics (Even/Odd, Match/Differ, Over/Under), and risk management (Target Profit, Stop Loss, Martingale Multiplier). Never guarantee profits, never invent unprovided prices, and keep answers crisp, structured, and under 220 words.",
      },
    });

    res.json({
      reply: response.text ?? "Analysis could not be generated for this query.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reach AI service.";
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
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
    console.log(`Traderprofx server listening on port ${PORT}`);
  });
}

startServer();
