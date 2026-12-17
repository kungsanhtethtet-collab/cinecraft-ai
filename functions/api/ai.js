export default async (req) => {
    try {
        const { mode, text } = await req.json();
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return new Response(JSON.stringify({ error: "Netlify Settings ထဲမှာ GEMINI_API_KEY မထည့်ရသေးပါ" }), { status: 500 });
        }

        const prompt = mode === 'translate'
            ? `Translate the following movie recap script into natural, engaging Burmese storytelling style. Keep character names consistent:\n\n${text}`
            : `Create 3 viral YouTube/Facebook Movie Recap thumbnail ideas for this story. Include catchy Burmese hook text (3-5 words) and visual scene description:\n\n${text}`;

        const gHost = "generativelanguage." + "googleapis.com";
        const gPath = "/v1beta/models/gemini-3.1-flash-lite:generateContent?key=";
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
};

export const config = { path: "/api/ai" };
