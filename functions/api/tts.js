export async function onRequestPost(context) {
  const { request } = context;

  try {
    const body = await request.json();
    const { text, voice = "Aoede", userApiKey = "" } = body || {};

    if (!text) {
      return new Response(JSON.stringify({ error: "အသံထုတ်ရန် စာသား မပါဝင်ပါ။" }), { status: 400 });
    }

    const keys = userApiKey.split(/[\n,]+/).map((k) => k.trim()).filter(Boolean);
    const apiKey = keys[Math.floor(Math.random() * keys.length)];
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "ကိုယ်ပိုင် API Key အရင်ထည့်ပါ။" }), { status: 400 });
    }

    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const url = `https://${host}/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Read this Burmese movie recap naturally:\n\n${text.slice(0, 2500)}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
          },
        },
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return new Response(
        JSON.stringify({ error: errData?.error?.message || `အသံထုတ်ယူ၍ မရပါ (${res.status})` }),
        { status: res.status }
      );
    }

    const data = await res.json();
    const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!part?.data) {
      return new Response(JSON.stringify({ error: "အသံဒေတာ မရရှိပါ။" }), { status: 502 });
    }

    return new Response(
      JSON.stringify({ ok: true, audioBase64: part.data, mimeType: part.mimeType || "audio/L16;rate=24000" }),
      { status: 200 }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: "အသံထုတ်လုပ်မှု အဆင်မပြေပါ။" }), { status: 500 });
  }
}
