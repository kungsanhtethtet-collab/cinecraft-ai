export async function onRequestPost({ request }) {
  try {
    const { text = "", voice = "Aoede", userApiKey = "" } = (await request.json()) || {};
    if (!text.trim()) {
      return Response.json({ error: "အသံထုတ်ရန် စာသား မပါဝင်ပါ။" }, { status: 400 });
    }
    const keys = userApiKey.split(/[\n,]+/).map(k => k.trim()).filter(Boolean);
    if (!keys.length) {
      return Response.json({ error: "ကိုယ်ပိုင် Key အရင်ထည့်ပါ။" }, { status: 400 });
    }
    const voiceMap = { Nilar: "Aoede", Thiha: "Puck", Aoede: "Aoede", Puck: "Puck" };
    const pickedVoice = voiceMap[voice] || "Aoede";
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const model = ["gemini-2.5", "flash-preview-tts"].join("-");

    for (let i = 0; i < 3; i++) {
      const apiKey = keys[i % keys.length];
      const url = `https://${host}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Read this Burmese movie recap naturally:\n\n${text.slice(0, 2500)}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: pickedVoice } } }
          }
        })
      });
      if (res.ok) {
        const data = await res.json();
        const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (part?.data) {
          return Response.json({ ok: true, audioBase64: part.data, mimeType: part.mimeType || "audio/L16;rate=24000" });
        }
      }
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
    return Response.json({ error: "အသံပြင်ဆင်၍ မရသေးပါ — ခေတ္တစောင့်ပြီး ပြန်စမ်းပါ။" }, { status: 503 });
  } catch (_) {
    return Response.json({ error: "အသံထုတ်လုပ်မှု အဆင်မပြေပါ။" }, { status: 500 });
  }
}
