import React, { useMemo, useRef, useState } from "react";
import html2pdf from "html2pdf.js";
import {
    X,
    Calendar,
    ShieldCheck,
    Trash2,
    Home,
    Download,
    Share2,
    Check,
    SlidersHorizontal,
    Award,
    Eye,
    EyeOff
} from "lucide-react";

const parseChfNumber = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(/['’\s]/g, "").replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

const parseDecimal = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(",", ".").replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

const formatChf = (amount) =>
    `${Math.round(amount || 0).toLocaleString("de-CH")} CHF`;

const estimateMetalwork = (item, areaNum) => {
    if (typeof item.metallbauSchaetzung === "number") {
        return {
            cost: item.metallbauSchaetzung,
            isSiaReady: item.metallbauSchaetzung === 0
        };
    }
    const note = String(item.metallbauNote || "").toLowerCase();
    const isPending =
        note.includes("offen") ||
        note.includes("prüfung") ||
        note.includes("sanierungsbedarf") ||
        note.includes("da verificare");
    const isReady =
        !isPending &&
        (note.includes("montiert") ||
            note.includes("saniert") ||
            note.includes("feuerverzinkt") ||
            note.includes("pulverbeschichtet") ||
            note.includes("inklusive") ||
            note.includes("kalkuliert"));

    if (isReady) {
        return { cost: 0, isSiaReady: true };
    }

    const estimatedLfm = Math.max(12, Math.min(48, Math.round((areaNum || 100) * 0.22)));
    const cost = Math.round((estimatedLfm * 360) / 100) * 100;
    return { cost, isSiaReady: false };
};

export default function KundenObjektVergleich({
    comparedItems = [],
    items = [],
    onRemove,
    onRemoveItem,
    onClear,
    onClearAll,
    onBookAppointment,
    lang = "de"
}) {
    const activeItems = comparedItems.length > 0 ? comparedItems : items;
    const handleRemove = onRemove || onRemoveItem;
    const handleClear = onClear || onClearAll;

    const isIt = lang === "it";
    const [onlyDifferences, setOnlyDifferences] = useState(false);
    const [includeMetalwork, setIncludeMetalwork] = useState(true);
    const [showWeights, setShowWeights] = useState(false);
    const [weightPrice, setWeightPrice] = useState(40);
    const [weightArea, setWeightArea] = useState(35);
    const [weightMetal, setWeightMetal] = useState(25);
    const [copiedLink, setCopiedLink] = useState(false);
    const [pdfStatus, setPdfStatus] = useState("");
    const exportRef = useRef(null);

    const t = {
        title: isIt ? "Confronto Immobili (Vista Cliente)" : "Objekt-Vergleich (Kundenansicht)",
        subtitle: isIt
            ? "Confronta fino a 3 immobili fianco a fianco incluse stime di metalcostruzione SIA 358 e costi totali."
            : "Vergleichen Sie bis zu 3 Immobilien Seite an Seite inklusive Metallbau-Reserve (SIA 358) und Gesamtkosten.",
        clearAll: isIt ? "Svuota confronto" : "Vergleich leeren",
        noItems: isIt
            ? "Nessun immobile selezionato per il confronto. Clicca su 'Confronta' su almeno due immobili per visualizzarli qui."
            : "Noch keine Objekte zum Vergleich ausgewählt. Klicken Sie bei mindestens zwei Objekten auf 'Vergleichen', um sie nebeneinanderzustellen.",
        onlyDiffs: isIt ? "Solo differenze" : "Nur Unterschiede",
        allRows: isIt ? "Mostra tutto" : "Alle Zeilen",
        includeMetal: isIt ? "Incl. riserva metalcostruzioni" : "Inkl. Metallbau-Reserve",
        weightsBtn: isIt ? "Pesi Match" : "Match-Gewichtung",
        exportPdf: isIt ? "Esporta PDF" : "PDF-Vergleich",
        shareLink: isIt ? "Copia link" : "Link kopieren",
        copied: isIt ? "Copiato!" : "Kopiert!",
        price: isIt ? "Prezzo d'acquisto" : "Kaufpreis",
        pricePerM2: isIt ? "Prezzo stimato / m²" : "Geschätzter m²-Preis",
        metalReserve: isIt ? "Stima metalcostruzioni" : "Metallbau-Reserve (Richtwert)",
        totalCost: isIt ? "Costo totale stimato" : "Gesamtkosten (inkl. Metallbau)",
        mortgageMonth: isIt ? "Interessi ipoteca / mese*" : "Hypothekarzins / Monat*",
        rooms: isIt ? "Locali" : "Zimmer",
        area: isIt ? "Superficie" : "Wohnfläche",
        persons: isIt ? "Idoneità" : "Eignung / Personen",
        location: isIt ? "Posizione" : "Ort / Region",
        metalFeature: isIt ? "Elemento Metalcostruzioni & BKP" : "Titocci Metallbau & BKP",
        siaReady: isIt ? "SIA 358 conforme" : "SIA 358 bereit",
        siaCheck: isIt ? "Offerta consigliata" : "Offerte / Prüfung empfohlen",
        appointmentBtn: isIt ? "Richiedi visita" : "Besichtigung anfragen",
        removeBtn: isIt ? "Rimuovi" : "Entfernen",
        topMatch: isIt ? "Miglior Match" : "Top-Match",
        bestBadge: isIt ? "Migliore" : "Bestwert",
        mortgageHint: isIt
            ? "*Orientamento: 20% fondi propri, tasso ipotecario 1.75% annuo."
            : "*Richtwert: 20 % Eigenmittel, 1.75 % Hypothekarzins p. a. (ohne Amortisation/NK)."
    };

    const enrichedItems = useMemo(() => {
        const base = activeItems.map((item) => {
            const priceNum = parseChfNumber(item.preis);
            const areaNum = parseDecimal(item.flaeche);
            const roomsNum = parseDecimal(item.zimmer);
            const pricePerM2 = priceNum > 0 && areaNum > 0 ? Math.round(priceNum / areaNum) : 0;
            const metal = estimateMetalwork(item, areaNum);
            const effectiveMetalCost = includeMetalwork ? metal.cost : 0;
            const totalCost = priceNum + effectiveMetalCost;
            const monthlyMortgage = totalCost > 0 ? Math.round((totalCost * 0.8 * 0.0175) / 12) : 0;

            return {
                ...item,
                _priceNum: priceNum,
                _areaNum: areaNum,
                _roomsNum: roomsNum,
                _pricePerM2: pricePerM2,
                _metalCost: metal.cost,
                _isSiaReady: metal.isSiaReady,
                _totalCost: totalCost,
                _monthlyMortgage: monthlyMortgage
            };
        });

        const validPrices = base.map((i) => i._totalCost || i._priceNum).filter((n) => n > 0);
        const minP = validPrices.length ? Math.min(...validPrices) : 1;
        const maxP = validPrices.length ? Math.max(...validPrices) : 1;

        const validAreas = base.map((i) => i._areaNum).filter((n) => n > 0);
        const minA = validAreas.length ? Math.min(...validAreas) : 1;
        const maxA = validAreas.length ? Math.max(...validAreas) : 1;

        const weightSum = Math.max(1, weightPrice + weightArea + weightMetal);

        return base.map((item) => {
            const targetPrice = item._totalCost || item._priceNum;
            const priceScore =
                maxP === minP || targetPrice <= 0
                    ? 100
                    : 100 - ((targetPrice - minP) / (maxP - minP)) * 60;
            const areaScore =
                maxA === minA || item._areaNum <= 0
                    ? 100
                    : 40 + ((item._areaNum - minA) / (maxA - minA)) * 60;
            const metalScore = item._isSiaReady ? 100 : 55;

            const matchScore = Math.round(
                (priceScore * weightPrice + areaScore * weightArea + metalScore * weightMetal) /
                    weightSum
            );

            return {
                ...item,
                _matchScore: matchScore
            };
        });
    }, [activeItems, includeMetalwork, weightPrice, weightArea, weightMetal]);

    const bestMetrics = useMemo(() => {
        if (enrichedItems.length < 2) return {};
        const positive = (arr) => arr.filter((v) => v > 0);
        const prices = positive(enrichedItems.map((i) => i._priceNum));
        const sqmPrices = positive(enrichedItems.map((i) => i._pricePerM2));
        const totals = positive(enrichedItems.map((i) => i._totalCost));
        const mortgages = positive(enrichedItems.map((i) => i._monthlyMortgage));
        const areas = positive(enrichedItems.map((i) => i._areaNum));
        const rooms = positive(enrichedItems.map((i) => i._roomsNum));
        const metalCosts = enrichedItems.map((i) => i._metalCost);
        const scores = enrichedItems.map((i) => i._matchScore);

        return {
            minPrice: prices.length ? Math.min(...prices) : null,
            minPricePerM2: sqmPrices.length ? Math.min(...sqmPrices) : null,
            minTotalCost: totals.length ? Math.min(...totals) : null,
            minMortgage: mortgages.length ? Math.min(...mortgages) : null,
            maxArea: areas.length ? Math.max(...areas) : null,
            maxRooms: rooms.length ? Math.max(...rooms) : null,
            minMetalCost: metalCosts.length ? Math.min(...metalCosts) : null,
            maxMatchScore: scores.length ? Math.max(...scores) : null
        };
    }, [enrichedItems]);

    const comparisonRows = useMemo(() => {
        const rows = [
            {
                key: "price",
                label: t.price,
                getValue: (item) => item.preis || "–",
                getDiffValue: (item) => item._priceNum,
                isBest: (item) =>
                    bestMetrics.minPrice !== null &&
                    item._priceNum === bestMetrics.minPrice &&
                    enrichedItems.some((o) => o._priceNum !== item._priceNum),
                isPrimary: true
            },
            {
                key: "pricePerM2",
                label: t.pricePerM2,
                getValue: (item) =>
                    item._pricePerM2 > 0
                        ? `${item._pricePerM2.toLocaleString("de-CH")} CHF / m²`
                        : "–",
                getDiffValue: (item) => item._pricePerM2,
                isBest: (item) =>
                    bestMetrics.minPricePerM2 !== null &&
                    item._pricePerM2 === bestMetrics.minPricePerM2 &&
                    enrichedItems.some((o) => o._pricePerM2 !== item._pricePerM2)
            },
            {
                key: "metalReserve",
                label: t.metalReserve,
                getValue: (item) =>
                    item._metalCost === 0
                        ? "0 CHF (SIA 358)"
                        : `~ ${formatChf(item._metalCost)}`,
                getDiffValue: (item) => item._metalCost,
                isBest: (item) =>
                    bestMetrics.minMetalCost !== null &&
                    item._metalCost === bestMetrics.minMetalCost &&
                    enrichedItems.some((o) => o._metalCost !== item._metalCost)
            },
            {
                key: "totalCost",
                label: t.totalCost,
                getValue: (item) =>
                    item._totalCost > 0 ? formatChf(item._totalCost) : "–",
                getDiffValue: (item) => item._totalCost,
                isBest: (item) =>
                    bestMetrics.minTotalCost !== null &&
                    item._totalCost === bestMetrics.minTotalCost &&
                    enrichedItems.some((o) => o._totalCost !== item._totalCost),
                isAccent: true
            },
            {
                key: "mortgageMonth",
                label: t.mortgageMonth,
                getValue: (item) =>
                    item._monthlyMortgage > 0
                        ? `~ ${formatChf(item._monthlyMortgage)}`
                        : "–",
                getDiffValue: (item) => item._monthlyMortgage,
                isBest: (item) =>
                    bestMetrics.minMortgage !== null &&
                    item._monthlyMortgage === bestMetrics.minMortgage &&
                    enrichedItems.some((o) => o._monthlyMortgage !== item._monthlyMortgage)
            },
            {
                key: "rooms",
                label: t.rooms,
                getValue: (item) => item.zimmer || "–",
                getDiffValue: (item) => item._roomsNum,
                isBest: (item) =>
                    bestMetrics.maxRooms !== null &&
                    item._roomsNum === bestMetrics.maxRooms &&
                    enrichedItems.some((o) => o._roomsNum !== item._roomsNum)
            },
            {
                key: "area",
                label: t.area,
                getValue: (item) => item.flaeche || "–",
                getDiffValue: (item) => item._areaNum,
                isBest: (item) =>
                    bestMetrics.maxArea !== null &&
                    item._areaNum === bestMetrics.maxArea &&
                    enrichedItems.some((o) => o._areaNum !== item._areaNum)
            },
            {
                key: "persons",
                label: t.persons,
                getValue: (item) => item.personen || "–",
                getDiffValue: (item) => item.personen || "",
                isBest: () => false
            },
            {
                key: "ort",
                label: t.location,
                getValue: (item) => item.ort || "–",
                getDiffValue: (item) => item.ort || "",
                isBest: () => false
            }
        ];

        if (!onlyDifferences || enrichedItems.length < 2) {
            return rows;
        }

        return rows.filter((row) => {
            const uniqueValues = new Set(enrichedItems.map((item) => String(row.getDiffValue(item))));
            return uniqueValues.size > 1;
        });
    }, [t, bestMetrics, enrichedItems, onlyDifferences]);

    const handleCopyShareLink = async () => {
        try {
            const ids = activeItems.map((i) => i.id).join(",");
            const url = `${window.location.origin}${window.location.pathname}?compare=${encodeURIComponent(ids)}`;
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            }
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        } catch {
            setCopiedLink(false);
        }
    };

    const handleExportPdf = async () => {
        if (!exportRef.current) return;
        try {
            setPdfStatus(isIt ? "Creazione PDF..." : "PDF wird erstellt...");
            await html2pdf()
                .from(exportRef.current)
                .set({
                    margin: 8,
                    filename: "Titocci-Immobilien-Vergleich.pdf",
                    image: { type: "jpeg", quality: 0.95 },
                    html2canvas: { scale: 2, useCORS: true },
                    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
                })
                .save();
            setPdfStatus(isIt ? "PDF esportato!" : "PDF gespeichert!");
            setTimeout(() => setPdfStatus(""), 2500);
        } catch {
            setPdfStatus(isIt ? "Esportazione non disponibile" : "PDF-Export hier nicht verfügbar");
            setTimeout(() => setPdfStatus(""), 2500);
        }
    };

    if (activeItems.length === 0) {
        return (
            <div
                style={{
                    backgroundColor: "#181818",
                    border: "1px dashed #3a3a3a",
                    borderRadius: "12px",
                    padding: "36px 20px",
                    textAlign: "center",
                    marginBottom: "28px"
                }}
            >
                <Home size={36} color="#666" style={{ marginBottom: "12px" }} />
                <h3 style={{ margin: "0 0 8px", color: "#eee" }}>{t.title}</h3>
                <p style={{ margin: "0 auto", maxWidth: "540px", color: "#888", fontSize: "14px" }}>
                    {t.noItems}
                </p>
            </div>
        );
    }

    const toolbarBtnStyle = (active = false) => ({
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        backgroundColor: active ? "#331414" : "#222",
        border: active ? "1px solid #e62b2b" : "1px solid #3a3a3a",
        color: active ? "#ff8b8b" : "#ccc",
        padding: "7px 12px",
        borderRadius: "6px",
        fontSize: "12px",
        cursor: "pointer"
    });

    return (
        <section
            aria-label={t.title}
            ref={exportRef}
            style={{
                backgroundColor: "#161616",
                border: "1px solid #333",
                borderRadius: "14px",
                padding: "24px",
                marginBottom: "32px",
                boxShadow: "0 10px 32px rgba(0,0,0,0.4)"
            }}
        >
            {/* Header & Aktionsleiste */}
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginBottom: "16px",
                    borderBottom: "1px solid #282828",
                    paddingBottom: "14px"
                }}
            >
                <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span
                            style={{
                                backgroundColor: "#e62b2b",
                                color: "#fff",
                                fontSize: "11px",
                                fontWeight: "bold",
                                padding: "2px 8px",
                                borderRadius: "4px"
                            }}
                        >
                            {activeItems.length} / 3 {isIt ? "Selezionati" : "Ausgewählt"}
                        </span>
                        <h2 style={{ margin: 0, fontSize: "1.35rem", color: "#fff" }}>{t.title}</h2>
                    </div>
                    <p style={{ margin: "4px 0 0", color: "#888", fontSize: "13px" }}>{t.subtitle}</p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    {enrichedItems.length >= 2 && (
                        <button
                            type="button"
                            onClick={() => setOnlyDifferences((prev) => !prev)}
                            style={toolbarBtnStyle(onlyDifferences)}
                        >
                            {onlyDifferences ? <Eye size={14} /> : <EyeOff size={14} />}
                            <span>{onlyDifferences ? t.allRows : t.onlyDiffs}</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => setIncludeMetalwork((prev) => !prev)}
                        style={toolbarBtnStyle(includeMetalwork)}
                    >
                        <ShieldCheck size={14} />
                        <span>{t.includeMetal}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowWeights((prev) => !prev)}
                        style={toolbarBtnStyle(showWeights)}
                    >
                        <SlidersHorizontal size={14} />
                        <span>{t.weightsBtn}</span>
                    </button>

                    <button type="button" onClick={handleCopyShareLink} style={toolbarBtnStyle(copiedLink)}>
                        {copiedLink ? <Check size={14} color="#22c55e" /> : <Share2 size={14} />}
                        <span>{copiedLink ? t.copied : t.shareLink}</span>
                    </button>

                    <button type="button" onClick={handleExportPdf} style={toolbarBtnStyle(false)}>
                        <Download size={14} />
                        <span>{pdfStatus || t.exportPdf}</span>
                    </button>

                    <button type="button" onClick={handleClear} style={toolbarBtnStyle(false)}>
                        <Trash2 size={14} color="#ff6b6b" />
                        <span>{t.clearAll}</span>
                    </button>
                </div>
            </div>

            {/* Optionale Match-Gewichtung */}
            {showWeights && (
                <div
                    style={{
                        backgroundColor: "#1d1d1d",
                        border: "1px solid #303030",
                        borderRadius: "10px",
                        padding: "14px 16px",
                        marginBottom: "18px",
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                        gap: "14px"
                    }}
                >
                    <label style={{ fontSize: "12px", color: "#ccc", display: "flex", flexDirection: "column", gap: "6px" }}>
                        <span>{isIt ? "Peso Prezzo" : "Preis-Gewichtung"}: {weightPrice}%</span>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={weightPrice}
                            onChange={(e) => setWeightPrice(Number(e.target.value))}
                        />
                    </label>
                    <label style={{ fontSize: "12px", color: "#ccc", display: "flex", flexDirection: "column", gap: "6px" }}>
                        <span>{isIt ? "Peso Superficie" : "Flächen-Gewichtung"}: {weightArea}%</span>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={weightArea}
                            onChange={(e) => setWeightArea(Number(e.target.value))}
                        />
                    </label>
                    <label style={{ fontSize: "12px", color: "#ccc", display: "flex", flexDirection: "column", gap: "6px" }}>
                        <span>{isIt ? "Peso Stato SIA 358" : "SIA-358-Zustand"}: {weightMetal}%</span>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={weightMetal}
                            onChange={(e) => setWeightMetal(Number(e.target.value))}
                        />
                    </label>
                </div>
            )}

            {/* Comparison Grid */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: `repeat(${enrichedItems.length}, minmax(260px, 1fr))`,
                    gap: "18px",
                    overflowX: "auto"
                }}
            >
                {enrichedItems.map((item) => {
                    const isTopMatch =
                        enrichedItems.length >= 2 &&
                        bestMetrics.maxMatchScore !== null &&
                        item._matchScore === bestMetrics.maxMatchScore;

                    return (
                        <div
                            key={item.id}
                            style={{
                                backgroundColor: "#1f1f1f",
                                border: isTopMatch ? "1px solid #22c55e" : "1px solid #303030",
                                borderRadius: "10px",
                                display: "flex",
                                flexDirection: "column",
                                overflow: "hidden"
                            }}
                        >
                            {/* Image Header with Remove Button & Badges */}
                            <div style={{ position: "relative", height: "170px", backgroundColor: "#2a2a2a" }}>
                                {item.image ? (
                                    <img
                                        src={item.image}
                                        alt={item.title}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    />
                                ) : (
                                    <div
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            color: "#777"
                                        }}
                                    >
                                        Kein Bild
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleRemove && handleRemove(item.id)}
                                    title={t.removeBtn}
                                    aria-label={`${t.removeBtn} ${item.title}`}
                                    style={{
                                        position: "absolute",
                                        top: "10px",
                                        right: "10px",
                                        backgroundColor: "rgba(0,0,0,0.75)",
                                        border: "1px solid rgba(255,255,255,0.2)",
                                        color: "#fff",
                                        borderRadius: "50%",
                                        width: "28px",
                                        height: "28px",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        cursor: "pointer"
                                    }}
                                >
                                    <X size={15} />
                                </button>

                                <div
                                    style={{
                                        position: "absolute",
                                        top: "10px",
                                        left: "10px",
                                        display: "flex",
                                        gap: "6px",
                                        flexWrap: "wrap"
                                    }}
                                >
                                    {item.tag && (
                                        <span
                                            style={{
                                                backgroundColor: "#e62b2b",
                                                color: "#fff",
                                                padding: "3px 8px",
                                                borderRadius: "4px",
                                                fontSize: "11px",
                                                fontWeight: "bold"
                                            }}
                                        >
                                            {item.tag}
                                        </span>
                                    )}
                                    {isTopMatch && (
                                        <span
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "4px",
                                                backgroundColor: "#14532d",
                                                border: "1px solid #22c55e",
                                                color: "#86efac",
                                                padding: "3px 8px",
                                                borderRadius: "4px",
                                                fontSize: "11px",
                                                fontWeight: "bold"
                                            }}
                                        >
                                            <Award size={12} />
                                            {t.topMatch} ({item._matchScore}%)
                                        </span>
                                    )}
                                </div>

                                <div
                                    style={{
                                        position: "absolute",
                                        bottom: "8px",
                                        right: "10px",
                                        backgroundColor: "rgba(0,0,0,0.78)",
                                        color: "#f5f5f5",
                                        padding: "3px 8px",
                                        borderRadius: "4px",
                                        fontSize: "11px"
                                    }}
                                >
                                    Match: {item._matchScore}%
                                </div>
                            </div>

                            {/* Property Info Table */}
                            <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column" }}>
                                <h4 style={{ margin: "0 0 6px", fontSize: "1.05rem", color: "#fff" }}>
                                    {item.title}
                                </h4>
                                <div style={{ fontSize: "13px", color: "#999", marginBottom: "14px" }}>
                                    {item.ort}
                                </div>

                                <div
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "10px",
                                        fontSize: "13px",
                                        marginBottom: "18px",
                                        borderTop: "1px solid #2b2b2b",
                                        paddingTop: "12px"
                                    }}
                                >
                                    {comparisonRows.map((row) => {
                                        const best = row.isBest(item);
                                        return (
                                            <div
                                                key={row.key}
                                                style={{
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    gap: "8px",
                                                    padding: best ? "4px 6px" : "0",
                                                    borderRadius: "4px",
                                                    backgroundColor: best ? "rgba(34, 197, 94, 0.1)" : "transparent"
                                                }}
                                            >
                                                <span style={{ color: "#888" }}>{row.label}:</span>
                                                <span
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "6px",
                                                        fontWeight: row.isPrimary || row.isAccent || best ? "bold" : "normal",
                                                        color: best
                                                            ? "#4ade80"
                                                            : row.isPrimary
                                                                ? "#e62b2b"
                                                                : row.isAccent
                                                                    ? "#fff"
                                                                    : "#ddd",
                                                        fontSize: row.isPrimary || row.isAccent ? "14px" : "13px",
                                                        textAlign: "right"
                                                    }}
                                                >
                                                    <span>{row.getValue(item)}</span>
                                                    {best && (
                                                        <span
                                                            style={{
                                                                fontSize: "10px",
                                                                padding: "1px 5px",
                                                                borderRadius: "3px",
                                                                backgroundColor: "#14532d",
                                                                color: "#86efac"
                                                            }}
                                                        >
                                                            {t.bestBadge}
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    })}

                                    {/* Metallbau Highlight */}
                                    <div
                                        style={{
                                            backgroundColor: item._isSiaReady ? "#132319" : "#251515",
                                            border: item._isSiaReady ? "1px solid #1f4b2e" : "1px solid #4a1c1c",
                                            borderRadius: "6px",
                                            padding: "8px 10px",
                                            marginTop: "4px"
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: "11px",
                                                color: item._isSiaReady ? "#4ade80" : "#ff7b7b",
                                                fontWeight: "bold",
                                                marginBottom: "4px",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "4px"
                                            }}
                                        >
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                <ShieldCheck size={13} />
                                                <span>{t.metalFeature}</span>
                                            </span>
                                            <span>{item._isSiaReady ? t.siaReady : t.siaCheck}</span>
                                        </div>
                                        <div style={{ fontSize: "12px", color: "#f0f0f0" }}>
                                            {item.metallbauNote || "Geländer nach SIA 358 & Korrosionsschutz inklusive"}
                                        </div>
                                    </div>
                                </div>

                                {/* Book Appointment CTA */}
                                <div style={{ marginTop: "auto" }}>
                                    <button
                                        type="button"
                                        onClick={() => onBookAppointment && onBookAppointment(item)}
                                        style={{
                                            width: "100%",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: "8px",
                                            padding: "10px 14px",
                                            borderRadius: "6px",
                                            border: "none",
                                            backgroundColor: "#e62b2b",
                                            color: "#fff",
                                            fontWeight: "bold",
                                            fontSize: "13px",
                                            cursor: "pointer",
                                            transition: "background-color 0.2s ease"
                                        }}
                                    >
                                        <Calendar size={15} />
                                        <span>{t.appointmentBtn}</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div style={{ marginTop: "12px", fontSize: "11px", color: "#777" }}>
                {t.mortgageHint}
            </div>
        </section>
    );
}
