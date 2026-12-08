import React, { useState, useMemo, useRef, useEffect } from "react";
import {
    Search,
    SlidersHorizontal,
    X,
    MapPin,
    RotateCcw,
    ShieldCheck,
    ArrowUpDown,
    Maximize2,
    Users,
    Heart,
    Sparkles
} from "lucide-react";

const TICINO_LOCATIONS = [
    "Locarno TI",
    "Ascona TI",
    "Avegno TI",
    "Minusio TI",
    "Maggia TI",
    "Losone TI",
    "Lugano TI",
    "Bellinzona TI",
    "Tenero TI",
    "Brissago TI",
    "Gordola TI",
    "Mendrisio TI"
];

export const DEFAULT_FILTERS = {
    ortQuery: "",
    minZimmer: "",
    minPreis: "",
    maxPreis: "",
    minPersonen: "",
    minFlaeche: "",
    metallFeature: "alle",
    transaktion: "alle",
    sortierung: "neu"
};

export function filterAndSortImmobilien(items = [], filters = DEFAULT_FILTERS) {
    const f = { ...DEFAULT_FILTERS, ...(filters || {}) };
    const query = (f.ortQuery || "").trim().toLowerCase();
    const minZimmer = f.minZimmer !== "" ? Number(f.minZimmer) : null;
    const minPreis = f.minPreis !== "" ? Number(f.minPreis) : null;
    const maxPreis = f.maxPreis !== "" ? Number(f.maxPreis) : null;
    const minPersonen = f.minPersonen !== "" ? Number(f.minPersonen) : null;
    const minFlaeche = f.minFlaeche !== "" ? Number(f.minFlaeche) : null;

    const filtered = items.filter((item) => {
        if (query) {
            const text = `${item.ort || ""} ${item.titel || ""} ${item.strasse || ""} ${item.beschreibung || ""}`.toLowerCase();
            if (!text.includes(query)) return false;
        }

        if (minZimmer !== null && !Number.isNaN(minZimmer)) {
            if (Number(item.zimmer) < minZimmer) return false;
        }

        if (minPreis !== null && !Number.isNaN(minPreis)) {
            if (Number(item.preis) < minPreis) return false;
        }

        if (maxPreis !== null && !Number.isNaN(maxPreis)) {
            if (Number(item.preis) > maxPreis) return false;
        }

        if (minPersonen !== null && !Number.isNaN(minPersonen)) {
            if (Number(item.personen || 0) < minPersonen) return false;
        }

        if (minFlaeche !== null && !Number.isNaN(minFlaeche)) {
            if (Number(item.flaeche || 0) < minFlaeche) return false;
        }

        if (f.metallFeature && f.metallFeature !== "alle") {
            const features = Array.isArray(item.metallFeatures)
                ? item.metallFeatures
                : [item.metallFeature].filter(Boolean);
            if (!features.includes(f.metallFeature)) return false;
        }

        if (f.transaktion && f.transaktion !== "alle") {
            if (item.transaktion !== f.transaktion) return false;
        }

        return true;
    });

    const sorted = [...filtered];

    switch (f.sortierung) {
        case "preis_asc":
            sorted.sort((a, b) => Number(a.preis || 0) - Number(b.preis || 0));
            break;
        case "preis_desc":
            sorted.sort((a, b) => Number(b.preis || 0) - Number(a.preis || 0));
            break;
        case "flaeche_desc":
            sorted.sort((a, b) => Number(b.flaeche || 0) - Number(a.flaeche || 0));
            break;
        case "neu":
        default:
            sorted.sort(
                (a, b) =>
                    new Date(b.createdAt || 0) - new Date(a.createdAt || 0) ||
                    Number(b.id || 0) - Number(a.id || 0)
            );
            break;
    }

    return sorted;
}

export function ImmobilienFilterBar({
                                        lang = "de",
                                        filters = DEFAULT_FILTERS,
                                        onChangeFilters,
                                        setFilters,
                                        onReset = () => {},
                                        totalCount = 0,
                                        onlyFavorites = false,
                                        setOnlyFavorites,
                                        favoritesCount = 0,
                                        onSimulateIncoming,
                                        draftCount = 0
                                    }) {
    const safeFilters = { ...DEFAULT_FILTERS, ...(filters || {}) };
    const applyFilters = onChangeFilters || setFilters || (() => {});
    const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const autocompleteRef = useRef(null);
    const inputRef = useRef(null);

    const isIt = lang === "it";

    const t = {
        searchPlaceholder: isIt
            ? "Cerca per località, via o parola chiave..."
            : "Nach Ort, Objekt oder Stichwort suchen...",
        transactionAll: isIt ? "Tutti" : "Alle",
        transactionBuy: isIt ? "Acquisto" : "Kauf",
        transactionRent: isIt ? "Affitto" : "Miete",
        advancedFilters: isIt ? "Filtri avanzati" : "Erweiterte Filter",
        resetAll: isIt ? "Ripristina filtri" : "Filter zurücksetzen",
        resultsFound: isIt ? "immobili trovati" : "Objekte gefunden",
        rooms: isIt ? "Locali" : "Zimmer",
        allRooms: isIt ? "Tutti i locali" : "Alle Zimmer",
        priceMin: isIt ? "Prezzo da (CHF)" : "Preis ab (CHF)",
        priceMax: isIt ? "Prezzo fino a (CHF)" : "Preis bis (CHF)",
        areaMin: isIt ? "Superficie min. (m²)" : "Wohnfläche min. (m²)",
        personsMin: isIt ? "Persone min." : "Personen min.",
        sortNewest: isIt ? "Più recenti" : "Neueste zuerst",
        sortPriceAsc: isIt ? "Prezzo: dal più basso" : "Preis: aufsteigend",
        sortPriceDesc: isIt ? "Prezzo: dal più caro" : "Preis: absteigend",
        sortAreaDesc: isIt ? "Superficie: più grande" : "Wohnfläche: grösste",
        metalFeature: isIt ? "Specialità Metalcostruzioni" : "Metallbau & Handwerk (USP)",
        allMetal: isIt ? "Tutte le dotazioni" : "Alle Ausstattungen",
        balconyFeature: isIt ? "Balcone / Terrazza panoramica" : "Balkon / Dachterrasse",
        railingFeature: isIt ? "Parapetti moderni (SIA 358)" : "Moderne Geländer (SIA 358)",
        gateFeature: isIt ? "Cancello / Griglie di sicurezza" : "Einfahrtstor / Schutzgitter",
        carportFeature: isIt ? "Carport / Pergola / Tettoia" : "Carport / Pergola / Vordach"
    };

    const updateFilters = (patch) => {
        applyFilters({ ...safeFilters, ...patch });
    };

    const searchTrimmed = (safeFilters.ortQuery || "").trim().toLowerCase();
    const suggestions = TICINO_LOCATIONS.filter((ort) =>
        ort.toLowerCase().includes(searchTrimmed)
    );

    useEffect(() => {
        function handleClickOutside(e) {
            if (autocompleteRef.current && !autocompleteRef.current.contains(e.target)) {
                setIsAutocompleteOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSelectLocation = (ort) => {
        updateFilters({ ortQuery: ort });
        setIsAutocompleteOpen(false);
        setHighlightedIndex(-1);
    };

    const handleKeyDown = (e) => {
        if (!isAutocompleteOpen || suggestions.length === 0) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
        } else if (e.key === "Enter" && highlightedIndex >= 0) {
            e.preventDefault();
            handleSelectLocation(suggestions[highlightedIndex]);
        } else if (e.key === "Escape") {
            setIsAutocompleteOpen(false);
        }
    };

    const activeFilterCount = [
        Boolean(safeFilters.ortQuery),
        Boolean(safeFilters.minZimmer),
        Boolean(safeFilters.minPreis),
        Boolean(safeFilters.maxPreis),
        Boolean(safeFilters.minPersonen),
        Boolean(safeFilters.minFlaeche),
        Boolean(safeFilters.metallFeature && safeFilters.metallFeature !== "alle"),
        Boolean(safeFilters.transaktion && safeFilters.transaktion !== "alle")
    ].filter(Boolean).length;

    const transactionOptions = [
        { value: "alle", label: t.transactionAll },
        { value: "kauf", label: t.transactionBuy },
        { value: "miete", label: t.transactionRent }
    ];

    return (
        <div
            style={{
                backgroundColor: "#191919",
                border: "1px solid #2d2d2d",
                borderRadius: "12px",
                padding: "20px",
                marginBottom: "24px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.3)"
            }}
        >
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                {/* Transaktions-Umschalter */}
                <div style={{ display: "flex", gap: "4px", backgroundColor: "#222", padding: "4px", borderRadius: "8px", border: "1px solid #3a3a3a" }}>
                    {transactionOptions.map((opt) => {
                        const active = safeFilters.transaktion === opt.value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => updateFilters({ transaktion: opt.value })}
                                style={{
                                    padding: "7px 12px",
                                    fontSize: "12px",
                                    fontWeight: active ? "bold" : "normal",
                                    borderRadius: "6px",
                                    border: "none",
                                    backgroundColor: active ? "#e62b2b" : "transparent",
                                    color: active ? "#fff" : "#ccc",
                                    cursor: "pointer"
                                }}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>

                {/* Ort / Stichwort Suche mit Autocomplete */}
                <div ref={autocompleteRef} style={{ position: "relative", flex: "1 1 280px", minWidth: "240px" }}>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            backgroundColor: "#222222",
                            border: isAutocompleteOpen ? "1px solid #e62b2b" : "1px solid #3a3a3a",
                            borderRadius: "8px",
                            padding: "0 12px"
                        }}
                    >
                        <Search size={18} color="#999" style={{ flexShrink: 0, marginRight: "8px" }} />
                        <input
                            ref={inputRef}
                            type="text"
                            value={safeFilters.ortQuery}
                            onChange={(e) => {
                                updateFilters({ ortQuery: e.target.value });
                                setIsAutocompleteOpen(true);
                                setHighlightedIndex(-1);
                            }}
                            onFocus={() => setIsAutocompleteOpen(true)}
                            onKeyDown={handleKeyDown}
                            placeholder={t.searchPlaceholder}
                            style={{
                                width: "100%",
                                padding: "12px 0",
                                backgroundColor: "transparent",
                                border: "none",
                                outline: "none",
                                color: "#fff",
                                fontSize: "14px"
                            }}
                        />
                        {safeFilters.ortQuery && (
                            <button
                                type="button"
                                onClick={() => updateFilters({ ortQuery: "" })}
                                style={{ background: "none", border: "none", color: "#888", cursor: "pointer", padding: "4px" }}
                                title="Löschen"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    {isAutocompleteOpen && suggestions.length > 0 && (
                        <div
                            style={{
                                position: "absolute",
                                top: "calc(100% + 6px)",
                                left: 0,
                                right: 0,
                                zIndex: 50,
                                backgroundColor: "#202020",
                                border: "1px solid #3d3d3d",
                                borderRadius: "8px",
                                maxHeight: "240px",
                                overflowY: "auto",
                                boxShadow: "0 10px 30px rgba(0,0,0,0.6)"
                            }}
                        >
                            {suggestions.map((ort, idx) => (
                                <div
                                    key={ort}
                                    onClick={() => handleSelectLocation(ort)}
                                    onMouseEnter={() => setHighlightedIndex(idx)}
                                    style={{
                                        padding: "10px 14px",
                                        cursor: "pointer",
                                        backgroundColor: idx === highlightedIndex ? "#2e2e2e" : "transparent",
                                        color: idx === highlightedIndex ? "#e62b2b" : "#f0f0f0",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "10px",
                                        fontSize: "13px"
                                    }}
                                >
                                    <MapPin size={14} color="#e62b2b" />
                                    <span>{ort}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Zimmer-Auswahl */}
                <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "12px", color: "#aaa", marginRight: "4px" }}>{t.rooms}:</span>
                    {["", "2.5", "3.5", "4.5", "5.5"].map((z) => {
                        const active = safeFilters.minZimmer === z;
                        return (
                            <button
                                key={z || "all"}
                                type="button"
                                onClick={() => updateFilters({ minZimmer: z })}
                                style={{
                                    padding: "8px 12px",
                                    fontSize: "12px",
                                    fontWeight: active ? "bold" : "normal",
                                    borderRadius: "6px",
                                    border: active ? "1px solid #e62b2b" : "1px solid #383838",
                                    backgroundColor: active ? "#3a1313" : "#242424",
                                    color: active ? "#ff7b7b" : "#ddd",
                                    cursor: "pointer"
                                }}
                            >
                                {z ? `${z}+` : t.allRooms}
                            </button>
                        );
                    })}
                </div>

                {/* Sortierung & Erweiterte Filter */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" }}>
                    <ArrowUpDown size={15} color="#888" />
                    <select
                        value={safeFilters.sortierung}
                        onChange={(e) => updateFilters({ sortierung: e.target.value })}
                        style={{
                            backgroundColor: "#222",
                            color: "#eee",
                            border: "1px solid #3a3a3a",
                            borderRadius: "6px",
                            padding: "8px 12px",
                            fontSize: "13px",
                            cursor: "pointer",
                            outline: "none"
                        }}
                    >
                        <option value="neu">{t.sortNewest}</option>
                        <option value="preis_asc">{t.sortPriceAsc}</option>
                        <option value="preis_desc">{t.sortPriceDesc}</option>
                        <option value="flaeche_desc">{t.sortAreaDesc}</option>
                    </select>

                    <button
                        type="button"
                        onClick={() => setShowAdvanced((prev) => !prev)}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 14px",
                            borderRadius: "6px",
                            border: showAdvanced ? "1px solid #e62b2b" : "1px solid #3a3a3a",
                            backgroundColor: showAdvanced ? "#2b1414" : "#222",
                            color: showAdvanced ? "#ff7b7b" : "#ccc",
                            fontSize: "13px",
                            cursor: "pointer"
                        }}
                    >
                        <SlidersHorizontal size={14} />
                        <span>{t.advancedFilters}</span>
                        {activeFilterCount > 0 && (
                            <span
                                style={{
                                    backgroundColor: "#e62b2b",
                                    color: "#fff",
                                    borderRadius: "999px",
                                    padding: "1px 6px",
                                    fontSize: "11px",
                                    fontWeight: "bold"
                                }}
                            >
                                {activeFilterCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {showAdvanced && (
                <div
                    style={{
                        marginTop: "16px",
                        paddingTop: "16px",
                        borderTop: "1px solid #2d2d2d",
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: "14px"
                    }}
                >
                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>{t.priceMin}</label>
                        <input
                            type="number"
                            step="50000"
                            placeholder="z.B. 500000"
                            value={safeFilters.minPreis}
                            onChange={(e) => updateFilters({ minPreis: e.target.value })}
                            style={{ width: "100%", backgroundColor: "#222", border: "1px solid #3a3a3a", borderRadius: "6px", padding: "8px 10px", color: "#fff", fontSize: "13px", boxSizing: "border-box" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>{t.priceMax}</label>
                        <input
                            type="number"
                            step="50000"
                            placeholder="z.B. 1500000"
                            value={safeFilters.maxPreis}
                            onChange={(e) => updateFilters({ maxPreis: e.target.value })}
                            style={{ width: "100%", backgroundColor: "#222", border: "1px solid #3a3a3a", borderRadius: "6px", padding: "8px 10px", color: "#fff", fontSize: "13px", boxSizing: "border-box" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                            <Maximize2 size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
                            {t.areaMin}
                        </label>
                        <input
                            type="number"
                            step="10"
                            min="0"
                            placeholder="z.B. 120"
                            value={safeFilters.minFlaeche}
                            onChange={(e) => updateFilters({ minFlaeche: e.target.value })}
                            style={{ width: "100%", backgroundColor: "#222", border: "1px solid #3a3a3a", borderRadius: "6px", padding: "8px 10px", color: "#fff", fontSize: "13px", boxSizing: "border-box" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#aaa", marginBottom: "6px" }}>
                            <Users size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
                            {t.personsMin}
                        </label>
                        <input
                            type="number"
                            step="1"
                            min="1"
                            placeholder="z.B. 4"
                            value={safeFilters.minPersonen}
                            onChange={(e) => updateFilters({ minPersonen: e.target.value })}
                            style={{ width: "100%", backgroundColor: "#222", border: "1px solid #3a3a3a", borderRadius: "6px", padding: "8px 10px", color: "#fff", fontSize: "13px", boxSizing: "border-box" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", fontSize: "12px", color: "#e62b2b", fontWeight: "bold", marginBottom: "6px" }}>
                            <ShieldCheck size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
                            {t.metalFeature}
                        </label>
                        <select
                            value={safeFilters.metallFeature}
                            onChange={(e) => updateFilters({ metallFeature: e.target.value })}
                            style={{ width: "100%", backgroundColor: "#222", border: "1px solid #3a3a3a", borderRadius: "6px", padding: "8px 10px", color: "#fff", fontSize: "13px", boxSizing: "border-box" }}
                        >
                            <option value="alle">{t.allMetal}</option>
                            <option value="balkon">{t.balconyFeature}</option>
                            <option value="gelaender">{t.railingFeature}</option>
                            <option value="tor">{t.gateFeature}</option>
                            <option value="carport">{t.carportFeature}</option>
                        </select>
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-end" }}>
                        <button
                            type="button"
                            onClick={onReset}
                            style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px 12px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "#262626", color: "#bbb", fontSize: "13px", cursor: "pointer" }}
                        >
                            <RotateCcw size={14} />
                            <span>{t.resetAll}</span>
                        </button>
                    </div>
                </div>
            )}

            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                    marginTop: "14px",
                    paddingTop: "12px",
                    borderTop: "1px solid #262626",
                    fontSize: "12px",
                    color: "#888"
                }}
            >
                <span style={{ fontWeight: "bold", color: "#e62b2b" }}>
                    {totalCount} {t.resultsFound}
                </span>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    {typeof setOnlyFavorites === "function" && (
                        <button
                            type="button"
                            onClick={() => setOnlyFavorites((prev) => !prev)}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "5px 10px",
                                borderRadius: "6px",
                                border: onlyFavorites ? "1px solid #e62b2b" : "1px solid #3a3a3a",
                                backgroundColor: onlyFavorites ? "#381414" : "#222",
                                color: onlyFavorites ? "#ff7b7b" : "#ccc",
                                fontSize: "12px",
                                cursor: "pointer"
                            }}
                        >
                            <Heart size={13} fill={onlyFavorites ? "currentColor" : "none"} />
                            <span>
                                {isIt ? "Solo preferiti" : "Nur Favoriten"} ({favoritesCount})
                            </span>
                        </button>
                    )}

                    {typeof onSimulateIncoming === "function" && (
                        <button
                            type="button"
                            onClick={onSimulateIncoming}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "5px 10px",
                                borderRadius: "6px",
                                border: "1px solid #3a3a3a",
                                backgroundColor: "#222",
                                color: "#fbbf24",
                                fontSize: "12px",
                                cursor: "pointer"
                            }}
                        >
                            <Sparkles size={13} />
                            <span>{isIt ? "Simula nuovo annuncio" : "Demo-Inserat laden"}</span>
                        </button>
                    )}

                    {draftCount > 0 && (
                        <span style={{ color: "#94a3b8" }}>
                            {draftCount} {isIt ? "bozze nel Cockpit" : "Entwürfe im Makler-Cockpit"}
                        </span>
                    )}

                    {activeFilterCount > 0 && (
                        <button
                            type="button"
                            onClick={onReset}
                            style={{ background: "none", border: "none", color: "#e62b2b", textDecoration: "underline", cursor: "pointer", fontSize: "12px", padding: 0 }}
                        >
                            {t.resetAll}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export function ImmobilienListe({ immobilien = [], lang = "de" }) {
    const [filters, setFilters] = useState(DEFAULT_FILTERS);

    const visibleImmobilien = useMemo(
        () => filterAndSortImmobilien(immobilien, filters),
        [immobilien, filters]
    );

    return (
        <>
            <ImmobilienFilterBar
                lang={lang}
                filters={filters}
                onChangeFilters={setFilters}
                onReset={() => setFilters(DEFAULT_FILTERS)}
                totalCount={visibleImmobilien.length}
            />

            {visibleImmobilien.map((objekt) => (
                <div key={objekt.id}>{objekt.titel}</div>
            ))}
        </>
    );
}

export default ImmobilienFilterBar;