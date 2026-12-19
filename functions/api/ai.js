export async function onRequestPost({ request }) {
  try {
    const { prompt = "", userApiKey = "" } = (await request.json()) || {};
    if (!String(prompt).trim()) {
      return Response.json({ error: "စာသား မပါဝင်ပါ။" }, { status: 400 });
    }
    const keys = String(userApiKey).split(/[\n,]+/).map(k => k.trim()).filter(Boolean);
    if (!keys.length) {
      return Response.json({ error: "ကျေးဇူးပြု၍ ကိုယ်ပိုင် Key အရင်ထည့်ပါ။" }, { status: 400 });
    }
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const targets = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];

    for (let i = 0; i < 4; i++) {
      const key = keys[i % keys.length];
      const target = targets[i % targets.length];
      const url = `https://${host}/v1beta/models/${target}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: String(prompt) }] }],
          generationConfig: { temperature: 0.3 }
        })
      });
      if (res.status === 400 || res.status === 403) {
        return Response.json({ error: "ထည့်သွင်းထားသော Key မှားယွင်းနေပါသည်။" }, { status: res.status });
      }
      if (res.ok) {
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text = parts.map(p => p?.text || "").join("").trim();
        if (text) return Response.json({ ok: true, text });
      }
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
    return Response.json({ error: "စနစ် အနည်းငယ် နှေးကွေးနေပါသည် — ခေတ္တစောင့်ပြီး ပြန်စမ်းပါ။" }, { status: 503 });
  } catch (_) {
    return Response.json({ error: "ချိတ်ဆက်မှု အဆင်မပြေပါ။" }, { status: 500 });
  }
}
