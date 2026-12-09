/**
 * Client-seitige Dokumenten- und PDF-OCR-Hilfsfunktionen inkl. optionalem
 * /api/ocr-extract Worker-Aufruf und deterministischem Regex-Fallback.
 */

const TICINO_PLACES = [
    "Locarno",
    "Ascona",
    "Avegno",
    "Minusio",
    "Lugano",
    "Bellinzona",
    "Tenero",
    "Gordola",
    "Maggia",
    "Losone",
    "Brissago",
    "Mendrisio",
    "Ronco sopra Ascona",
    "Muralto",
    "Orselina"
];

/**
 * Extrahiert lesbaren Text aus unkomprimierten PDF-Streams / Text-Operatoren
 * oder regulären Textdateien, ohne externe Worker-Abhängigkeit.
 */
export function extractReadableTextFromBuffer(buffer, fileName = "") {
    if (!buffer) return "";
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const raw = new TextDecoder("latin1").decode(bytes);

    // Falls kein PDF-Header vorhanden ist, direkt als UTF-8 interpretieren
    if (!raw.startsWith("%PDF") && !fileName.toLowerCase().endsWith(".pdf")) {
        return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }

    const chunks = [];
    // PDF Text-Literale in Klammern (...) vor Tj/TJ erkennen
    const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
    let match;
    while ((match = literalRegex.exec(raw)) !== null) {
        const cleaned = match[1]
            .replace(/\\n/g, "\n")
            .replace(/\\r/g, " ")
            .replace(/\\t/g, " ")
            .replace(/\\\(/g, "(")
            .replace(/\\\)/g, ")")
            .replace(/\\\\/g, "\\");
        if (cleaned.trim()) chunks.push(cleaned);
    }

    // TJ-Arrays [...] TJ erkennen
    const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
    while ((match = tjArrayRegex.exec(raw)) !== null) {
        const inner = match[1].match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
        const joined = inner
            .map((part) => part.slice(1, -1).replace(/\\\(/g, "(").replace(/\\\)/g, ")"))
            .join("");
        if (joined.trim()) chunks.push(joined);
    }

    if (chunks.length > 0) {
        return chunks.join(" ").replace(/\s+/g, " ").trim();
    }

    // Fallback: lesbare ASCII/UTF-8-Segmente extrahieren
    const printable = raw
        .replace(/[^\x20-\x7E\xC0-\xFF\n]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    return printable.slice(0, 12000);
}

/**
 * Parst strukturierte Immobilien-Inseratsdaten aus Exposé-Text.
 */
export function parseInseratFromText(text, fallbackTitle = "") {
    const src = String(text || "").trim();
    const lines = src
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

    // Titel: explizites Feld oder erste aussagekräftige Zeile
    const titleMatch = src.match(/(?:Objekt(?:titel)?|Titel|Titolo|Projekt)\s*[:\-]\s*([^\n\r]+)/i);
    let title = titleMatch ? titleMatch[1].trim() : "";
    if (!title && lines.length > 0) {
        title = lines.find((l) => l.length >= 6 && !l.startsWith("%PDF")) || "";
    }
    if (!title && fallbackTitle) {
        title = fallbackTitle.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    }

    // Ort im Tessin oder explizites Ortsfeld
    let ort = "";
    const ortMatch = src.match(/(?:Ort|Standort|Località|Lage)\s*[:\-]\s*([^\n\r,;]+)/i);
    if (ortMatch) {
        ort = ortMatch[1].trim();
    } else {
        const foundPlace = TICINO_PLACES.find((p) => new RegExp(`\\b${p}\\b`, "i").test(src));
        if (foundPlace) ort = `${foundPlace} TI`;
    }

    // Kaufpreis in CHF
    let preis = "";
    const priceMatch =
        src.match(/(?:Kaufpreis|Preis|Prezzo|Richtpreis)\s*[:\-]?\s*(?:CHF|Fr\.?)?\s*([\d'’.,\s]{5,15})/i) ||
        src.match(/(?:CHF|Fr\.?)\s*([\d'’.,]{5,15})/i) ||
        src.match(/([\d'’.,]{5,15})\s*CHF/i);
    if (priceMatch) {
        const digits = priceMatch[1].replace(/[^0-9]/g, "");
        if (digits.length >= 4) {
            preis = `${Number(digits).toLocaleString("de-CH")} CHF`;
        }
    }

    // Zimmer (auf derselben Zeile oder explizites "Zimmer: X" Feld)
    let zimmer = "";
    const zimmerMatch =
        src.match(/\b(\d{1,2}(?:[.,]\d)?)[ \t]*(?:Zimmer|Zi\.|Locali|Stanze)\b/i) ||
        src.match(/(?:Zimmer|Locali|Stanze)\s*[:\-][ \t]*(\d{1,2}(?:[.,]\d)?)/i);
    if (zimmerMatch) {
        zimmer = `${zimmerMatch[1].replace(",", ".")} Zimmer`;
    }

    // Wohnfläche
    let flaeche = "";
    const areaMatch =
        src.match(/\b(\d{2,4}(?:[.,]\d)?)[ \t]*(?:m²|m2|qm|mq)/i) ||
        src.match(/(?:Wohnfläche|Fläche|Superficie)\s*[:\-][ \t]*(\d{2,4}(?:[.,]\d)?)/i);
    if (areaMatch) {
        flaeche = `${areaMatch[1].replace(",", ".")} m²`;
    }

    // Personen
    let personen = "";
    const persMatch = src.match(/\b(\d{1,2})[ \t]*(?:Personen|Pers\.|Persone)\b/i);
    if (persMatch) {
        personen = persMatch[1];
    } else if (zimmer) {
        const z = parseFloat(zimmer);
        if (!Number.isNaN(z)) personen = String(Math.max(1, Math.round(z)));
    }

    // Metallbau / SIA-Hinweis
    let metallbauNote = "";
    const metalLines = src
        .split(/[.\n\r]+/)
        .map((s) => s.trim())
        .filter((s) => /sia\s*358|bkp\s*272|geländer|parapett|balkon|terrasse|treppe|tor|metallbau|inox|verzinkt/i.test(s));
    if (metalLines.length > 0) {
        metallbauNote = metalLines.slice(0, 2).join(" • ").slice(0, 140);
    }

    const tag = /exklusiv|attico|panorama|luxus/i.test(src)
        ? "Exklusiv"
        : /neu|neubau/i.test(src)
            ? "Neu"
            : "";

    return {
        title,
        ort,
        preis,
        zimmer,
        flaeche,
        personen,
        tag,
        metallbauNote
    };
}

/**
 * Parst Metallbau-Ausschreibung / Bauplan-Masse (Laufmeter, Gewerk, Material).
 */
export function parseMetallbauFromText(text) {
    const src = String(text || "").trim();

    const lfmMatches = [...src.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:lfm|laufmeter|m'|lm\b)/gi)];
    const totalLfm = lfmMatches.reduce((sum, m) => sum + parseFloat(m[1].replace(",", ".")), 0);

    let metalService = "Balkongeländer SIA 358";
    if (/treppe|podest|scala|handlauf/i.test(src)) {
        metalService = "Aussentreppe / Podest";
    } else if (/tor|sichtschutz|zaun|cancello|gitter/i.test(src)) {
        metalService = "Einfahrtstor & Sichtschutz";
    }

    let metalMaterial = "Stahl feuerverzinkt";
    if (/chromstahl|inox|edelstahl|v2a|v4a/i.test(src)) {
        metalMaterial = "Chromstahl / Inox";
    } else if (/verbundglas|glas|vsg/i.test(src)) {
        metalMaterial = "Stahl + Verbundglas";
    }

    const metalMontage = /ab werk|ohne montage|nur lieferung/i.test(src)
        ? "Nur Lieferung ab Werk"
        : "Inkl. Montage vor Ort";

    return {
        metalService,
        metalMaterial,
        metalMontage,
        metalLfm: totalLfm > 0 ? Math.max(1, Math.round(totalLfm)) : 12
    };
}

/**
 * Parst Kontaktdaten eines Leads aus E-Mail-, Visitenkarten- oder PDF-Text.
 */
export function parseLeadFromText(text) {
    const src = String(text || "").trim();
    const lines = src
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

    const emailMatch = src.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const phoneMatch = src.match(/(?:\+41|0041|0)\s?(?:\d{2})\s?\d{3}\s?\d{2}\s?\d{2}/);
    const nameMatch = src.match(/(?:Name|Kontakt|Firma|Absender|Kunde)\s*[:\-]\s*([^\n\r]+)/i);
    const objektMatch = src.match(/(?:Objekt|Betreff|Projekt|Inserat)\s*[:\-]\s*([^\n\r]+)/i);

    let name = nameMatch ? nameMatch[1].trim() : "";
    if (!name && lines.length > 0) {
        const candidate = lines.find(
            (l) => l.length >= 3 && !l.includes("@") && !/^\+?\d/.test(l)
        );
        if (candidate) name = candidate;
    }

    return {
        name,
        email: emailMatch ? emailMatch[0] : "",
        phone: phoneMatch ? phoneMatch[0].replace(/\s+/g, " ").trim() : "",
        objektTitle: objektMatch ? objektMatch[1].trim() : "",
        note: src.slice(0, 180).replace(/\s+/g, " ")
    };
}

function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

/**
 * Liest eine hochgeladene Datei (PDF, TXT, CSV, Bild) aus und versucht
 * optional /api/ocr-extract (Gemini Worker) mit lokalem Regex-Fallback.
 */
export async function analyzeUploadedDocument(file, mode = "inserat", { useRemoteOcr = true } = {}) {
    if (!file) {
        throw new Error("Keine Datei ausgewählt.");
    }

    const buffer = typeof file.arrayBuffer === "function"
        ? await file.arrayBuffer()
        : new TextEncoder().encode(String(file.content || "")).buffer;

    const extractedText = extractReadableTextFromBuffer(buffer, file.name || "");

    if (useRemoteOcr && typeof fetch === "function") {
        try {
            const isSmallBinary = buffer.byteLength <= 3 * 1024 * 1024;
            const fileBase64 = isSmallBinary ? arrayBufferToBase64(buffer) : "";
            const res = await fetch("/api/ocr-extract", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode,
                    text: extractedText,
                    fileName: file.name || "",
                    mimeType: file.type || "application/pdf",
                    fileBase64
                })
            });

            if (res.ok) {
                const payload = await res.json();
                if (payload && payload.data && Object.keys(payload.data).length > 0) {
                    return {
                        source: payload.source || "gemini-ocr",
                        rawText: extractedText,
                        data: payload.data
                    };
                }
            }
        } catch {
            // Fallback auf lokale Extraktion unten
        }
    }

    let data = {};
    if (mode === "metallbau") {
        data = parseMetallbauFromText(extractedText);
    } else if (mode === "lead") {
        data = parseLeadFromText(extractedText);
    } else {
        data = parseInseratFromText(extractedText, file.name || "");
    }

    return {
        source: "lokaler PDF/Text-Parser",
        rawText: extractedText,
        data
    };
}

/**
 * Skaliert und komprimiert ein Bild-File auf eine Data-URL für localStorage.
 */
export async function compressImageFileToDataUrl(file, maxWidth = 960, quality = 0.78) {
    const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Bild konnte nicht gelesen werden"));
        reader.readAsDataURL(file);
    });

    if (typeof document === "undefined" || typeof Image === "undefined") {
        return rawDataUrl;
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            try {
                const scale = img.width > maxWidth ? maxWidth / img.width : 1;
                const canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    resolve(rawDataUrl);
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", quality));
            } catch {
                resolve(rawDataUrl);
            }
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
    });
}

/**
 * Liest ein Dokument als Data-URL für den Dokumenten-Vault ein.
 */
export function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden"));
        reader.readAsDataURL(file);
    });
}
