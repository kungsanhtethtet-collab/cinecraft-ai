export async function onRequestPost(context) {
  const { request } = context;

  try {
    const body = await request.json();
    const { prompt, model = "gemini-2.5-flash", userApiKey = "" } = body || {};

    if (!prompt) {
      return new Response(JSON.stringify({ error: "စာသား မပါဝင်ပါ။" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rawKeys = userApiKey.trim();
    if (!rawKeys) {
      return new Response(
        JSON.stringify({ error: "ကျေးဇူးပြု၍ ကိုယ်ပိုင် Gemini API Key အရင်ထည့်ပါ။", code: "NO_KEY" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const keys = rawKeys.split(/[\n,]+/).map((k) => k.trim()).filter(Boolean);
    const apiKey = keys[Math.floor(Math.random() * keys.length)];

    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const url = `https://${host}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3 },
      }),
    });

    if (res.status === 400 || res.status === 403) {
      return new Response(
        JSON.stringify({ error: "ထည့်သွင်းထားသော API Key မှားယွင်းနေပါသည်။ ပြန်စစ်ပေးပါ။", code: "INVALID_KEY" }),
        { status: res.status, headers: { "Content-Type": "application/json" } }
      );
    }
    if (res.status === 429) {
      return new Response(
        JSON.stringify({ error: "API Key Limit ပြည့်သွားပါပြီ — ခဏစောင့်ပါ သို့မဟုတ် Key အသစ်ထပ်ထည့်ပါ။", code: "RATE_LIMITED" }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: "လုပ်ဆောင်မှု ခေတ္တနှောင့်နှေးနေပါသည်။" }),
        { status: res.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    return new Response(JSON.stringify({ ok: true, text }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "ချိတ်ဆက်မှု အဆင်မပြေပါ။" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
