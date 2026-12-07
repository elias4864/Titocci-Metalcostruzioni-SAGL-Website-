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
                                            onRateInserat,
                                            leads = [],
                                            onUpdateLeadStatus,
                                            onAddLead,
                                            lang = "de"
                                        }) {
    const isIt = lang === "it";
    const [activeTab, setActiveTab] = useState("inserate");
    const [statusFilter, setStatusFilter] = useState("alle");
    const [searchQuery, setSearchQuery] = useState("");
    const [leadStatusFilter, setLeadStatusFilter] = useState("alle");
    const [sortBy, setSortBy] = useState("ranking");

    const [feedback, setFeedback] = useState(null);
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
    const compareTableRef = useRef(null);

    const scrollToCompareTable = () => {
        setActiveTab("vergleich");
        setTimeout(() => {
            compareTableRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }, 50);
    };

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
            if (prev.length >= 4) return [...prev.slice(1), id];
            return [...prev, id];
        });
    };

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

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setActiveTab("inserate")} style={tabBtnStyle("inserate")}>
                        <Building2 size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "I Miei Annunci" : "Inserate-Manager"} ({inserate.length})
                    </button>

                    <button type="button" onClick={scrollToCompareTable} style={tabBtnStyle("vergleich")}>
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

            {activeTab === "vergleich" && (
                <div ref={compareTableRef}>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "12px",
                            marginBottom: "16px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <ArrowUpDown size={15} color="#fbbf24" />
                            <span style={{ fontSize: "12px", color: "#aaa", fontWeight: "bold" }}>Sortieren nach:</span>
                            {[
                                { key: "ranking", label: "Ranking-Score" },
                                { key: "rating", label: "★ Bewertung" },
                                { key: "votes", label: "Stimmen" },
                                { key: "pricePerSqm", label: "CHF / m² (günstig)" }
                            ].map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setSortBy(opt.key)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "6px",
                                        border: sortBy === opt.key ? "1px solid #fbbf24" : "1px solid #333",
                                        backgroundColor: sortBy === opt.key ? "#332910" : "#222",
                                        color: sortBy === opt.key ? "#fbbf24" : "#bbb",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        {selectedCompareIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSelectedCompareIds([])}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #444",
                                    backgroundColor: "#222",
                                    color: "#ddd",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <RotateCcw size={13} /> Auswahl zurücksetzen ({selectedCompareIds.length})
                            </button>
                        )}
                    </div>

                    <div style={{ overflowX: "auto", marginBottom: "24px" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px" }}>Vergleich</th>
                                <th style={{ padding: "10px" }}>Rang</th>
                                <th style={{ padding: "10px" }}>Objekt</th>
                                <th style={{ padding: "10px" }}>Preis / m²</th>
                                <th style={{ padding: "10px" }}>Score</th>
                                <th style={{ padding: "10px" }}>User-Bewertung</th>
                            </tr>
                            </thead>
                            <tbody>
                            {evaluatedInserate.map((item) => {
                                const checked = selectedCompareIds.includes(item.id);
                                return (
                                    <tr key={item.id} style={{ borderBottom: "1px solid #282828" }}>
                                        <td style={{ padding: "10px" }}>
                                            <button
                                                type="button"
                                                onClick={() => toggleCompareSelection(item.id)}
                                                style={{ background: "none", border: "none", color: "#fbbf24", cursor: "pointer" }}
                                            >
                                                {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                                            </button>
                                        </td>
                                        <td style={{ padding: "10px", fontWeight: "bold", color: "#fbbf24" }}>#{item.rank}</td>
                                        <td style={{ padding: "10px", fontWeight: "bold", color: "#fff" }}>
                                            {item.title} <span style={{ color: "#888", fontWeight: "normal" }}>({item.ort})</span>
                                        </td>
                                        <td style={{ padding: "10px", color: "#ccc" }}>
                                            {item.preis}
                                            {item.pricePerSqm ? ` (${item.pricePerSqm.toLocaleString("de-CH")} CHF/m²)` : ""}
                                        </td>
                                        <td style={{ padding: "10px", color: "#4ade80", fontWeight: "bold" }}>{item.rankingScore}</td>
                                        <td style={{ padding: "10px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                                {[1, 2, 3, 4, 5].map((starVal) => (
                                                    <button
                                                        key={starVal}
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, starVal, 0)}
                                                        style={{
                                                            background: "none",
                                                            border: "none",
                                                            color: (item.userStars ?? Math.round(item.avgRating)) >= starVal ? "#fbbf24" : "#555",
                                                            cursor: "pointer",
                                                            padding: 0
                                                        }}
                                                    >
                                                        <Star size={14} fill="currentColor" />
                                                    </button>
                                                ))}
                                                <span style={{ fontSize: "12px", color: "#bbb" }}>
                                                        {item.avgRating} ({item.totalVotes})
                                                    </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUserScore(item.id, null, 1)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "3px",
                                                        padding: "3px 7px",
                                                        borderRadius: "5px",
                                                        border: "1px solid #333",
                                                        backgroundColor: "#222",
                                                        color: "#ddd",
                                                        fontSize: "11px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <ThumbsUp size={11} /> +1
                                                </button>
                                                {userRatings[item.id] && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleResetRating(item.id)}
                                                        style={{
                                                            background: "none",
                                                            border: "none",
                                                            color: "#888",
                                                            fontSize: "11px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        Reset
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>

                    {comparePool.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                            {comparePool.map((c) => (
                                <div
                                    key={c.id}
                                    style={{
                                        backgroundColor: "#202020",
                                        border: "1px solid #333",
                                        borderRadius: "8px",
                                        padding: "12px",
                                        fontSize: "12px"
                                    }}
                                >
                                    <div style={{ fontWeight: "bold", color: "#fff", fontSize: "14px" }}>{c.title}</div>
                                    <div style={{ color: "#999", marginTop: "2px" }}>{c.ort} • Rang #{c.rank}</div>
                                    <div style={{ color: "#e62b2b", fontWeight: "bold", marginTop: "6px" }}>{c.preis}</div>
                                    <div style={{ color: "#bbb", marginTop: "4px" }}>
                                        {c.zimmer} • {c.flaeche} • Score {c.rankingScore}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "neu" && (
                <form onSubmit={handleCreateSubmit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                    <div>
                        <label style={labelStyle}>Objekttitel *</label>
                        <input
                            type="text"
                            value={formTitle}
                            onChange={(e) => setFormTitle(e.target.value)}
                            placeholder="z. B. Attico vista lago"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Ort</label>
                        <input
                            type="text"
                            value={formOrt}
                            onChange={(e) => setFormOrt(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Kaufpreis (CHF)</label>
                        <input
                            type="text"
                            value={formPreis}
                            onChange={(e) => setFormPreis(e.target.value)}
                            placeholder="z. B. 950'000 CHF"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Zimmer</label>
                        <input
                            type="text"
                            value={formZimmer}
                            onChange={(e) => setFormZimmer(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Wohnfläche</label>
                        <input
                            type="text"
                            value={formFlaeche}
                            onChange={(e) => setFormFlaeche(e.target.value)}
                            placeholder="z. B. 125 m²"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Personen</label>
                        <input
                            type="text"
                            value={formPersonen}
                            onChange={(e) => setFormPersonen(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Badge / Tag</label>
                        <input
                            type="text"
                            value={formTag}
                            onChange={(e) => setFormTag(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Status</label>
                        <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)} style={inputStyle}>
                            <option value="Aktiv">Aktiv</option>
                            <option value="Entwurf">Entwurf</option>
                            <option value="Reserviert">Reserviert</option>
                            <option value="Verkauft">Verkauft</option>
                        </select>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                        <label style={labelStyle}>Titocci Metallbau-Notiz (SIA / BKP)</label>
                        <input
                            type="text"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            placeholder="z. B. Geländer nach SIA 358 kalkuliert"
                            style={inputStyle}
                        />
                    </div>
                    <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                        <button
                            type="submit"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "10px 18px",
                                borderRadius: "8px",
                                border: "none",
                                backgroundColor: "#e62b2b",
                                color: "#fff",
                                fontWeight: "bold",
                                cursor: "pointer"
                            }}
                        >
                            <Save size={15} /> Inserat speichern
                        </button>
                    </div>
                </form>
            )}

            {activeTab === "leads" && (
                <div>
                    <form
                        onSubmit={handleAddLeadSubmit}
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                            gap: "12px",
                            marginBottom: "20px",
                            backgroundColor: "#202020",
                            padding: "14px",
                            borderRadius: "8px",
                            border: "1px solid #303030"
                        }}
                    >
                        <div>
                            <label style={labelStyle}>Name / Firma *</label>
                            <input
                                type="text"
                                value={leadName}
                                onChange={(e) => setLeadName(e.target.value)}
                                placeholder="Name des Interessenten"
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
                                placeholder="name@beispiel.ch"
                                style={inputStyle}
                            />
                            {emailError && <div style={{ color: "#ff7b7b", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>}
                        </div>
                        <div>
                            <label style={labelStyle}>Telefon</label>
                            <input
                                type="text"
                                value={leadPhone}
                                onChange={(e) => setLeadPhone(e.target.value)}
                                placeholder="+41 91 000 00 00"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Objekt</label>
                            <select
                                value={leadObjekt}
                                onChange={(e) => setLeadObjekt(e.target.value)}
                                style={inputStyle}
                            >
                                <option value="">Allgemeine Anfrage</option>
                                {inserate.map((ins) => (
                                    <option key={ins.id} value={ins.title}>
                                        {ins.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div style={{ gridColumn: "1 / -1" }}>
                            <label style={labelStyle}>Notiz</label>
                            <input
                                type="text"
                                value={leadNote}
                                onChange={(e) => setLeadNote(e.target.value)}
                                placeholder="Besichtigungstermin, Metallbau-Offerte..."
                                style={inputStyle}
                            />
                        </div>
                        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                            <button
                                type="submit"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "8px 16px",
                                    borderRadius: "6px",
                                    border: "none",
                                    backgroundColor: "#e62b2b",
                                    color: "#fff",
                                    fontWeight: "bold",
                                    cursor: "pointer",
                                    fontSize: "13px"
                                }}
                            >
                                <ShieldCheck size={14} /> Lead erfassen
                            </button>
                        </div>
                    </form>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                        {["alle", "Neu", "In Prüfung", "Besichtigung", "Abgeschlossen"].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setLeadStatusFilter(st)}
                                style={{
                                    padding: "5px 10px",
                                    borderRadius: "5px",
                                    border: leadStatusFilter === st ? "1px solid #e62b2b" : "1px solid #333",
                                    backgroundColor: leadStatusFilter === st ? "#381414" : "#222",
                                    color: leadStatusFilter === st ? "#ff7b7b" : "#aaa",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                {st === "alle" ? "Alle Leads" : st}
                            </button>
                        ))}
                    </div>

                    <div style={{ display: "grid", gap: "10px" }}>
                        {filteredLeads.map((lead) => (
                            <div
                                key={lead.id}
                                style={{
                                    backgroundColor: "#202020",
                                    border: "1px solid #303030",
                                    borderRadius: "8px",
                                    padding: "12px 14px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "10px",
                                    fontSize: "13px"
                                }}
                            >
                                <div>
                                    <strong style={{ color: "#fff" }}>{lead.name}</strong> •{" "}
                                    <span style={{ color: "#bbb" }}>{lead.email}</span> •{" "}
                                    <span style={{ color: "#999" }}>{lead.phone}</span>
                                    <div style={{ fontSize: "12px", color: "#fbbf24", marginTop: "3px" }}>
                                        Objekt: {lead.objektTitle} ({lead.date})
                                    </div>
                                    {lead.note && <div style={{ fontSize: "12px", color: "#ccc", marginTop: "2px" }}>{lead.note}</div>}
                                </div>

                                <select
                                    value={lead.status || "Neu"}
                                    onChange={(e) => onUpdateLeadStatus?.(lead.id, e.target.value)}
                                    style={{
                                        backgroundColor: "#141414",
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
                                    <option value="Besichtigung">Besichtigung</option>
                                    <option value="Abgeschlossen">Abgeschlossen</option>
                                </select>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}