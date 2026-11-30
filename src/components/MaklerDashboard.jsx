import React, { useMemo, useRef, useState } from "react";
import validator from "validator";

import { useScrollIntoView } from "@reactuses/core";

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
    ThumbsUp
} from "lucide-react";

const parseNumber = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(/'/g, "").replace(/,/g, ".").replace(/[^0-9.]/g, "");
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
            const existing = prev[id] || { stars: 4, votes: 1 };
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

            const totalVotes = baseVotes + (local ? local.votes : 0);
            const avgRating = local
                ? Number(((baseRating * baseVotes + local.stars * local.votes) / Math.max(1, totalVotes)).toFixed(2))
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

        onCreateInserat(newItem);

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
            objektTitle: leadObjekt || (inserate[0]?.title || "Allgemeine Anfrage"),
            status: "Neu",
            date: new Date().toLocaleDateString("de-CH"),
            note: leadNote.trim() || "Direkte Anfrage über Portal"
        };

        onAddLead(newLead);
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
                            ? `Score ${topRankedItem.rankingScore} • ★ ${topRankedItem.avgRating}`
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
                                                onChange={(e) => onUpdateStatus(item.id, e.target.value)}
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
                                                onClick={() => onDeleteInserat(item.id)}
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

            {/* TAB 2: Vergleich, Auswertung & Ranking */}
            {activeTab === "vergleich" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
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

                        <span style={{ fontSize: "12px", color: "#888" }}>
                            {isIt
                                ? "Seleziona fino a 4 oggetti per il confronto diretto"
                                : "Wählen Sie bis zu 4 Objekte für den Direktvergleich"}
                        </span>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {evaluatedInserate.map((item) => {
                            const isSelected = comparePool.some((c) => c.id === item.id);
                            const medalColor =
                                item.rank === 1 ? "#fbbf24" : item.rank === 2 ? "#cbd5e1" : item.rank === 3 ? "#d97706" : "#666";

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
                                    <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: "240px", flex: 1 }}>
                                        <div
                                            style={{
                                                width: "36px",
                                                height: "36px",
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

                                        <div>
                                            <div style={{ color: "#fff", fontWeight: "bold", fontSize: "14px" }}>{item.title}</div>
                                            <div style={{ color: "#999", fontSize: "12px", marginTop: "2px" }}>
                                                {item.ort} • {item.preis} • {item.flaeche}
                                                {item.pricePerSqm ? ` (${item.pricePerSqm.toLocaleString("de-CH")} CHF/m²)` : ""}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "3px" }} title="Nutzerbewertung abgeben">
                                            {[1, 2, 3, 4, 5].map((star) => {
                                                const active = star <= Math.round(item.userStars ?? item.avgRating);
                                                return (
                                                    <button
                                                        key={star}
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, star, 1)}
                                                        style={{
                                                            background: "transparent",
                                                            border: "none",
                                                            padding: "2px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        <Star
                                                            size={16}
                                                            color={active ? "#fbbf24" : "#555"}
                                                            fill={active ? "#fbbf24" : "none"}
                                                        />
                                                    </button>
                                                );
                                            })}
                                            <span style={{ fontSize: "12px", color: "#fbbf24", fontWeight: "bold", marginLeft: "4px" }}>
                                                {item.avgRating} ({item.totalVotes})
                                            </span>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleUserScore(item.id, null, 1)}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "5px",
                                                backgroundColor: "#262626",
                                                border: "1px solid #3c3c3c",
                                                color: "#e2e8f0",
                                                borderRadius: "6px",
                                                padding: "5px 9px",
                                                fontSize: "12px",
                                                cursor: "pointer"
                                            }}
                                        >
                                            <ThumbsUp size={13} />
                                            +1
                                        </button>

                                        <div
                                            style={{
                                                backgroundColor: "#281818",
                                                border: "1px solid #5c2424",
                                                color: "#ff8b8b",
                                                borderRadius: "6px",
                                                padding: "5px 10px",
                                                fontSize: "12px",
                                                fontWeight: "bold"
                                            }}
                                        >
                                            Score: {item.rankingScore}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => toggleCompareSelection(item.id)}
                                            style={{
                                                padding: "5px 10px",
                                                borderRadius: "6px",
                                                border: isSelected ? "1px solid #38bdf8" : "1px solid #383838",
                                                backgroundColor: isSelected ? "#0f293a" : "#242424",
                                                color: isSelected ? "#7dd3fc" : "#aaa",
                                                fontSize: "12px",
                                                cursor: "pointer"
                                            }}
                                        >
                                            {isSelected ? "✓ Im Vergleich" : "+ Vergleichen"}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {comparePool.length > 0 && (
                        <div
                            style={{
                                backgroundColor: "#1e1e1e",
                                border: "1px solid #333",
                                borderRadius: "10px",
                                padding: "18px",
                                overflowX: "auto"
                            }}
                        >
                            <h3 style={{ margin: "0 0 14px", color: "#fff", fontSize: "1.05rem" }}>
                                {isIt ? "Tabella comparativa e valutazione" : "Direkte Auswertung & Kennzahlen-Vergleich"}
                            </h3>

                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                                <thead>
                                <tr style={{ backgroundColor: "#262626", color: "#bbb", textAlign: "left" }}>
                                    <th style={{ padding: "10px 12px" }}>Kriterium</th>
                                    {comparePool.map((obj) => (
                                        <th key={obj.id} style={{ padding: "10px 12px", color: "#fff" }}>
                                            #{obj.rank} {obj.title}
                                        </th>
                                    ))}
                                </tr>
                                </thead>
                                <tbody>
                                <tr style={{ borderBottom: "1px solid #2b2b2b" }}>
                                    <td style={{ padding: "10px 12px", color: "#999" }}>Richtpreis</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#e62b2b", fontWeight: "bold" }}>
                                            {obj.preis}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #2b2b2b" }}>
                                    <td style={{ padding: "10px 12px", color: "#999" }}>Preis / m²</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#e2e8f0" }}>
                                            {obj.pricePerSqm ? `${obj.pricePerSqm.toLocaleString("de-CH")} CHF/m²` : "–"}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #2b2b2b" }}>
                                    <td style={{ padding: "10px 12px", color: "#999" }}>Wohnfläche &amp; Zimmer</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#ccc" }}>
                                            {obj.flaeche} • {obj.zimmer}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #2b2b2b" }}>
                                    <td style={{ padding: "10px 12px", color: "#999" }}>User-Bewertung &amp; Stimmen</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#fbbf24", fontWeight: "bold" }}>
                                            ★ {obj.avgRating} ({obj.totalVotes} Stimmen)
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td style={{ padding: "10px 12px", color: "#999" }}>Metallbau / BKP</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#aaa", fontSize: "12px" }}>
                                            {obj.metallbauNote || "–"}
                                        </td>
                                    ))}
                                </tr>
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: Neues Inserat erfassen */}
            {activeTab === "neu" && (
                <form
                    onSubmit={handleCreateSubmit}
                    style={{
                        backgroundColor: "#1e1e1e",
                        border: "1px solid #333",
                        borderRadius: "10px",
                        padding: "20px"
                    }}
                >
                    <h3 style={{ margin: "0 0 16px", color: "#fff", fontSize: "1.15rem" }}>
                        {isIt ? "Crea nuovo annuncio immobiliare" : "Neues Objekt inserieren"}
                    </h3>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                            gap: "14px",
                            marginBottom: "18px"
                        }}
                    >
                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Titel / Bezeichnung *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="z.B. Attico panoramico con terrazza"
                                value={formTitle}
                                onChange={(e) => setFormTitle(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Ort / Region *
                            </label>
                            <input
                                type="text"
                                required
                                value={formOrt}
                                onChange={(e) => setFormOrt(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Richtpreis (CHF) *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="z.B. 980'000"
                                value={formPreis}
                                onChange={(e) => setFormPreis(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Zimmeranzahl
                            </label>
                            <input
                                type="text"
                                placeholder="z.B. 4.5 Zimmer"
                                value={formZimmer}
                                onChange={(e) => setFormZimmer(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Wohnfläche (m²)
                            </label>
                            <input
                                type="text"
                                placeholder="z.B. 135"
                                value={formFlaeche}
                                onChange={(e) => setFormFlaeche(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                                Personen / Tag / Status
                            </label>
                            <div style={{ display: "flex", gap: "8px" }}>
                                <input
                                    type="text"
                                    placeholder="Personen"
                                    value={formPersonen}
                                    onChange={(e) => setFormPersonen(e.target.value)}
                                    style={{ ...inputStyle, width: "35%" }}
                                />
                                <input
                                    type="text"
                                    placeholder="Tag"
                                    value={formTag}
                                    onChange={(e) => setFormTag(e.target.value)}
                                    style={{ ...inputStyle, width: "25%" }}
                                />
                                <select
                                    value={formStatus}
                                    onChange={(e) => setFormStatus(e.target.value)}
                                    style={{ ...inputStyle, width: "40%" }}
                                >
                                    <option value="Aktiv">Aktiv</option>
                                    <option value="Entwurf">Entwurf</option>
                                    <option value="Reserviert">Reserviert</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div style={{ marginBottom: "18px" }}>
                        <label style={{ display: "block", fontSize: "12px", color: "#ff7b7b", fontWeight: "bold", marginBottom: "6px" }}>
                            <ShieldCheck size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
                            Titocci Metallbau &amp; BKP-Besonderheit
                        </label>
                        <input
                            type="text"
                            placeholder="z.B. BKP 272.1: Balkongeländer saniert, Treppengeländer pulverbeschichtet"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            style={inputStyle}
                        />
                    </div>

                    <button
                        type="submit"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            backgroundColor: "#e62b2b",
                            color: "#fff",
                            border: "none",
                            borderRadius: "6px",
                            padding: "10px 18px",
                            fontWeight: "bold",
                            fontSize: "13px",
                            cursor: "pointer"
                        }}
                    >
                        <Save size={15} />
                        {isIt ? "Salva annuncio" : "Inserat speichern"}
                    </button>
                </form>
            )}

            {/* TAB 4: Interessenten & Leads */}
            {activeTab === "leads" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                    <form
                        onSubmit={handleAddLeadSubmit}
                        style={{
                            backgroundColor: "#1e1e1e",
                            border: "1px solid #333",
                            borderRadius: "10px",
                            padding: "18px"
                        }}
                    >
                        <h3 style={{ margin: "0 0 14px", color: "#fff", fontSize: "1.05rem" }}>
                            {isIt ? "Nuovo lead / richiesta" : "Neuen Interessenten erfassen"}
                        </h3>

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                                gap: "12px",
                                marginBottom: "12px"
                            }}
                        >
                            <input
                                type="text"
                                placeholder="Name *"
                                value={leadName}
                                onChange={(e) => setLeadName(e.target.value)}
                                style={inputStyle}
                            />
                            <div>
                                <input
                                    ref={emailInputRef}
                                    type="email"
                                    placeholder="E-Mail *"
                                    value={leadEmail}
                                    onChange={handleEmailChange}
                                    onFocus={useScrollIntoView}
                                    style={{
                                        ...inputStyle,
                                        borderColor: emailError ? "#ef4444" : "#3d3d3d"
                                    }}
                                />
                                {emailError && (
                                    <div style={{ color: "#f87171", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>
                                )}
                            </div>
                            <input
                                type="text"
                                placeholder="Telefon"
                                value={leadPhone}
                                onChange={(e) => setLeadPhone(e.target.value)}
                                style={inputStyle}
                            />
                            <select
                                value={leadObjekt}
                                onChange={(e) => setLeadObjekt(e.target.value)}
                                style={inputStyle}
                            >
                                <option value="">Objekt wählen (optional)</option>
                                {inserate.map((item) => (
                                    <option key={item.id} value={item.title}>
                                        {item.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                            <input
                                type="text"
                                placeholder="Notiz / Anfrage..."
                                value={leadNote}
                                onChange={(e) => setLeadNote(e.target.value)}
                                style={{ ...inputStyle, flex: 1, minWidth: "220px" }}
                            />
                            <button
                                type="submit"
                                style={{
                                    backgroundColor: "#e62b2b",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: "6px",
                                    padding: "9px 16px",
                                    fontWeight: "bold",
                                    fontSize: "13px",
                                    cursor: "pointer"
                                }}
                            >
                                {isIt ? "Aggiungi lead" : "Lead hinzufügen"}
                            </button>
                        </div>
                    </form>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px 12px" }}>Interessent</th>
                                <th style={{ padding: "10px 12px" }}>Kontakt</th>
                                <th style={{ padding: "10px 12px" }}>Objekt</th>
                                <th style={{ padding: "10px 12px" }}>Notiz</th>
                                <th style={{ padding: "10px 12px" }}>Status</th>
                            </tr>
                            </thead>
                            <tbody>
                            {leads.map((lead) => (
                                <tr key={lead.id} style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "12px", color: "#fff", fontWeight: "bold" }}>
                                        <div>{lead.name}</div>
                                        <div style={{ fontSize: "11px", color: "#777", fontWeight: "normal" }}>{lead.date}</div>
                                    </td>
                                    <td style={{ padding: "12px", color: "#ccc" }}>
                                        <div>{lead.email}</div>
                                        <div style={{ fontSize: "11px", color: "#888" }}>{lead.phone}</div>
                                    </td>
                                    <td style={{ padding: "12px", color: "#bbb" }}>{lead.objektTitle}</td>
                                    <td style={{ padding: "12px", color: "#aaa" }}>{lead.note}</td>
                                    <td style={{ padding: "12px" }}>
                                        <select
                                            value={lead.status || "Neu"}
                                            onChange={(e) => onUpdateLeadStatus && onUpdateLeadStatus(lead.id, e.target.value)}
                                            style={{
                                                backgroundColor: "#242424",
                                                color: "#fff",
                                                border: "1px solid #444",
                                                borderRadius: "6px",
                                                padding: "5px 8px",
                                                fontSize: "12px"
                                            }}
                                        >
                                            <option value="Neu">Neu</option>
                                            <option value="In Prüfung">In Prüfung</option>
                                            <option value="Besichtigung">Besichtigung</option>
                                            <option value="Abgeschlossen">Abgeschlossen</option>
                                        </select>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}