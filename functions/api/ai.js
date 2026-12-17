export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const body = await request.json();
    const { action, text, fileData, mimeType, voice, rate, userApiKey } = body;

    if (action === 'tts') {
      if (!text || !text.trim()) {
        return new Response(JSON.stringify({ error: "အသံထုတ်ရန် စာသား မရှိပါ။" }), {
          status: 400, headers: { "Content-Type": "application/json" }
        });
      }
      const voiceName = voice === 'thiha' ? 'my-MM-ThihaNeural' : 'my-MM-NilarNeural';
      const cleanText = text.replace(/[#*`]/g, '').trim().slice(0, 3500);
      const speechRate = rate || '+10%';

      const ttsHost = "https://travisvn.com";
      const ttsPath = "/api/tts?text=" + encodeURIComponent(cleanText) + "&voice=" + voiceName + "&rate=" + encodeURIComponent(speechRate);
      const ttsRes = await fetch(ttsHost + ttsPath);

      if (!ttsRes.ok) {
        return new Response(JSON.stringify({ error: `TTS Server ယာယီမအားလပ်ပါ (${ttsRes.status})။ ထပ်မံကြိုးစားကြည့်ပါ။` }), {
          status: 502, headers: { "Content-Type": "application/json" }
        });
      }

      const audioBuffer = await ttsRes.arrayBuffer();
      const bytes = new Uint8Array(audioBuffer);
      let binary = '';
      const chunkSize = 8192;
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
      }
      return new Response(JSON.stringify({ audioBase64: btoa(binary) }), {
        headers: { "Content-Type": "application/json" }
      });
    }
    const apiKey = (userApiKey && userApiKey.trim()) ? userApiKey.trim() : env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "ကျေးဇူးပြု၍ သင့်ကိုယ်ပိုင် Gemini API Key ကို အရင်ထည့်သွင်းပေးပါ။" }), {
        status: 400, headers: { "Content-Type": "application/json" }
      });
    }

    let parts = [];
    if (action === 'auto_recap') {
      const prompt = `သင်သည် ကျွမ်းကျင်သော မြန်မာ Movie Recap Script ဖန်တီးသူ ဖြစ်သည်။ ပူးတွဲပါ အသံဖိုင် (သို့မဟုတ် Subtitle) ကို နားထောင်ဖတ်ရှုပြီး မူရင်းစကားပြောများကို စိတ်ဝင်စားဖွယ် မြန်မာ Movie Recap ပုံစံဖြင့် အချိန်အပိုင်းအခြား (Timestamp) အလိုက် ကွက်တိခွဲရေးပေးပါ။

အရေးကြီးစည်းကမ်းများ:
1. အောက်ပါ JSON Array ပုံစံအတိုင်းသာ တိတိကျကျ ပြန်ပေးပါ:
[{"start": 0, "end": 12, "text": "မြန်မာလို ပြောမည့်စာသား"}]
2. start နှင့် end သည် စက္ကန့် (Seconds) ဂဏန်းဖြစ်ရမည်။
3. စာဖတ်ပြသလို တောင့်တောင့်ကြီး မဖြစ်စေဘဲ Better AI Recap Style ကဲ့သို့ သဘာဝကျကျ၊ နားထောင်ချင်စဖွယ် ဖြစ်ရမည်။`;

      parts.push({ text: prompt });
      if (fileData && mimeType) parts.push({ inline_data: { mime_type: mimeType, data: fileData } });
      if (text) parts.push({ text: text });
    }

    const geminiHost = "https://googleapis.com";
    const geminiPath = "/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey;
    const response = await fetch(geminiHost + geminiPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return new Response(JSON.stringify({ error: data.error?.message || "Gemini API Key မှားယွင်းနေပါသည် (သို့မဟုတ် Quota ပြည့်နေပါသည်)။" }), {
        status: 400, headers: { "Content-Type": "application/json" }
      });
    }

    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    return new Response(JSON.stringify({ result: resultText }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "Server Error ဖြစ်ပွားနေပါသည်။" }), {
      status: 500, headers: { "Content-Type": "application/json" }
    });
  }
}
