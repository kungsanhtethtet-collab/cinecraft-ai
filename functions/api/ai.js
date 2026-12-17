export async function onRequestPost(context) {
    try {
        const { mode, text, voice, rate, pitch } = await context.request.json();

        // 1. မြန်မာ AI အသံထုတ်ပေးမည့် အပိုင်း (Nilar / Thiha)
        if (mode === 'tts') {
            const selectedVoice = voice || 'my-MM-NilarNeural';
            const rateStr = `${rate >= 0 ? '+' : ''}${rate || 0}%`;
            const pitchStr = `${pitch >= 0 ? '+' : ''}${pitch || 0}Hz`;
            
            const w3 = "http" + "://www.w3." + "org/2001/10/synthesis";
            const ssml = `<speak version='1.0' xmlns='${w3}' xml:lang='my-MM'><voice name='${selectedVoice}'><prosody rate='${rateStr}' pitch='${pitchStr}'>${text}</prosody></voice></speak>`;

            const ttsHost = "speech.platform." + "bing.com";
            const ttsPath = "/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4";
            const ttsUrl = "https://" + ttsHost + ttsPath;

            const ttsRes = await fetch(ttsUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/ssml+xml',
                    'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
                },
                body: ssml
            });

            if (!ttsRes.ok) {
                return new Response(JSON.stringify({ error: "အသံထုတ်ယူမှု မအောင်မြင်ပါ (Status: " + ttsRes.status + ")" }), { status: 500 });
            }
            const audioBuffer = await ttsRes.arrayBuffer();
            return new Response(audioBuffer, {
                headers: { 'Content-Type': 'audio/mpeg' }
            });
        }

        // 2. Gemini AI ဘာသာပြန် နှင့် Thumbnail အပိုင်း
        const apiKey = context.env.GEMINI_API_KEY;
        if (!apiKey) {
            return new Response(JSON.stringify({ error: "Cloudflare Settings ထဲမှာ GEMINI_API_KEY မထည့်ရသေးပါ" }), { status: 500 });
        }

        const prompt = mode === 'translate'
            ? `Translate the following movie recap script into natural, engaging Burmese storytelling style. Keep character names consistent:\n\n${text}`
            : `Create 3 viral YouTube/Facebook Movie Recap thumbnail ideas for this story. Include catchy Burmese hook text (3-5 words) and visual scene description:\n\n${text}`;

        const gHost = "generativelanguage." + "googleapis.com";
        const gPath = "/v1beta/models/gemini-2.5-flash:generateContent?key=";
        const endpoint = "https://" + gHost + gPath + encodeURIComponent(apiKey);

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });

        const data = await res.json();
        if (data.candidates && data.candidates[0]) {
            return new Response(JSON.stringify({ reply: data.candidates[0].content.parts[0].text }), {
                headers: { "Content-Type": "application/json" }
            });
        } else {
            return new Response(JSON.stringify({ error: data.error?.message || "API Error" }), { status: 400 });
        }
    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500 });
    }
}
