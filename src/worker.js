import { GoogleGenAI } from "@google/genai";

function buildOcrPrompt(mode = "inserat") {
    if (mode === "metallbau") {
        return [
            "Du bist ein technischer Kalkulator für Titocci Metalcostruzioni SAGL (Tessin, Schweiz).",
            "Extrahiere aus dem folgenden Bauplan, Leistungsverzeichnis oder Text relevante Metallbau-Daten als reines JSON-Objekt (ohne Markdown-Codeblock):",
            "{",
            '  "metalService": "Balkongeländer SIA 358" | "Aussentreppe / Podest" | "Einfahrtstor & Sichtschutz",',
            '  "metalMaterial": "Stahl feuerverzinkt" | "Chromstahl / Inox" | "Stahl + Verbundglas",',
            '  "metalMontage": "Inkl. Montage vor Ort" | "Nur Lieferung ab Werk",',
            '  "metalLfm": number,',
            '  "metallbauNote": string,',
            '  "confidence": number',
            "}"
        ].join("\n");
    }

    if (mode === "lead") {
        return [
            "Du bist ein CRM-Assistent für Titocci Immobilien & Metalcostruzioni SAGL.",
            "Extrahiere Kontaktdaten eines Interessenten aus dem folgenden Text/Dokument als reines JSON-Objekt (ohne Markdown-Codeblock):",
            "{",
            '  "name": string,',
            '  "email": string,',
            '  "phone": string,',
            '  "objektTitle": string,',
            '  "note": string',
            "}"
        ].join("\n");
    }

    return [
        "Du bist ein Immobilien-Datenextraktor für das Tessin (Schweiz).",
        "Extrahiere aus dem folgenden Immobilien-Exposé oder Dokument strukturierte Inseratsdaten als reines JSON-Objekt (ohne Markdown-Codeblock):",
        "{",
        '  "title": string,',
        '  "ort": string,',
        '  "preis": string,',
        '  "zimmer": string,',
        '  "flaeche": string,',
        '  "personen": string,',
        '  "tag": string,',
        '  "metallbauNote": string',
        "}"
    ].join("\n");
}

function parseJsonResponse(text) {
    const cleaned = String(text || "")
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    return JSON.parse(match ? match[0] : cleaned);
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        if (url.pathname === "/api/chat" && request.method === "POST") {
            try {
                const { messages } = await request.json();

                if (!Array.isArray(messages) || messages.length === 0) {
                    return Response.json(
                        { error: "Messages array is required" },
                        { status: 400 }
                    );
                }

                const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

                const contents = messages.map((message) => ({
                    role: message.role === "assistant" ? "model" : "user",
                    parts: [{ text: message.content }],
                }));

                const response = await ai.models.generateContent({
                    model: "gemini-3.5-flash-lite",
                    contents,
                });

                return Response.json({
                    reply: response.text,
                });
            } catch (error) {
                console.error("Worker /api/chat Fehler:", error);
                return Response.json(
                    { error: error?.message || "Gemini-Fehler im Worker" },
                    { status: 500 }
                );
            }
        }

        if (url.pathname === "/api/ocr-extract" && request.method === "POST") {
            try {
                const body = await request.json();
                const { mode = "inserat", text = "", fileBase64 = "", mimeType = "", fileName = "" } = body || {};

                if (!text && !fileBase64) {
                    return Response.json(
                        { error: "Text oder Datei-Inhalt erforderlich" },
                        { status: 400 }
                    );
                }

                if (!env.GEMINI_API_KEY) {
                    return Response.json(
                        { error: "GEMINI_API_KEY nicht konfiguriert" },
                        { status: 503 }
                    );
                }

                const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
                const parts = [{ text: buildOcrPrompt(mode) }];

                if (fileName) {
                    parts.push({ text: `Dateiname: ${fileName}` });
                }
                if (text) {
                    parts.push({ text: `Dokumenttext:\n${String(text).slice(0, 18000)}` });
                }
                if (fileBase64 && mimeType) {
                    parts.push({
                        inlineData: {
                            data: fileBase64,
                            mimeType
                        }
                    });
                }

                const response = await ai.models.generateContent({
                    model: "gemini-3.5-flash-lite",
                    contents: [{ role: "user", parts }]
                });

                const extracted = parseJsonResponse(response.text);
                return Response.json({
                    source: "gemini-ocr",
                    data: extracted
                });
            } catch (error) {
                console.error("Worker /api/ocr-extract Fehler:", error);
                return Response.json(
                    { error: error?.message || "OCR-Extraktion fehlgeschlagen" },
                    { status: 500 }
                );
            }
        }

        if (env.ASSETS) {
            return env.ASSETS.fetch(request);
        }

        return new Response("Not Found", { status: 404 });
    },
};
