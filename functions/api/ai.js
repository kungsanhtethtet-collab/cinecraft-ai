export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const body = await request.json();
    const { action, mode, text, fileData, mimeType, voice, rate } = body;

    if (action === 'tts') {
      if (!text || !text.trim()) {
        return new Response(JSON.stringify({ error: "အသံထုတ်ရန် စာသား မရှိပါ။" }), { status: 400 });
      }
      const voiceName = voice === 'thiha' ? 'my-MM-ThihaNeural' : 'my-MM-NilarNeural';
      const cleanText = text.replace(/[#*`]/g, '').trim().slice(0, 3500);
      const speechRate = rate || '+10%';

      const ttsUrl = `https://travisvn.com{encodeURIComponent(cleanText)}&voice=${voiceName}&rate=${encodeURIComponent(speechRate)}`;
      const ttsRes = await fetch(ttsUrl);

      if (!ttsRes.ok) {
        return new Response(JSON.stringify({ error: "TTS Server ယာယီမအားလပ်ပါ။ ထပ်မံကြိုးစားကြည့်ပါ။" }), { status: 502 });
      }

      const audioBuffer = await ttsRes.arrayBuffer();
      const bytes = new Uint8Array(audioBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Audio = btoa(binary);

      return new Response(JSON.stringify({ audioBase64: base64Audio }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY မတွေ့ပါ။ Cloudflare Settings တွင် စစ်ဆေးပါ။" }), { status: 500 });
    }

    const styleRule = mode === 'short'
      ? "TikTok / YouTube Shorts Movie Recap ပုံစံအတိုင်း ပထမ ၃ စက္ကန့်အတွင်း ကြည့်ရှုသူ စိတ်ဝင်စားသွားစေမည့် Hook စကားလုံးဖြင့် စတင်ပြီး သွက်သွက်လက်လက် ဆွဲဆောင်မှုရှိသော"
      : "YouTube Long Form Movie Recap Channel ကြီးများ (Better AI Recap Style) အတိုင်း ဇာတ်လမ်းအစ Hook၊ ဇာတ်ကောင်မိတ်ဆက်နှင့် အခန်းတစ်ခန်းချင်းစီကို နားထောင်ချင်စဖွယ် ပုံပြင်ပြောသကဲ့သို့ စီးဆင်းမှုရှိသော";

    let parts = [];

    if (action === 'auto_recap') {
      const prompt = `သင်သည် မြန်မာနိုင်ငံ၏ ထိပ်တန်း Movie Recap Script ဖန်တီးသူ (Better AI Recap Narrator) ဖြစ်သည်။ ပူးတွဲပါ ဗီဒီယို/အသံဖိုင် (သို့မဟုတ် Subtitle) ကို နားထောင်ဖတ်ရှုပြီး ${styleRule} မြန်မာ Movie Recap Script ကို အချိန်အပိုင်းအခြား (Timestamp) အလိုက် ကွက်တိခွဲရေးပေးပါ။

အရေးကြီးစည်းကမ်းများ:
1. အောက်ပါ JSON Array ပုံစံအတိုင်းသာ တိတိကျကျ ပြန်ပေးပါ (အခြားစာသား လုံးဝမထည့်ပါနှင့်):
[
  {"start": 0, "end": 12, "text": "မြန်မာလို ပြောမည့်စာသား"},
  {"start": 12, "end": 28, "text": "နောက်တစ်ခန်းအတွက် မြန်မာစာသား"}
]
2. start နှင့် end သည် စက္ကန့် (Seconds) ဂဏန်းဖြစ်ရမည်။
3. စကားလုံးသုံးနှုန်းပုံသည် စာဖတ်ပြသလို တောင့်တောင့်ကြီး မဖြစ်စေဘဲ မြန်မာ Movie Recap YouTuber များ ပြောသကဲ့သို့ သဘာဝကျကျ၊ စိတ်လှုပ်ရှားဖွယ် ဖြစ်ရမည်။
4. အပိုင်းတစ်ခုချင်းစီ၏ စာသားအရှည်သည် ထိုစက္ကန့်အတွင်း မြန်မာအသံဖြင့် ဖတ်လိုက်လျှင် အချိန်ကွက်တိ ကိုက်ညီနေရမည်။`;

      parts.push({ text: prompt });
      if (fileData && mimeType) {
        parts.push({ inline_data: { mime_type: mimeType, data: fileData } });
      }
      if (text) {
        parts.push({ text: text });
      }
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

    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    return new Response(JSON.stringify({ result: resultText }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
