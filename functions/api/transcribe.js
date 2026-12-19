export async function onRequestPost({ request }) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    const rawKeys = (form.get("userApiKey") || "").toString().trim();
    const keys = rawKeys.split(/[\n,]+/).map(k => k.trim()).filter(Boolean);

    if (!keys.length) {
      return Response.json({ error: "ကျေးဇူးပြု၍ ကိုယ်ပိုင် Key အရင်ထည့်ပါ။" }, { status: 400 });
    }
    if (!file) {
      return Response.json({ error: "Video သို့မဟုတ် Audio ဖိုင် မပါဝင်ပါ။" }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    const base64Audio = btoa(binary);
    const mimeType = file.type || "audio/wav";
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const targets = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
    const prompt = "Listen carefully and transcribe all speech into valid SRT subtitle format (00:00:00,000 --> 00:00:00,000). Return ONLY raw SRT text.";

    for (let i = 0; i < 4; i++) {
      const key = keys[i % keys.length];
      const target = targets[i % targets.length];
      const url = `https://${host}/v1beta/models/${target}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Audio } }] }],
          generationConfig: { temperature: 0.1 }
        })
      });
      if (res.status === 400 || res.status === 403) {
        return Response.json({ error: "ထည့်သွင်းထားသော Key မှားယွင်းနေပါသည်။" }, { status: res.status });
      }
      if (res.ok) {
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        let srt = parts.map(p => p?.text || "").join("");
        srt = srt.replace(/```(?:srt)?/gi, "").replace(/```/g, "").trim();
        return Response.json({ ok: true, srt });
      }
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
    return Response.json({ error: "စနစ် အနည်းငယ် နှေးကွေးနေပါသည် — ခေတ္တစောင့်ပြီး ပြန်စမ်းပါ။" }, { status: 503 });
  } catch (_) {
    return Response.json({ error: "ချိတ်ဆက်မှု အဆင်မပြေပါ။" }, { status: 500 });
  }
}
