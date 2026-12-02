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
    RotateCcw,
    Search,
    Download,
    CheckCircle2,
    AlertCircle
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
    const [searchQuery, setSearchQuery] = useState("");
    const [leadStatusFilter, setLeadStatusFilter] = useState("alle");
    const [sortBy, setSortBy] = useState("ranking"); // "ranking" | "rating" | "pricePerSqm" | "votes"

    // Feedback-Toast statt blockierendem alert()
    const [feedback, setFeedback] = useState(null); // { type: "success" | "error", text: string }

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

    const showFeedback = (type, text) => {
        setFeedback({ type, text });
        setTimeout(() => {
            setFeedback((curr) => (curr?.text === text ? null : curr));
        }, 4000);
    };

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
            const autoVote = stars !== null && existing.votes === 0 ? 1 : 0;
            const nextVotes = Math.max(0, existing.votes + deltaVote + autoVote);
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
            showFeedback("error", isIt ? "Inserisci un titolo valido" : "Bitte geben Sie einen Objekttitel ein");
            return;
        }

        const newItem = {
            id: Date.now(),
            title: formTitle.trim(),
            ort: formOrt.trim() || "Locarno TI",
            preis: formPreis.includes("CHF") ? formPreis : `${formPreis || "Auf Anfrage"} CHF`,
            zimmer: formZimmer,
            flaeche: formFlaeche.includes("m²") ? formFlaeche : `${formFlaeche || "100"} m²`,
            personen: `${formPersonen || "4"} Personen`,
            tag: formTag,
            status: formStatus,
            rating: 4.0,
            votes: 1,
            metallbauNote: formMetallbauNote.trim() || "Geländer nach SIA 358 & Korrosionsschutz inklusive",
            image: null
        };

        onCreateInserat?.(newItem);

        setFormTitle("");
        setFormPreis("");
        setFormFlaeche("");
        setFormMetallbauNote("");
        setActiveTab("inserate");
        showFeedback("success", isIt ? "Annuncio creato con successo" : "Neues Inserat erfolgreich erfasst");
    };

    const handleAddLeadSubmit = (e) => {
        e.preventDefault();
        const isNameValid = Boolean(leadName.trim());
        const isEmailValid = checkEmailValid(leadEmail);

        if (!isNameValid || !isEmailValid) {
            if (!isNameValid) {
                showFeedback("error", isIt ? "Inserisci un nome valido" : "Bitte geben Sie einen Namen ein");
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
        showFeedback("success", isIt ? "Lead aggiunto con successo" : "Interessent erfolgreich erfasst");
    };

    const handleExportCsv = () => {
        const headers = ["Titel", "Ort", "Preis", "Zimmer", "Flaeche", "Status", "Metallbau-Notiz"];
        const rows = filteredInserate.map((item) => [
            item.title,
            item.ort,
            item.preis,
            item.zimmer,
            item.flaeche,
            item.status || "Aktiv",
            item.metallbauNote || "Geländer SIA 358"
        ]);
        const csvContent =
            "\uFEFF" +
            [headers, ...rows]
                .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";"))
                .join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `titocci-inserate-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const filteredInserate = inserate.filter((item) => {
        const itemStatus = item.status || "Aktiv";
        const matchesStatus = statusFilter === "alle" || itemStatus === statusFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesQuery =
            !q ||
            String(item.title || "").toLowerCase().includes(q) ||
            String(item.ort || "").toLowerCase().includes(q) ||
            String(item.metallbauNote || "").toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
    });

    const filteredLeads = leads.filter((lead) => {
        if (leadStatusFilter === "alle") return true;
        return (lead.status || "Neu") === leadStatusFilter;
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

    const labelStyle = {
        display: "block",
        fontSize: "12px",
        color: "#aaa",
        marginBottom: "6px",
        fontWeight: "bold"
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
            {/* Feedback Banner */}
            {feedback && (
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "10px 14px",
                        marginBottom: "16px",
                        borderRadius: "8px",
                        fontSize: "13px",
                        fontWeight: "bold",
                        backgroundColor: feedback.type === "error" ? "#381414" : "#14331e",
                        border: feedback.type === "error" ? "1px solid #e62b2b" : "1px solid #22c55e",
                        color: feedback.type === "error" ? "#ff8b8b" : "#4ade80"
                    }}
                >
                    {feedback.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                    <span>{feedback.text}</span>
                </div>
            )}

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

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <div style={{ position: "relative" }}>
                                <Search
                                    size={14}
                                    color="#777"
                                    style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
                                />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={isIt ? "Cerca oggetto o luogo..." : "Objekt, Ort oder SIA-Notiz suchen..."}
                                    style={{ ...inputStyle, paddingLeft: "30px", width: "220px", paddingTop: "6px", paddingBottom: "6px" }}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={handleExportCsv}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#ccc",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Download size={13} /> CSV
                            </button>

                            <span style={{ fontSize: "12px", color: "#777" }}>
                                {filteredInserate.length} {isIt ? "annunci mostrati" : "Objekte gelistet"}
                            </span>
                        </div>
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
                                        flexDirection: "column",
                                        gap: "10px"
                                    }}
                                >
                                    <div
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            flexWrap: "wrap",
                                            gap: "12px"
                                        }}
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                            <span
                                                style={{
                                                    fontWeight: "bold",
                                                    fontSize: "15px",
                                                    color: medalColor,
                                                    minWidth: "30px"
                                                }}
                                            >
                                                #{item.rank}
                                            </span>
                                            <div>
                                                <div style={{ fontWeight: "bold", color: "#fff", fontSize: "14px" }}>
                                                    {item.title}
                                                </div>
                                                <div style={{ fontSize: "12px", color: "#999" }}>
                                                    {item.ort} • {item.preis}
                                                    {item.pricePerSqm ? ` (${item.pricePerSqm.toLocaleString("de-CH")} CHF/m²)` : ""} •{" "}
                                                    {item.zimmer}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Sterne, Stimmen & Vergleichs-Toggle */}
                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                                                {[1, 2, 3, 4, 5].map((starNum) => {
                                                    const activeStar = (item.userStars ?? Math.round(item.avgRating)) >= starNum;
                                                    return (
                                                        <button
                                                            key={starNum}
                                                            type="button"
                                                            onClick={() => handleUserScore(item.id, starNum, 0)}
                                                            title={`${starNum} Sterne bewerten`}
                                                            style={{
                                                                background: "none",
                                                                border: "none",
                                                                padding: "2px",
                                                                cursor: "pointer",
                                                                color: activeStar ? "#fbbf24" : "#555"
                                                            }}
                                                        >
                                                            <Star size={14} fill={activeStar ? "#fbbf24" : "none"} />
                                                        </button>
                                                    );
                                                })}
                                                <span style={{ fontSize: "12px", color: "#ddd", marginLeft: "4px" }}>
                                                    {item.avgRating} ({item.totalVotes})
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleUserScore(item.id, null, 1)}
                                                style={{
                                                    backgroundColor: "#262626",
                                                    border: "1px solid #3d3d3d",
                                                    color: "#fff",
                                                    borderRadius: "6px",
                                                    padding: "5px 9px",
                                                    fontSize: "12px",
                                                    cursor: "pointer",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "4px"
                                                }}
                                            >
                                                <ThumbsUp size={13} /> +1
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => toggleCompareSelection(item.id)}
                                                style={{
                                                    backgroundColor: isSelected ? "#381414" : "#262626",
                                                    border: isSelected ? "1px solid #e62b2b" : "1px solid #3d3d3d",
                                                    color: isSelected ? "#ff7b7b" : "#ccc",
                                                    borderRadius: "6px",
                                                    padding: "5px 9px",
                                                    fontSize: "12px",
                                                    cursor: "pointer",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "5px"
                                                }}
                                            >
                                                {isSelected ? <CheckSquare size={13} /> : <Square size={13} />}
                                                {isIt ? "Confronta" : "Vergleichen"}
                                            </button>

                                            {userRatings[item.id] && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetRating(item.id)}
                                                    title={isIt ? "Ripristina voto" : "Eigene Bewertung zurücksetzen"}
                                                    style={{
                                                        backgroundColor: "transparent",
                                                        border: "1px solid #383838",
                                                        color: "#aaa",
                                                        borderRadius: "6px",
                                                        padding: "5px 7px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <RotateCcw size={13} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Score Fortschrittsbalken */}
                                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                        <div
                                            style={{
                                                flex: 1,
                                                height: "6px",
                                                backgroundColor: "#2a2a2a",
                                                borderRadius: "999px",
                                                overflow: "hidden"
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: `${scoreWidth}%`,
                                                    height: "100%",
                                                    background:
                                                        item.rank === 1
                                                            ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
                                                            : "linear-gradient(90deg, #b91c1c, #e62b2b)",
                                                    borderRadius: "999px"
                                                }}
                                            />
                                        </div>
                                        <span style={{ fontSize: "11px", color: "#aaa", minWidth: "74px", textAlign: "right" }}>
                                            Score {item.rankingScore}/100
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Direktvergleich-Tabelle */}
                    {comparePool.length > 0 && (
                        <div
                            style={{
                                backgroundColor: "#1b1b1b",
                                border: "1px solid #2e2e2e",
                                borderRadius: "10px",
                                padding: "16px",
                                overflowX: "auto"
                            }}
                        >
                            <h3 style={{ margin: "0 0 12px", fontSize: "14px", color: "#fff" }}>
                                {isIt
                                    ? `Confronto diretto (${comparePool.length} oggetti)`
                                    : `Direktvergleich (${comparePool.length} Objekte)`}
                            </h3>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                                <thead>
                                <tr style={{ backgroundColor: "#242424", color: "#aaa", textAlign: "left" }}>
                                    <th style={{ padding: "10px 12px" }}>{isIt ? "Criterio" : "Kriterium"}</th>
                                    {comparePool.map((obj) => (
                                        <th key={obj.id} style={{ padding: "10px 12px", color: "#fff" }}>
                                            #{obj.rank} {obj.title}
                                        </th>
                                    ))}
                                </tr>
                                </thead>
                                <tbody>
                                <tr style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>{isIt ? "Luogo" : "Ort"}</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#ccc" }}>
                                            {obj.ort}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>{isIt ? "Prezzo" : "Preis"}</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#e62b2b", fontWeight: "bold" }}>
                                            {obj.preis}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>CHF / m²</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#ddd" }}>
                                            {obj.pricePerSqm ? `${obj.pricePerSqm.toLocaleString("de-CH")} CHF/m²` : "–"}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>
                                        {isIt ? "Locali / Superficie" : "Zimmer / Fläche"}
                                    </td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#bbb" }}>
                                            {obj.zimmer} • {obj.flaeche}
                                        </td>
                                    ))}
                                </tr>
                                <tr style={{ borderBottom: "1px solid #282828" }}>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>Ranking-Score</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#fbbf24", fontWeight: "bold" }}>
                                            {obj.rankingScore} / 100 (★ {obj.avgRating})
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td style={{ padding: "10px 12px", color: "#888" }}>Metallbau / SIA</td>
                                    {comparePool.map((obj) => (
                                        <td key={obj.id} style={{ padding: "10px 12px", color: "#bbb" }}>
                                            {obj.metallbauNote || "Geländer nach SIA 358"}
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
                <form onSubmit={handleCreateSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "14px"
                        }}
                    >
                        <div>
                            <label style={labelStyle}>{isIt ? "Titolo dell'immobile *" : "Objekttitel *"}</label>
                            <input
                                type="text"
                                value={formTitle}
                                onChange={(e) => setFormTitle(e.target.value)}
                                placeholder="z. B. Attikawohnung mit Seesicht"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={labelStyle}>{isIt ? "Località" : "Ort / Region"}</label>
                            <input
                                type="text"
                                value={formOrt}
                                onChange={(e) => setFormOrt(e.target.value)}
                                placeholder="Locarno TI"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={labelStyle}>{isIt ? "Prezzo (CHF)" : "Kaufpreis (CHF)"}</label>
                            <input
                                type="text"
                                value={formPreis}
                                onChange={(e) => setFormPreis(e.target.value)}
                                placeholder="z. B. 1'250'000"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={labelStyle}>{isIt ? "Locali" : "Zimmer"}</label>
                            <select value={formZimmer} onChange={(e) => setFormZimmer(e.target.value)} style={inputStyle}>
                                <option value="2.5 Zimmer">2.5 Zimmer</option>
                                <option value="3.5 Zimmer">3.5 Zimmer</option>
                                <option value="4.5 Zimmer">4.5 Zimmer</option>
                                <option value="5.5 Zimmer">5.5 Zimmer</option>
                                <option value="6.5+ Zimmer">6.5+ Zimmer</option>
                            </select>
                        </div>

                        <div>
                            <label style={labelStyle}>{isIt ? "Superficie (m²)" : "Wohnfläche (m²)"}</label>
                            <input
                                type="text"
                                value={formFlaeche}
                                onChange={(e) => setFormFlaeche(e.target.value)}
                                placeholder="z. B. 135"
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={labelStyle}>{isIt ? "Capacità persone" : "Personen"}</label>
                            <input
                                type="number"
                                min="1"
                                max="20"
                                value={formPersonen}
                                onChange={(e) => setFormPersonen(e.target.value)}
                                style={inputStyle}
                            />
                        </div>

                        <div>
                            <label style={labelStyle}>Badge / Tag</label>
                            <select value={formTag} onChange={(e) => setFormTag(e.target.value)} style={inputStyle}>
                                <option value="Neu">Neu</option>
                                <option value="Exklusiv">Exklusiv</option>
                                <option value="Seesicht">Seesicht</option>
                                <option value="Neubau">Neubau</option>
                            </select>
                        </div>

                        <div>
                            <label style={labelStyle}>Status</label>
                            <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)} style={inputStyle}>
                                <option value="Aktiv">Aktiv</option>
                                <option value="Entwurf">Entwurf</option>
                                <option value="Reserviert">Reserviert</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label style={labelStyle}>
                            <ShieldCheck size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "5px" }} />
                            {isIt ? "Note tecniche Titocci Metalcostruzioni (SIA 358)" : "Titocci-Metallbau & SIA 358 Spezifikation"}
                        </label>
                        <input
                            type="text"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            placeholder="Geländer nach SIA 358, feuerverzinkt & pulverbeschichtet"
                            style={inputStyle}
                        />
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                            type="submit"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                backgroundColor: "#e62b2b",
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
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                    {/* Lead erfassen */}
                    <form
                        onSubmit={handleAddLeadSubmit}
                        style={{
                            backgroundColor: "#1d1d1d",
                            border: "1px solid #2e2e2e",
                            borderRadius: "10px",
                            padding: "16px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px"
                        }}
                    >
                        <h3 style={{ margin: 0, fontSize: "14px", color: "#fff" }}>
                            {isIt ? "Nuova richiesta cliente" : "Neuen Interessenten erfassen"}
                        </h3>

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                                gap: "12px"
                            }}
                        >
                            <div>
                                <label style={labelStyle}>{isIt ? "Nome e Cognome *" : "Name *"}</label>
                                <input
                                    type="text"
                                    value={leadName}
                                    onChange={(e) => setLeadName(e.target.value)}
                                    placeholder="Marco Rossi"
                                    style={inputStyle}
                                />
                            </div>

                            <div>
                                <label style={labelStyle}>E-Mail *</label>
                                <input
                                    ref={emailInputRef}
                                    type="email"
                                    value={leadEmail}
                                    onChange={handleEmailChange}
                                    placeholder="marco.rossi@example.ch"
                                    style={{
                                        ...inputStyle,
                                        borderColor: emailError ? "#e62b2b" : "#3d3d3d"
                                    }}
                                />
                                {emailError && (
                                    <div style={{ color: "#ff7b7b", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>
                                )}
                            </div>

                            <div>
                                <label style={labelStyle}>{isIt ? "Telefono" : "Telefon"}</label>
                                <input
                                    type="tel"
                                    value={leadPhone}
                                    onChange={(e) => setLeadPhone(e.target.value)}
                                    placeholder="+41 79 123 45 67"
                                    style={inputStyle}
                                />
                            </div>

                            <div>
                                <label style={labelStyle}>{isIt ? "Oggetto di interesse" : "Wunschobjekt"}</label>
                                <select value={leadObjekt} onChange={(e) => setLeadObjekt(e.target.value)} style={inputStyle}>
                                    <option value="">{isIt ? "Richiesta generale" : "Allgemeine Anfrage"}</option>
                                    {inserate.map((obj) => (
                                        <option key={obj.id} value={obj.title}>
                                            {obj.title} ({obj.ort})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            <input
                                type="text"
                                value={leadNote}
                                onChange={(e) => setLeadNote(e.target.value)}
                                placeholder={isIt ? "Nota / Disponibilità visita..." : "Notiz / Besichtigungswunsch..."}
                                style={{ ...inputStyle, flex: 1, minWidth: "220px" }}
                            />
                            <button
                                type="submit"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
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
                                <PlusCircle size={14} />
                                {isIt ? "Aggiungi Lead" : "Lead speichern"}
                            </button>
                        </div>
                    </form>

                    {/* Lead-Filter & Liste */}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {["alle", "Neu", "In Prüfung", "Termin vereinbart", "Abgeschlossen"].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setLeadStatusFilter(st)}
                                style={{
                                    padding: "5px 11px",
                                    borderRadius: "5px",
                                    border: leadStatusFilter === st ? "1px solid #e62b2b" : "1px solid #333",
                                    backgroundColor: leadStatusFilter === st ? "#381414" : "#222",
                                    color: leadStatusFilter === st ? "#ff7b7b" : "#aaa",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                {st === "alle" ? (isIt ? "Tutti i lead" : "Alle Leads") : st}
                            </button>
                        ))}
                    </div>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px 12px" }}>{isIt ? "Cliente" : "Interessent"}</th>
                                <th style={{ padding: "10px 12px" }}>{isIt ? "Contatto" : "Kontakt"}</th>
                                <th style={{ padding: "10px 12px" }}>{isIt ? "Oggetto" : "Objekt"}</th>
                                <th style={{ padding: "10px 12px" }}>{isIt ? "Data" : "Datum"}</th>
                                <th style={{ padding: "10px 12px" }}>Status</th>
                            </tr>
                            </thead>
                            <tbody>
                            {filteredLeads.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ padding: "16px", color: "#777", textAlign: "center" }}>
                                        {isIt ? "Nessun lead trovato." : "Keine Interessenten in dieser Ansicht."}
                                    </td>
                                </tr>
                            ) : (
                                filteredLeads.map((lead) => (
                                    <tr key={lead.id} style={{ borderBottom: "1px solid #282828" }}>
                                        <td style={{ padding: "12px", color: "#fff", fontWeight: "bold" }}>
                                            <div>{lead.name}</div>
                                            <div style={{ fontSize: "11px", color: "#888", fontWeight: "normal" }}>{lead.note}</div>
                                        </td>
                                        <td style={{ padding: "12px", color: "#bbb" }}>
                                            <div>{lead.email}</div>
                                            <div style={{ fontSize: "11px", color: "#888" }}>{lead.phone}</div>
                                        </td>
                                        <td style={{ padding: "12px", color: "#ddd" }}>{lead.objektTitle}</td>
                                        <td style={{ padding: "12px", color: "#888" }}>{lead.date}</td>
                                        <td style={{ padding: "12px" }}>
                                            <select
                                                value={lead.status || "Neu"}
                                                onChange={(e) => onUpdateLeadStatus?.(lead.id, e.target.value)}
                                                style={{
                                                    backgroundColor: "#262626",
                                                    color: "#fff",
                                                    border: "1px solid #444",
                                                    borderRadius: "6px",
                                                    padding: "5px 8px",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <option value="Neu">Neu</option>
                                                <option value="In Prüfung">In Prüfung</option>
                                                <option value="Termin vereinbart">Termin vereinbart</option>
                                                <option value="Abgeschlossen">Abgeschlossen</option>
                                            </select>
                                        </td>
                                    </tr>
                                ))
                            )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}