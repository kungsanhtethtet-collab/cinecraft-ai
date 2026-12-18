const CONFIG = {
  llmCallSpacingMs: 1200,
  partCallTimeoutMs: 360000,
  apiPartSize: 300,
  maxParallelParts: 3,
  messages: {
    noKey: "No Gemini key saved. Save one in Settings first.",
    invalidKey: "Your Gemini API key looks wrong. Check it in Settings.",
    network: "Could not reach the model. Check your connection and key, then try again.",
    busy: "Google server အလုပ်များနေပါတယ် — ခဏနေ ပြန်ကြိုးစားပါ",
    allKeysLimit: "Key အားလုံး limit ပြည့်နေပါတယ် — ခဏနေ ပြန်ကြိုးစားပါ",
    noReply: "The model returned nothing. Try again.",
  },
};

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { provider = "gemini", prompt, model = "gemini-2.5-flash" } = body || {};

    if (!prompt || typeof prompt !== "string") {
      return jsonResponse({ error: "Prompt is required." }, 400);
    }

    if (provider === "gemini") {
      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return jsonResponse({ error: CONFIG.messages.noKey, code: "NO_KEY" }, 400);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      ).finally(() => clearTimeout(timer));

      if (res.status === 400 || res.status === 403) {
        return jsonResponse({ error: CONFIG.messages.invalidKey, code: "INVALID_KEY" }, res.status);
      }
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") || "30");
        return jsonResponse(
          { error: CONFIG.messages.allKeysLimit, code: "RATE_LIMITED", retryAfterSec: retryAfter },
          429
        );
      }
      if (res.status >= 500) {
        return jsonResponse({ error: CONFIG.messages.busy, code: "SERVER_BUSY" }, 503);
      }

      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

      if (!text.trim()) {
        return jsonResponse({ error: CONFIG.messages.noReply, code: "NO_REPLY" }, 502);
      }

      return jsonResponse({
        ok: true,
        text,
        config: {
          llmCallSpacingMs: CONFIG.llmCallSpacingMs,
          apiPartSize: CONFIG.apiPartSize,
          maxParallelParts: CONFIG.maxParallelParts,
        },
      });
    }

    return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
  } catch (err) {
    const isAbort = err?.name === "AbortError";
    return jsonResponse(
      {
        error: isAbort ? CONFIG.messages.busy : CONFIG.messages.network,
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      },
      500
    );
  }
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
