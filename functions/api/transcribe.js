export async function onRequestPost(context) {
  const { request } = context;

  try {
    const incomingForm = await request.formData();
    const file = incomingForm.get("file");
    const userApiKey = (incomingForm.get("userApiKey") || "").toString().trim();

    if (!userApiKey) {
      return new Response(
        JSON.stringify({ error: "ကျေးဇူးပြု၍ ကိုယ်ပိုင် Gemini API Key အရင်ထည့်ပါ။" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    if (!file) {
      return new Response(
        JSON.stringify({ error: "Video သို့မဟုတ် Audio ဖိုင် မပါဝင်ပါ။" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const keys = userApiKey.split(/[\n,]+/).map(k => k.trim()).filter(Boolean);
    const apiKey = keys[Math.floor(Math.random() * keys.length)];

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let binary = "";
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    const base64Audio = btoa(binary);
    const mimeType = file.type || "audio/wav";

    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const geminiUrl = `https://${host}/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: "Listen to this audio carefully and transcribe all spoken dialogue into valid SRT subtitle format with accurate timestamps (00:00:00,000 --> 00:00:00,000). Return ONLY the raw SRT text." },
            { inlineData: { mimeType: mimeType, data: base64Audio } }
          ]
        }],
        generationConfig: { temperature: 0.1 }
      })
    });

    if (res.status === 400 || res.status === 403) {
      return new Response(
        JSON.stringify({ error: "ထည့်သွင်းထားသော API Key မှားယွင်းနေပါသည်။" }),
        { status: res.status, headers: { "Content-Type": "application/json" } }
      );
    }
    if (res.status === 429) {
      return new Response(
        JSON.stringify({ error: "API Key Limit ပြည့်သွားပါပြီ — ခဏစောင့်ပါ သို့မဟုတ် Key အသစ်ထပ်ထည့်ပါ။" }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: "စာတန်းထိုး ထုတ်ယူ၍ မရပါ။" }),
        { status: res.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();
    let srtText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    srtText = srtText.replace(/^```srt\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();

    return new Response(JSON.stringify({ ok: true, srt: srtText }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "ချိတ်ဆက်မှု အဆင်မပြေပါ။" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
