import { Router } from "express";
import { z } from "zod";

export function createAiRouter(): Router {
  const router = Router();

  router.post("/analyze", async (req, res) => {
    const input = z.object({
      logs: z.string().max(50000),
      status: z.string().max(100).optional(),
    }).safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid AI request." } });
      return;
    }
    const endpoint = process.env.AI_PROVIDER_ENDPOINT;
    const apiKey = process.env.AI_PROVIDER_API_KEY;
    const model = process.env.AI_PROVIDER_MODEL ?? "gpt-4o-mini";
    if (!endpoint || !apiKey) {
      res.status(503).json({
        success: false,
        error: { code: "AI_NOT_CONFIGURED", message: "Configure AI_PROVIDER_ENDPOINT and AI_PROVIDER_API_KEY to enable analysis." },
      });
      return;
    }
    const redactedLogs = input.data.logs
      .replace(/(authorization|cookie|password|secret|token|api[_-]?key)\s*[:=]\s*[^\s]+/gi, "$1=[REDACTED]")
      .replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, "postgresql://[REDACTED]@");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: "You are a deployment troubleshooter. Explain likely causes, missing dependencies, configuration fixes, and environment variables. Never claim to have changed settings. Do not invent deployment state.",
            },
            {
              role: "user",
              content: `Status: ${input.data.status ?? "unknown"}\n\nLogs:\n${redactedLogs}`,
            },
          ],
        }),
      });
      if (!response.ok) {
        res.status(502).json({ success: false, error: { code: "AI_PROVIDER_ERROR", message: "AI provider request failed." } });
        return;
      }
      const body = await response.json() as {
        choices?: { message?: { content?: string } }[];
      };
      res.json({ analysis: body.choices?.[0]?.message?.content ?? "No analysis returned by the provider." });
    } catch {
      res.status(502).json({ success: false, error: { code: "AI_PROVIDER_ERROR", message: "Could not reach AI provider." } });
    }
  });

  return router;
}
