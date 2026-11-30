import React, { useMemo, useRef, useState } from "react";
import validator from "validator";
import {
    Building2,
    PlusCircle,
    Users,
    Trash2,
    ShieldCheck,
    Save,
    Trophy,
    Star,
    ArrowUpDown,
    ThumbsUp,
    CheckSquare,
    Square,
    RotateCcw
} from "lucide-react";

const parseNumber = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val)
        .replace(/'/g, "")
        .replace(/,/g, ".")
        .replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

export default function MaklerDashboard({
                                            inserate = [],
                                            onUpdateStatus,
                                            onCreateInserat,
                                            onDeleteInserat,
                                            onRateInserat, // Optional: (id, ratingData) => void
                                            leads = [],
                                            onUpdateLeadStatus,
                                            onAddLead,
                                            lang = "de"
                                        }) {
    const isIt = lang === "it";
    const [activeTab, setActiveTab] = useState("inserate"); // "inserate" | "vergleich" | "neu" | "leads"
    const [statusFilter, setStatusFilter] = useState("alle");
    const [sortBy, setSortBy] = useState("ranking"); // "ranking" | "rating" | "pricePerSqm" | "votes"

    // Lokale User-Bewertungen (falls kein externer Handler übergeben wird)
    const [userRatings, setUserRatings] = useState(() => ({}));
    const [selectedCompareIds, setSelectedCompareIds] = useState(() => []);

    // Formular für neues Inserat
    const [formTitle, setFormTitle] = useState("");
    const [formOrt, setFormOrt] = useState("Locarno TI");
    const [formPreis, setFormPreis] = useState("");
    const [formZimmer, setFormZimmer] = useState("4.5 Zimmer");
    const [formFlaeche, setFormFlaeche] = useState("");
    const [formPersonen, setFormPersonen] = useState("4");
    const [formTag, setFormTag] = useState("Neu");
    const [formStatus, setFormStatus] = useState("Aktiv");
    const [formMetallbauNote, setFormMetallbauNote] = useState("");

    // Formular für neuen Lead
    const [leadName, setLeadName] = useState("");
    const [leadEmail, setLeadEmail] = useState("");
    const [leadPhone, setLeadPhone] = useState("");
    const [leadObjekt, setLeadObjekt] = useState("");
    const [leadNote, setLeadNote] = useState("");
    const [emailError, setEmailError] = useState("");
    const emailInputRef = useRef(null);

    const checkEmailValid = (value) => {
        const trimmed = value.trim();
        if (!trimmed) {
            setEmailError(isIt ? "Inserisci un indirizzo e-mail" : "Bitte eine E-Mail-Adresse eingeben");
            return false;
        }
        if (!validator.isEmail(trimmed)) {
            setEmailError(isIt ? "Indirizzo e-mail non valido" : "Bitte geben Sie eine gültige E-Mail-Adresse ein");
            return false;
        }
        setEmailError("");
        return true;
    };

    const handleEmailChange = (e) => {
        const value = e.target.value;
        setLeadEmail(value);
        if (!value.trim()) {
            setEmailError("");
        } else {
            checkEmailValid(value);
        }
    };

    // Bewertung & Ranking-Logik
    const handleUserScore = (id, stars, deltaVote = 0) => {
        setUserRatings((prev) => {
            const existing = prev[id] || { stars: 4, votes: 0 };
            const nextStars = stars !== null ? stars : existing.stars;
            const nextVotes = Math.max(0, existing.votes + deltaVote);
            const updated = {
                ...prev,
                [id]: {
                    stars: nextStars,
                    votes: nextVotes,
                    updatedAt: new Date().toISOString()
                }
            };
            if (typeof onRateInserat === "function") {
                onRateInserat(id, updated[id]);
            }
            return updated;
        });
    };

    const handleResetRating = (id) => {
        setUserRatings((prev) => {
            const copy = { ...prev };
            delete copy[id];
            if (typeof onRateInserat === "function") {
                onRateInserat(id, null);
            }
            return copy;
        });
    };

    const toggleCompareSelection = (id) => {
        setSelectedCompareIds((prev) => {
            if (prev.includes(id)) return prev.filter((item) => item !== id);
            if (prev.length >= 4) return [...prev.slice(1), id]; // max. 4 im Direktvergleich
            return [...prev, id];
        });
    };

    // Auswertung und Ranking aller Inserate
    const evaluatedInserate = useMemo(() => {
        const enriched = inserate.map((item) => {
            const priceNum = parseNumber(item.preis);
            const areaNum = parseNumber(item.flaeche);
            const pricePerSqm = priceNum > 0 && areaNum > 0 ? Math.round(priceNum / areaNum) : null;

            const baseRating = typeof item.rating === "number" ? item.rating : 3.8;
            const baseVotes = typeof item.votes === "number" ? item.votes : 1;
            const local = userRatings[item.id];

            const localVotes = local ? local.votes : 0;
            const totalVotes = baseVotes + localVotes;

            const avgRating =
                local && local.stars
                    ? Number(
                        (
                            (baseRating * baseVotes + local.stars * Math.max(1, localVotes)) /
                            (baseVotes + Math.max(1, localVotes))
                        ).toFixed(2)
                    )
                    : Number(baseRating.toFixed(2));

            // Kombinierter Ranking-Score (0–100): 65% Bewertung, 20% Stimmengewicht, 15% attraktiver m²-Preis
            const ratingScore = (avgRating / 5) * 65;
            const voteScore = Math.min(20, Math.log10(totalVotes + 1) * 12);
            const sqmScore =
                pricePerSqm !== null
                    ? Math.max(0, Math.min(15, 15 - ((pricePerSqm - 4500) / 10000) * 15))
                    : 7.5;

            const rankingScore = Number((ratingScore + voteScore + sqmScore).toFixed(1));

            return {
                ...item,
                priceNum,
                areaNum,
                pricePerSqm,
                avgRating,
                totalVotes,
                localVotes,
                userStars: local?.stars ?? null,
                rankingScore
            };
        });

        const sorted = [...enriched].sort((a, b) => {
            if (sortBy === "rating") return b.avgRating - a.avgRating || b.totalVotes - a.totalVotes;
            if (sortBy === "votes") return b.totalVotes - a.totalVotes || b.avgRating - a.avgRating;
            if (sortBy === "pricePerSqm") {
                if (a.pricePerSqm === null) return 1;
                if (b.pricePerSqm === null) return -1;
                return a.pricePerSqm - b.pricePerSqm;
            }
            return b.rankingScore - a.rankingScore;
        });

        return sorted.map((item, idx) => ({
            ...item,
            rank: idx + 1
        }));
    }, [inserate, userRatings, sortBy]);

    // KPI-Berechnungen
    const totalCount = inserate.length;
    const activeCount = inserate.filter((item) => (item.status || "Aktiv") === "Aktiv").length;
    const reservedCount = inserate.filter((item) => item.status === "Reserviert").length;
    const soldCount = inserate.filter((item) => item.status === "Verkauft").length;

    const totalVolume = inserate.reduce((acc, curr) => acc + parseNumber(curr.preis), 0);
    const openLeadsCount = leads.filter((l) => l.status === "Neu" || l.status === "In Prüfung").length;

    const topRankedItem = evaluatedInserate[0] || null;

    const comparePool = useMemo(() => {
        if (selectedCompareIds.length > 0) {
            return evaluatedInserate.filter((item) => selectedCompareIds.includes(item.id));
        }
        return evaluatedInserate.slice(0, 3);
    }, [evaluatedInserate, selectedCompareIds]);

    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (!formTitle.trim()) {
            alert(isIt ? "Inserisci un titolo valido" : "Bitte geben Sie einen Objekttitel ein");
            return;
        }

        const newItem = {
            id: Date.now(),
            title: formTitle.trim(),
            ort: formOrt,
            preis: formPreis.includes("CHF") ? formPreis : `${formPreis || "Auf Anfrage"} CHF`,
            zimmer: formZimmer,
            flaeche: formFlaeche.includes("m²") ? formFlaeche : `${formFlaeche || "100"} m²`,
            personen: `${formPersonen || "4"} Personen`,
            tag: formTag,
            status: formStatus,
            rating: 4.0,
            votes: 1,
            metallbauNote: formMetallbauNote || "Geländer nach SIA 358 & Korrosionsschutz inklusive",
            image: null
        };

        onCreateInserat?.(newItem);

        setFormTitle("");
        setFormPreis("");
        setFormFlaeche("");
        setFormMetallbauNote("");
        setActiveTab("inserate");
    };

    const handleAddLeadSubmit = (e) => {
        e.preventDefault();
        const isNameValid = Boolean(leadName.trim());
        const isEmailValid = checkEmailValid(leadEmail);

        if (!isNameValid || !isEmailValid) {
            if (!isNameValid) {
                alert(isIt ? "Inserisci un nome valido" : "Bitte geben Sie einen Namen ein");
            } else if (!isEmailValid) {
                emailInputRef.current?.focus();
            }
            return;
        }

        const newLead = {
            id: Date.now(),
            name: leadName.trim(),
            email: leadEmail.trim(),
            phone: leadPhone.trim() || "+41 91 000 00 00",
            objektTitle: leadObjekt || inserate[0]?.title || "Allgemeine Anfrage",
            status: "Neu",
            date: new Date().toLocaleDateString("de-CH"),
            note: leadNote.trim() || "Direkte Anfrage über Portal"
        };

        onAddLead?.(newLead);
        setLeadName("");
        setLeadEmail("");
        setLeadPhone("");
        setLeadNote("");
        setEmailError("");
    };

    const filteredInserate = inserate.filter((item) => {
        const itemStatus = item.status || "Aktiv";
        if (statusFilter === "alle") return true;
        return itemStatus === statusFilter;
    });

    const tabBtnStyle = (tabKey) => ({
        padding: "9px 15px",
        borderRadius: "6px",
        border: activeTab === tabKey ? "1px solid #e62b2b" : "1px solid #383838",
        backgroundColor: activeTab === tabKey ? "#381414" : "#222",
        color: activeTab === tabKey ? "#ff7b7b" : "#ccc",
        fontWeight: "bold",
        fontSize: "13px",
        cursor: "pointer"
    });

    const inputStyle = {
        width: "100%",
        backgroundColor: "#262626",
        border: "1px solid #3d3d3d",
        borderRadius: "6px",
        padding: "9px 12px",
        color: "#fff",
        fontSize: "13px",
        outline: "none",
        boxSizing: "border-box"
    };

    return (
        <div
            style={{
                backgroundColor: "#161616",
                border: "1px solid #2d2d2d",
                borderRadius: "14px",
                padding: "24px",
                marginBottom: "32px",
                boxShadow: "0 12px 36px rgba(0,0,0,0.4)"
            }}
        >
            {/* Header & Tabs */}
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "14px",
                    paddingBottom: "18px",
                    borderBottom: "1px solid #262626"
                }}
            >
                <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span
                            style={{
                                backgroundColor: "#b91c1c",
                                color: "#fff",
                                fontSize: "11px",
                                fontWeight: "bold",
                                padding: "3px 8px",
                                borderRadius: "4px"
                            }}
                        >
                            MAKLER-PORTAL &amp; CRM
                        </span>
                        <h2 style={{ margin: 0, fontSize: "1.4rem", color: "#fff" }}>
                            {isIt ? "Cockpit Agente Immobiliare" : "Makler- & Verwaltungscockpit"}
                        </h2>
                    </div>
                    <p style={{ margin: "4px 0 0", color: "#888", fontSize: "13px" }}>
                        {isIt
                            ? "Gestisci annunci, confronti, ranking utenti, lead e note Titocci."
                            : "Verwalten Sie Objekte, Direktvergleiche, User-Ranking, Leads und Titocci-Metallbaunotizen."}
                    </p>
                </div>

                {/* Sub-Navigation Tabs */}
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setActiveTab("inserate")} style={tabBtnStyle("inserate")}>
                        <Building2 size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "I Miei Annunci" : "Inserate-Manager"} ({inserate.length})
                    </button>

                    <button type="button" onClick={() => setActiveTab("vergleich")} style={tabBtnStyle("vergleich")}>
                        <Trophy size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Confronto & Ranking" : "Vergleich & Ranking"}
                    </button>

                    <button type="button" onClick={() => setActiveTab("neu")} style={tabBtnStyle("neu")}>
                        <PlusCircle size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Nuovo Annuncio" : "Neues Inserat erfassen"}
                    </button>

                    <button type="button" onClick={() => setActiveTab("leads")} style={tabBtnStyle("leads")}>
                        <Users size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Richieste & Lead" : "Interessenten & Leads"} ({leads.length})
                    </button>
                </div>
            </div>

            {/* KPI Widgets */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "14px",
                    margin: "20px 0 24px"
                }}
            >
                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Totale Immobili" : "Gesamte Inserate"}</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: "bold", color: "#fff", marginTop: "4px" }}>{totalCount}</div>
                    <div style={{ fontSize: "11px", color: "#4ade80", marginTop: "2px" }}>
                        {activeCount} {isIt ? "attivi online" : "aktiv online"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Top Ranking" : "Top-Ranking (#1)"}</div>
                    <div
                        style={{
                            fontSize: "1.05rem",
                            fontWeight: "bold",
                            color: "#fbbf24",
                            marginTop: "6px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis"
                        }}
                    >
                        {topRankedItem ? topRankedItem.title : "–"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                        {topRankedItem
                            ? `Score ${topRankedItem.rankingScore} • ★ ${topRankedItem.avgRating} (${topRankedItem.totalVotes} Stimmen)`
                            : "Keine Daten"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Lead / Richieste aperte" : "Offene Kundenanfragen"}</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: "bold", color: "#f59e0b", marginTop: "4px" }}>{openLeadsCount}</div>
                    <div style={{ fontSize: "11px", color: "#fbbf24", marginTop: "2px" }}>
                        {isIt ? "Necessitano contatto" : "Rückruf / Termin nötig"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Volume Portafoglio" : "Portfoliovolumen (CHF)"}</div>
                    <div style={{ fontSize: "1.4rem", fontWeight: "bold", color: "#e62b2b", marginTop: "4px" }}>
                        {totalVolume > 0 ? `${(totalVolume / 1000000).toFixed(2)} Mio.` : "–"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#888", marginTop: "2px" }}>
                        {reservedCount} {isIt ? "riservati" : "reserviert"}, {soldCount} {isIt ? "venduti" : "verkauft"}
                    </div>
                </div>
            </div>

            {/* TAB 1: Inserate-Verwaltung */}
            {activeTab === "inserate" && (
                <div>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px",
                            marginBottom: "16px"
                        }}
                    >
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            {["alle", "Aktiv", "Entwurf", "Reserviert", "Verkauft"].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatusFilter(s)}
                                    style={{
                                        padding: "6px 12px",
                                        borderRadius: "5px",
                                        border: statusFilter === s ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: statusFilter === s ? "#381414" : "#222",
                                        color: statusFilter === s ? "#ff7b7b" : "#aaa",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {s === "alle" ? (isIt ? "Tutti" : "Alle Status") : s}
                                </button>
                            ))}
                        </div>

                        <span style={{ fontSize: "12px", color: "#777" }}>
                            {filteredInserate.length} {isIt ? "annunci mostrati" : "Objekte gelistet"}
                        </span>
                    </div>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px 12px", borderRadius: "6px 0 0 6px" }}>Objekt</th>
                                <th style={{ padding: "10px 12px" }}>Ort</th>
                                <th style={{ padding: "10px 12px" }}>Preis</th>
                                <th style={{ padding: "10px 12px" }}>Zimmer &amp; Fläche</th>
                                <th style={{ padding: "10px 12px" }}>Status-Workflow</th>
                                <th style={{ padding: "10px 12px", borderRadius: "0 6px 6px 0" }}>Aktionen</th>
                            </tr>
                            </thead>
                            <tbody>
                            {filteredInserate.map((item) => {
                                const currentStatus = item.status || "Aktiv";
                                return (
                                    <tr key={item.id} style={{ borderBottom: "1px solid #282828" }}>
                                        <td style={{ padding: "12px", fontWeight: "bold", color: "#fff" }}>
                                            <div>{item.title}</div>
                                            <div style={{ fontSize: "11px", color: "#777", fontWeight: "normal" }}>
                                                {item.metallbauNote || "Geländer SIA 358"}
                                            </div>
                                        </td>
                                        <td style={{ padding: "12px", color: "#bbb" }}>{item.ort}</td>
                                        <td style={{ padding: "12px", color: "#e62b2b", fontWeight: "bold" }}>{item.preis}</td>
                                        <td style={{ padding: "12px", color: "#aaa" }}>
                                            {item.zimmer} • {item.flaeche}
                                        </td>
                                        <td style={{ padding: "12px" }}>
                                            <select
                                                value={currentStatus}
                                                onChange={(e) => onUpdateStatus?.(item.id, e.target.value)}
                                                style={{
                                                    backgroundColor:
                                                        currentStatus === "Aktiv"
                                                            ? "#14331e"
                                                            : currentStatus === "Reserviert"
                                                                ? "#382914"
                                                                : currentStatus === "Verkauft"
                                                                    ? "#1e293b"
                                                                    : "#2a2a2a",
                                                    color:
                                                        currentStatus === "Aktiv"
                                                            ? "#4ade80"
                                                            : currentStatus === "Reserviert"
                                                                ? "#f59e0b"
                                                                : currentStatus === "Verkauft"
                                                                    ? "#93c5fd"
                                                                    : "#aaa",
                                                    border: "1px solid #444",
                                                    borderRadius: "6px",
                                                    padding: "5px 8px",
                                                    fontSize: "12px",
                                                    fontWeight: "bold",
                                                    cursor: "pointer",
                                                    outline: "none"
                                                }}
                                            >
                                                <option value="Aktiv">🟢 Aktiv</option>
                                                <option value="Entwurf">⚪ Entwurf</option>
                                                <option value="Reserviert">🟡 Reserviert</option>
                                                <option value="Verkauft">🔵 Verkauft</option>
                                            </select>
                                        </td>
                                        <td style={{ padding: "12px" }}>
                                            <button
                                                type="button"
                                                onClick={() => onDeleteInserat?.(item.id)}
                                                title="Inserat löschen"
                                                style={{
                                                    backgroundColor: "#2e1515",
                                                    border: "1px solid #552222",
                                                    color: "#ff8b8b",
                                                    borderRadius: "6px",
                                                    padding: "6px 8px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: Interaktives Ranking-Dashboard & Direktvergleich */}
            {activeTab === "vergleich" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                    {/* Sortier- und Infoleiste */}
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "12px",
                            backgroundColor: "#1e1e1e",
                            border: "1px solid #2e2e2e",
                            borderRadius: "10px",
                            padding: "12px 16px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <ArrowUpDown size={15} color="#ff7b7b" />
                            <span style={{ fontSize: "12px", color: "#ccc", fontWeight: "bold" }}>
                                {isIt ? "Ordina ranking per:" : "Ranking sortieren nach:"}
                            </span>
                            {[
                                { key: "ranking", labelDe: "Gesamt-Score", labelIt: "Score Totale" },
                                { key: "rating", labelDe: "Sterne-Bewertung", labelIt: "Valutazione" },
                                { key: "votes", labelDe: "User-Stimmen", labelIt: "Voti Utenti" },
                                { key: "pricePerSqm", labelDe: "CHF / m² (günstig)", labelIt: "CHF / m² (basso)" }
                            ].map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setSortBy(opt.key)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "5px",
                                        border: sortBy === opt.key ? "1px solid #e62b2b" : "1px solid #383838",
                                        backgroundColor: sortBy === opt.key ? "#381414" : "#252525",
                                        color: sortBy === opt.key ? "#ff7b7b" : "#bbb",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {isIt ? opt.labelIt : opt.labelDe}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            {selectedCompareIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedCompareIds([])}
                                    style={{
                                        backgroundColor: "#262626",
                                        border: "1px solid #444",
                                        color: "#ddd",
                                        borderRadius: "5px",
                                        padding: "4px 9px",
                                        fontSize: "11px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {isIt ? "Reset selezione" : "Auswahl zurücksetzen"}
                                </button>
                            )}
                            <span style={{ fontSize: "12px", color: "#888" }}>
                                {isIt
                                    ? "Seleziona fino a 4 oggetti per il confronto diretto"
                                    : "Wählen Sie bis zu 4 Objekte für den Direktvergleich"}
                            </span>
                        </div>
                    </div>

                    {/* Interaktive Ranking-Liste */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {evaluatedInserate.map((item) => {
                            const isSelected = comparePool.some((c) => c.id === item.id);
                            const medalColor =
                                item.rank === 1
                                    ? "#fbbf24"
                                    : item.rank === 2
                                        ? "#cbd5e1"
                                        : item.rank === 3
                                            ? "#d97706"
                                            : "#666";

                            const scoreWidth = Math.max(4, Math.min(100, item.rankingScore));

                            return (
                                <div
                                    key={item.id}
                                    style={{
                                        backgroundColor: "#1e1e1e",
                                        border: item.rank === 1 ? "1px solid #b45309" : "1px solid #2e2e2e",
                                        borderRadius: "10px",
                                        padding: "14px 16px",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        flexWrap: "wrap",
                                        gap: "14px"
                                    }}
                                >
                                    {/* Rang & Objektdaten + Score-Balken */}
                                    <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: "260px", flex: 1 }}>
                                        <div
                                            style={{
                                                width: "38px",
                                                height: "38px",
                                                borderRadius: "8px",
                                                backgroundColor: "#262626",
                                                border: `1px solid ${medalColor}`,
                                                color: medalColor,
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontWeight: "bold",
                                                fontSize: "14px",
                                                flexShrink: 0
                                            }}
                                        >
                                            #{item.rank}
                                        </div>

                                        <div style={{ flex: 1, minWidth: "180px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                <span style={{ color: "#fff", fontWeight: "bold", fontSize: "14px" }}>{item.title}</span>
                                                <span
                                                    style={{
                                                        backgroundColor: "#282828",
                                                        color: "#fbbf24",
                                                        border: "1px solid #3f3519",
                                                        borderRadius: "4px",
                                                        padding: "2px 7px",
                                                        fontSize: "11px",
                                                        fontWeight: "bold"
                                                    }}
                                                >
                                                    Score {item.rankingScore}
                                                </span>
                                            </div>

                                            <div style={{ color: "#999", fontSize: "12px", marginTop: "3px" }}>
                                                {item.ort} • {item.preis} • {item.flaeche}
                                                {item.pricePerSqm !== null ? ` • ${item.pricePerSqm.toLocaleString("de-CH")} CHF/m²` : ""}
                                            </div>

                                            {/* Visueller Score-Fortschrittsbalken */}
                                            <div
                                                style={{
                                                    height: "5px",
                                                    width: "100%",
                                                    backgroundColor: "#2b2b2b",
                                                    borderRadius: "999px",
                                                    marginTop: "8px",
                                                    overflow: "hidden"
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        height: "100%",
                                                        width: `${scoreWidth}%`,
                                                        backgroundColor: item.rank === 1 ? "#fbbf24" : "#e62b2b",
                                                        transition: "width 0.25s ease"
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Interaktive Sterne-Bewertung, Upvote & Vergleichs-Toggle */}
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "12px",
                                            flexWrap: "wrap"
                                        }}
                                    >
                                        {/* Sterne-Wähler */}
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "3px",
                                                backgroundColor: "#262626",
                                                padding: "5px 8px",
                                                borderRadius: "6px",
                                                border: "1px solid #353535"
                                            }}
                                        >
                                            {[1, 2, 3, 4, 5].map((starVal) => {
                                                const activeStar = (item.userStars ?? Math.round(item.avgRating)) >= starVal;
                                                return (
                                                    <button
                                                        key={starVal}
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, starVal, item.userStars ? 0 : 1)}
                                                        title={`${starVal} Sterne vergeben`}
                                                        style={{
                                                            background: "none",
                                                            border: "none",
                                                            padding: "1px",
                                                            cursor: "pointer",
                                                            color: activeStar ? "#fbbf24" : "#555"
                                                        }}
                                                    >
                                                        <Star
                                                            size={15}
                                                            fill={activeStar ? "#fbbf24" : "none"}
                                                        />
                                                    </button>
                                                );
                                            })}
                                            <span style={{ fontSize: "12px", color: "#fff", fontWeight: "bold", marginLeft: "5px" }}>
                                                {item.avgRating}
                                            </span>
                                            <span style={{ fontSize: "11px", color: "#888" }}>({item.totalVotes})</span>
                                        </div>

                                        {/* Stimmen-Button (+1 / -1) */}
                                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                                            <button
                                                type="button"
                                                onClick={() => handleUserScore(item.id, null, 1)}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "5px",
                                                    backgroundColor: "#242424",
                                                    border: "1px solid #3c3c3c",
                                                    color: "#e2e8f0",
                                                    borderRadius: "6px",
                                                    padding: "6px 10px",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <ThumbsUp size={13} />
                                                +1
                                            </button>

                                            {userRatings[item.id] && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetRating(item.id)}
                                                    title="Eigene Bewertung zurücksetzen"
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        backgroundColor: "#262626",
                                                        border: "1px solid #3c3c3c",
                                                        color: "#aaa",
                                                        borderRadius: "6px",
                                                        padding: "6px 7px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <RotateCcw size={13} />
                                                </button>
                                            )}
                                        </div>

                                        {/* Direktvergleich-Auswahl */}
                                        <button
                                            type="button"
                                            onClick={() => toggleCompareSelection(item.id)}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "6px",
                                                backgroundColor: isSelected ? "#381414" : "#222",
                                                border: isSelected ? "1px solid #e62b2b" : "1px solid #383838",
                                                color: isSelected ? "#ff7b7b" : "#bbb",
                                                borderRadius: "6px",
                                                padding: "6px 10px",
                                                fontSize: "12px",
                                                fontWeight: "bold",
                                                cursor: "pointer"
                                            }}
                                        >
                                            {isSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                                            {isIt ? "Confronta" : "Vergleichen"}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}

                        {evaluatedInserate.length === 0 && (
                            <div
                                style={{
                                    backgroundColor: "#1e1e1e",
                                    border: "1px dashed #333",
                                    borderRadius: "10px",
                                    padding: "24px",
                                    textAlign: "center",
                                    color: "#888",
                                    fontSize: "13px"
                                }}
                            >
                                {isIt ? "Nessun immobile disponibile per il ranking." : "Keine Inserate für das Ranking vorhanden."}
                            </div>
                        )}
                    </div>

                    {/* Direktvergleich-Karten */}
                    {comparePool.length > 0 && (
                        <div>
                            <h3 style={{ margin: "0 0 12px", fontSize: "1rem", color: "#fff" }}>
                                {isIt ? "Confronto Diretto" : "Direktvergleich"} ({comparePool.length})
                            </h3>
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                                    gap: "12px"
                                }}
                            >
                                {comparePool.map((cItem) => (
                                    <div
                                        key={cItem.id}
                                        style={{
                                            backgroundColor: "#1f1f1f",
                                            border: "1px solid #303030",
                                            borderRadius: "10px",
                                            padding: "14px"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                            <span style={{ fontSize: "12px", fontWeight: "bold", color: "#fbbf24" }}>
                                                Rang #{cItem.rank} • Score {cItem.rankingScore}
                                            </span>
                                            <span style={{ fontSize: "11px", color: "#94a3b8" }}>{cItem.status || "Aktiv"}</span>
                                        </div>

                                        <div style={{ fontSize: "14px", fontWeight: "bold", color: "#fff", marginTop: "6px" }}>
                                            {cItem.title}
                                        </div>
                                        <div style={{ fontSize: "12px", color: "#999", marginTop: "2px" }}>{cItem.ort}</div>

                                        <div style={{ marginTop: "10px", fontSize: "12px", color: "#ddd", display: "grid", gap: "4px" }}>
                                            <div>
                                                <strong>Preis:</strong> <span style={{ color: "#ff7b7b" }}>{cItem.preis}</span>
                                            </div>
                                            <div>
                                                <strong>Fläche / Zimmer:</strong> {cItem.flaeche} • {cItem.zimmer}
                                            </div>
                                            <div>
                                                <strong>CHF / m²:</strong>{" "}
                                                {cItem.pricePerSqm !== null ? `${cItem.pricePerSqm.toLocaleString("de-CH")} CHF` : "–"}
                                            </div>
                                            <div>
                                                <strong>Bewertung:</strong> ★ {cItem.avgRating} ({cItem.totalVotes} Stimmen)
                                            </div>
                                            <div style={{ fontSize: "11px", color: "#888", marginTop: "4px" }}>
                                                {cItem.metallbauNote || "Geländer SIA 358"}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: Neues Inserat erfassen */}
            {activeTab === "neu" && (
                <form onSubmit={handleCreateSubmit} style={{ display: "grid", gap: "14px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Titolo immobile *" : "Objekttitel *"}
                            </label>
                            <input
                                type="text"
                                value={formTitle}
                                onChange={(e) => setFormTitle(e.target.value)}
                                placeholder="z.B. Moderne Attikawohnung mit Seesicht"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Località" : "Ort"}
                            </label>
                            <input
                                type="text"
                                value={formOrt}
                                onChange={(e) => setFormOrt(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Prezzo" : "Preis"}
                            </label>
                            <input
                                type="text"
                                value={formPreis}
                                onChange={(e) => setFormPreis(e.target.value)}
                                placeholder="z.B. 1'250'000 CHF"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Locali" : "Zimmer"}
                            </label>
                            <input
                                type="text"
                                value={formZimmer}
                                onChange={(e) => setFormZimmer(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Superficie" : "Fläche"}
                            </label>
                            <input
                                type="text"
                                value={formFlaeche}
                                onChange={(e) => setFormFlaeche(e.target.value)}
                                placeholder="z.B. 135 m²"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                                {isIt ? "Stato" : "Status"}
                            </label>
                            <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)} style={inputStyle}>
                                <option value="Aktiv">Aktiv</option>
                                <option value="Entwurf">Entwurf</option>
                                <option value="Reserviert">Reserviert</option>
                                <option value="Verkauft">Verkauft</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#bbb", marginBottom: "5px" }}>
                            {isIt ? "Nota carpenteria metallica (Titocci)" : "Metallbau-Notiz (Titocci)"}
                        </label>
                        <input
                            type="text"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            placeholder="Geländer nach SIA 358 & Korrosionsschutz inklusive"
                            style={inputStyle}
                        />
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                        <button
                            type="submit"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                backgroundColor: "#b91c1c",
                                color: "#fff",
                                border: "none",
                                borderRadius: "8px",
                                padding: "10px 18px",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            <Save size={15} />
                            {isIt ? "Salva annuncio" : "Inserat speichern"}
                        </button>
                    </div>
                </form>
            )}

            {/* TAB 4: Interessenten & Leads */}
            {activeTab === "leads" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                    <form
                        onSubmit={handleAddLeadSubmit}
                        style={{
                            backgroundColor: "#1e1e1e",
                            border: "1px solid #2e2e2e",
                            borderRadius: "10px",
                            padding: "16px",
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                            gap: "12px"
                        }}
                    >
                        <input
                            type="text"
                            value={leadName}
                            onChange={(e) => setLeadName(e.target.value)}
                            placeholder={isIt ? "Nome *" : "Name *"}
                            style={inputStyle}
                        />
                        <div>
                            <input
                                ref={emailInputRef}
                                type="email"
                                value={leadEmail}
                                onChange={handleEmailChange}
                                placeholder="E-Mail *"
                                style={inputStyle}
                            />
                            {emailError && <div style={{ color: "#f87171", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>}
                        </div>
                        <input
                            type="text"
                            value={leadPhone}
                            onChange={(e) => setLeadPhone(e.target.value)}
                            placeholder={isIt ? "Telefono" : "Telefon"}
                            style={inputStyle}
                        />
                        <input
                            type="text"
                            value={leadObjekt}
                            onChange={(e) => setLeadObjekt(e.target.value)}
                            placeholder={isIt ? "Oggetto di interesse" : "Wunschobjekt"}
                            style={inputStyle}
                        />
                        <input
                            type="text"
                            value={leadNote}
                            onChange={(e) => setLeadNote(e.target.value)}
                            placeholder={isIt ? "Nota" : "Notiz"}
                            style={inputStyle}
                        />
                        <button
                            type="submit"
                            style={{
                                backgroundColor: "#b91c1c",
                                color: "#fff",
                                border: "none",
                                borderRadius: "6px",
                                padding: "9px 14px",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            {isIt ? "Aggiungi Lead" : "Lead erfassen"}
                        </button>
                    </form>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {leads.map((lead) => (
                            <div
                                key={lead.id}
                                style={{
                                    backgroundColor: "#1e1e1e",
                                    border: "1px solid #2c2c2c",
                                    borderRadius: "8px",
                                    padding: "12px 16px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "10px"
                                }}
                            >
                                <div>
                                    <div style={{ fontWeight: "bold", color: "#fff", fontSize: "13px" }}>
                                        {lead.name} • <span style={{ color: "#94a3b8", fontWeight: "normal" }}>{lead.email}</span>
                                    </div>
                                    <div style={{ fontSize: "12px", color: "#aaa", marginTop: "2px" }}>
                                        {lead.objektTitle} — {lead.note}
                                    </div>
                                </div>

                                <select
                                    value={lead.status || "Neu"}
                                    onChange={(e) => onUpdateLeadStatus?.(lead.id, e.target.value)}
                                    style={{
                                        backgroundColor: "#262626",
                                        color: "#fff",
                                        border: "1px solid #444",
                                        borderRadius: "6px",
                                        padding: "5px 9px",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    <option value="Neu">Neu</option>
                                    <option value="In Prüfung">In Prüfung</option>
                                    <option value="Besichtigung">Besichtigung</option>
                                    <option value="Abgeschlossen">Abgeschlossen</option>
                                </select>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Footer */}
            <div
                style={{
                    marginTop: "22px",
                    paddingTop: "14px",
                    borderTop: "1px solid #262626",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    fontSize: "11px",
                    color: "#777"
                }}
            >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <ShieldCheck size={14} color="#4ade80" />
                    {isIt ? "Dati gestiti in locale e sincronizzati tramite callback" : "Zustand über Props & lokale Interaktion synchronisiert"}
                </span>
                <span>Score = 65% Sterne + 20% Stimmen + 15% CHF/m²</span>
            </div>
        </div>
    );
}