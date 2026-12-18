export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Server တွင် GROQ_API_KEY မထည့်ရသေးပါ။" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const incomingForm = await request.formData();
    const file = incomingForm.get("file");
    if (!file) {
      return new Response(
        JSON.stringify({ error: "Video သို့မဟုတ် Audio ဖိုင် မပါဝင်ပါ။" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const groqForm = new FormData();
    groqForm.append("file", file, file.name || "audio.wav");
    groqForm.append("model", "whisper-large-v3-turbo");
    groqForm.append("response_format", "srt");

    const res = await fetch("https://groq.com", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: groqForm,
    });

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after") || "20");
      return new Response(
        JSON.stringify({
          error: `အလုပ်များနေပါသည် — ${retryAfter} စက္ကန့် စောင့်ပါ`,
          retryAfterSec: retryAfter,
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: `စာတန်းထိုး ထုတ်ယူ၍ မရပါ (${res.status})။` }),
        { status: res.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const srtText = await res.text();
    if (!srtText.trim()) {
      return new Response(
        JSON.stringify({ error: "အသံဖိုင်မှ စကားပြောသံ မတွေ့ရှိပါ။" }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ ok: true, srt: srtText }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "ချိတ်ဆက်မှု အဆင်မပြေပါ။ ထပ်မံကြိုးစားပါ။" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
