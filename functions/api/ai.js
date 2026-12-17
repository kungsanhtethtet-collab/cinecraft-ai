export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const body = await request.json();
    const { action, mode, text, fileData, mimeType, voice } = body;

    // 1. မြန်မာအသံ Nilar / Thiha ထုတ်ပေးမည့် အပိုင်း (Action: tts)
    if (action === 'tts') {
      if (!text || !text.trim()) {
        return new Response(JSON.stringify({ error: "အသံထုတ်ရန် စာသား မရှိပါ။" }), { status: 400 });
      }
      // Nilar = my-MM-NilarNeural, Thiha = my-MM-ThihaNeural
      const voiceName = voice === 'thiha' ? 'my-MM-ThihaNeural' : 'my-MM-NilarNeural';
      const cleanText = text.replace(/[#*`]/g, '').trim().slice(0, 3500);

      // Free Cloud TTS Endpoint မှ MP3 Audio ယူခြင်း
      const ttsUrl = `https://travisvn.com{encodeURIComponent(cleanText)}&voice=${voiceName}`;
      const ttsRes = await fetch(ttsUrl);

      if (!ttsRes.ok) {
        return new Response(JSON.stringify({ error: "TTS Server ယာယီမအားလပ်ပါ။ ထပ်မံကြိုးစားကြည့်ပါ။" }), { status: 502 });
      }

      const audioBuffer = await ttsRes.arrayBuffer();
      const base64Audio = btoa(String.fromCharCode(...new Uint8Array(audioBuffer)));

      return new Response(JSON.stringify({ audioBase64: base64Audio }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    // 2. Gemini AI ဖြင့် Auto Burmese Transcript နှင့် Thumbnail ထုတ်ပေးမည့် အပိုင်း
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY မတွေ့ပါ။ Cloudflare Settings တွင် စစ်ဆေးပါ။" }), { status: 500 });
    }

    const lengthRule = mode === 'short'
      ? "TikTok / YouTube Shorts အတွက် တိုတိုတုတ်တုတ်နှင့် စိတ်ဝင်စားဖွယ်"
      : "YouTube Long Form Movie Recap အတွက် အသေးစိတ်ကျပြီး နားထောင်ချင်စဖွယ်";

    let parts = [];

    if (action === 'auto_recap') {
      const prompt = `သင်သည် ကျွမ်းကျင်သော မြန်မာ Movie Recap Script ရေးသားသူ ဖြစ်သည်။ ပူးတွဲပါ ဗီဒီယို/အသံဖိုင် (သို့မဟုတ် Subtitle) ကို နားထောင်ဖတ်ရှုပြီး ${lengthRule} မြန်မာလို Movie Recap Transcript Script အပြည့်အစုံ ရေးပေးပါ။ အသံထွက်ဖတ်ရန် (TTS) အဆင်ပြေအောင် သဘာဝကျကျ ဝါကျတိုတိုများဖြင့် ရေးပေးပါ (Markdown သင်္ကေတများ မထည့်ပါနှင့်)။`;
      parts.push({ text: prompt });
      if (fileData && mimeType) {
        parts.push({ inline_data: { mime_type: mimeType, data: fileData } });
      } else if (text) {
        parts.push({ text: text });
      }
    } else if (action === 'thumbnail') {
      parts.push({
        text: `အောက်ပါ ဇာတ်လမ်း Script ကို ကြည့်ပြီး YouTube/TikTok Movie Recap အတွက် ဆွဲဆောင်မှုရှိမည့် Thumbnail Idea (၃) ခုနှင့် Thumbnail ပေါ်တွင် ရေးရမည့် မြန်မာစာသားတို (Hook Text) များ ထုတ်ပေးပါ:\n\n${text}`
      });
    }

    const geminiUrl = `https://googleapis.com{apiKey}`;
    const response = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }] })
    });

    const data = await response.json();
    if (!response.ok) {
      return new Response(JSON.stringify({ error: data.error?.message || "Gemini API Error" }), { status: 500 });
    }

    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || "ရလဒ် မထွက်လာပါ။";
    return new Response(JSON.stringify({ result: resultText }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
