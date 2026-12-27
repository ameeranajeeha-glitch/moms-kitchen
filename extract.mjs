const reply = (status, text) => new Response(text, { status });

export default async (req) => {
  if (req.method !== "POST") return reply(405, "POST only");
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) return reply(500, "GEMINI_API_KEY is not set");
  const model = Netlify.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";

  const { image = "", prompt = "" } = await req.json().catch(() => ({}));
  const data = image.split("data:image/jpeg;base64,")[1];
  if (!data || data.length > 3_000_000 || !prompt || prompt.length > 3000)
    return reply(400, "Bad request");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/jpeg", data } }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );
  if (!res.ok) {
    console.error(res.status, await res.text());
    return reply(502, "Gemini request failed");
  }
  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
  return text ? reply(200, text) : reply(502, "Empty reply");
};

export const config = {
  path: "/api/extract",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
