import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Bell,
    Building2,
    Heart,
    Users,
    Sparkles,
    Star
} from "lucide-react";

import Locarno from "../assets/Locarno.jfif";
import Steinhaus from "../assets/Steinhaus.jfif";
import Dachterasse from "../assets/Dachterasse.jpg";
import Innenhof from "../assets/Innenhof.jpg";
import { useStarRating } from "../useStarRating.js";

import ImmobilienFilterBar from "../components/ImmobilienFilterBar.jsx";
import KundenObjektVergleich from "../components/KundenObjektVergleich.jsx";
import MaklerDashboard from "../components/MaklerDashboard.jsx";

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const STORAGE_KEY_INSERATE = "titocci_immobilien_inserate";
const STORAGE_KEY_FAVORITES = "titocci_immobilien_favoriten";
const STORAGE_KEY_REVIEWS = "titocci_immobilien_reviews";
const STORAGE_KEY_NOTIFICATIONS = "titocci_immobilien_notifications";
const STORAGE_KEY_LEADS = "titocci_immobilien_leads";

const INITIAL_INSERATE = [
    {
        id: 1,
        title: "Attico con terrazza panoramica",
        ort: "Locarno TI",
        preis: "1'180'000 CHF",
        zimmer: "4.5 Zimmer",
        flaeche: "135 m²",
        personen: "4 Personen",
        image: Dachterasse,
        tag: "Neu"
    },
    {
        id: 2,
        title: "Rustico ristrutturato con giardino",
        ort: "Avegno TI",
        preis: "890'000 CHF",
        zimmer: "5.5 Zimmer",
        flaeche: "170 m²",
        personen: "5 Personen",
        image: Steinhaus,
        tag: "Exklusiv"
    },
    {
        id: 3,
        title: "Appartamento moderno con corte interna",
        ort: "Ascona TI",
        preis: "745'000 CHF",
        zimmer: "3.5 Zimmer",
        flaeche: "102 m²",
        personen: "3 Personen",
        image: Innenhof,
        tag: "Ruhig"
    }
];

const INITIAL_REVIEWS = {
    1: [
        {
            id: 1001,
            author: "Marco Conti",
            rating: 5,
            comment: "Fantastische Aussicht auf den See und sehr gepflegte Terrasse.",
            createdAt: "2026-10-12"
        }
    ]
};

const INITIAL_NOTIFICATIONS = [
    {
        id: 9001,
        title: "Willkommen bei den Immobilien-Updates",
        text: "Neue Inserate, Bewertungen und Favoriten-Änderungen werden hier gesammelt.",
        meta: "Locarno TI • Systeminfo",
        createdAt: "Heute",
        unread: true
    }
];

const DEMO_NEUE_INSERATE = [
    {
        title: "Residenza sul lago con balcone",
        ort: "Minusio TI",
        preis: "1'040'000 CHF",
        zimmer: "4.0 Zimmer",
        flaeche: "118 m²",
        personen: "4 Personen",
        image: Locarno,
        tag: "Neu eingestellt"
    },
    {
        title: "Casa unifamiliare moderna",
        ort: "Gordola TI",
        preis: "965'000 CHF",
        zimmer: "5.0 Zimmer",
        flaeche: "155 m²",
        personen: "5 Personen",
        image: Steinhaus,
        tag: "Neu eingestellt"
    },
    {
        title: "Loft luminoso con terrazza",
        ort: "Tenero TI",
        preis: "680'000 CHF",
        zimmer: "3.5 Zimmer",
        flaeche: "96 m²",
        personen: "2 Personen",
        image: Dachterasse,
        tag: "Neu eingestellt"
    }
];

const formatFlaeche = (value) => {
    const trimmed = (value || "").trim();
    if (!trimmed) return "120 m²";
    return /m²/i.test(trimmed) ? trimmed : `${trimmed} m²`;
};

const formatPersonen = (value) => {
    const trimmed = (value || "").trim();
    if (!trimmed) return "4 Personen";
    if (/person/i.test(trimmed)) return trimmed;
    const count = Number(trimmed);
    if (!Number.isNaN(count) && count === 1) return "1 Person";
    return `${trimmed} Personen`;
};

const buildMapEmbedUrls = (ort) => {
    const cleanOrt = (ort || "Locarno TI").trim();
    const encodedLocation = encodeURIComponent(cleanOrt);

    if (GOOGLE_MAPS_API_KEY) {
        const encodedKey = encodeURIComponent(GOOGLE_MAPS_API_KEY);
        return {
            streetViewSrc: `https://www.google.com/maps/embed/v1/streetview?key=${encodedKey}&location=${encodedLocation}`,
            placeSrc: `https://www.google.com/maps/embed/v1/place?key=${encodedKey}&q=${encodedLocation}`,
            hasApiKey: true
        };
    }

    return {
        streetViewSrc: `https://maps.google.com/maps?q=${encodedLocation}&t=k&z=16&output=embed`,
        placeSrc: `https://maps.google.com/maps?q=${encodedLocation}&z=15&output=embed`,
        hasApiKey: false
    };
};

const buildGoogleMapsLink = (ort) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ort || "Tessin, Schweiz")}`;

export default function ImmobilienInseratePage({ lang }) {
    const [reviewRating, setReviewRating] = useState(5);

    const {
        rating: starRating,
        hoverRating,
        stars: hookStars,
        handleMouseEnter,
        handleMouseLeave,
        handleClick,
        isFilled
    } = useStarRating(reviewRating);

    const stars = Array.isArray(hookStars) && hookStars.length > 0 ? hookStars : [1, 2, 3, 4, 5];

    const handleSelectRating = (value) => {
        setReviewRating(value);
        handleClick(value);
    };

    const [openStreetViewIds, setOpenStreetViewIds] = useState({});
    const [viewModeById, setViewModeById] = useState({});

    const [inserate, setInserate] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_INSERATE);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch {
            // Fallback auf INITIAL_INSERATE
        }
        return INITIAL_INSERATE;
    });

    const [favoriteIds, setFavoriteIds] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_FAVORITES);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {
            // Fallback auf leere Favoritenliste
        }
        return [];
    });

    const [reviewsByInserat, setReviewsByInserat] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_REVIEWS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && typeof parsed === "object") return parsed;
            }
        } catch {
            // Fallback auf INITIAL_REVIEWS
        }
        return INITIAL_REVIEWS;
    });

    const [notifications, setNotifications] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {
            // Fallback auf INITIAL_NOTIFICATIONS
        }
        return INITIAL_NOTIFICATIONS;
    });

    const [isInfoPopupOpen, setIsInfoPopupOpen] = useState(false);

    const [activeReviewInseratId, setActiveReviewInseratId] = useState(null);
    const [reviewAuthor, setReviewAuthor] = useState("");
    const [reviewComment, setReviewComment] = useState("");

    const [onlyFavorites, setOnlyFavorites] = useState(false);
    const [notification, setNotification] = useState(null);
    const [demoIndex, setDemoIndex] = useState(0);

    const [activeMainTab, setActiveMainTab] = useState("kunden"); // "kunden" | "makler"
    const [comparedIds, setComparedIds] = useState([]);
    const [showCompareView, setShowCompareView] = useState(false);
    const [filters, setFilters] = useState({
        ortQuery: "",
        minZimmer: "",
        minPreis: "",
        maxPreis: "",
        metallFeature: "alle",
        sortierung: "neu"
    });

    const [leads, setLeads] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_LEADS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch {
            // Fallback auf Demo-Leads
        }
        return [
            {
                id: 1,
                name: "Marco Rossi (Architekturbüro Lugano)",
                email: "rossi@arch-lugano.ch",
                phone: "+41 91 922 40 10",
                objektTitle: "Attico con terrazza panoramica (Locarno TI)",
                status: "Neu",
                date: "28.11.2026",
                note: "Interesse an Besichtigung und Geländer-Offerte"
            },
            {
                id: 2,
                name: "Elena Fontana",
                email: "elena.fontana@bluewin.ch",
                phone: "+41 79 334 12 88",
                objektTitle: "Rustico ristrutturato con giardino (Avegno TI)",
                status: "Besichtigung",
                date: "27.11.2026",
                note: "Besichtigungstermin vor Ort für Samstag vereinbart"
            }
        ];
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
        } catch {
            // Storage-Fehler ignorieren
        }
    }, [leads]);

    const [newTitle, setNewTitle] = useState("");
    const [newOrt, setNewOrt] = useState("Locarno TI");
    const [newPreis, setNewPreis] = useState("850'000 CHF");
    const [newZimmer, setNewZimmer] = useState("4.5 Zimmer");
    const [newFlaeche, setNewFlaeche] = useState("120");
    const [newPersonen, setNewPersonen] = useState("4");

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_INSERATE, JSON.stringify(inserate));
        } catch {
            // Storage-Fehler ignorieren
        }
    }, [inserate]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(favoriteIds));
        } catch {
            // Storage-Fehler ignorieren
        }
    }, [favoriteIds]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(reviewsByInserat));
        } catch {
            // Storage-Fehler ignorieren
        }
    }, [reviewsByInserat]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(notifications));
        } catch {
            // Storage-Fehler ignorieren
        }
    }, [notifications]);

    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => {
            setNotification(null);
        }, 5000);
        return () => clearTimeout(timer);
    }, [notification]);

    const pushNotification = ({ title, text, meta = "", openPopup = false }) => {
        const nowTime = new Date().toLocaleTimeString("de-CH", {
            hour: "2-digit",
            minute: "2-digit"
        });

        const entry = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            title,
            text,
            meta,
            createdAt: nowTime,
            unread: true
        };

        setNotification(entry);
        setNotifications((prev) => [entry, ...prev]);

        if (openPopup) {
            setIsInfoPopupOpen(true);
        }
    };

    const openInfoPopup = () => {
        setIsInfoPopupOpen(true);
    };

    const closeInfoPopup = () => {
        setIsInfoPopupOpen(false);
        setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
    };

    const unreadCount = notifications.filter((item) => item.unread).length;

    const openReviewPopup = (inseratId) => {
        setActiveReviewInseratId(inseratId);
        handleSelectRating(5);
        setReviewComment("");
    };

    const handleAddReview = (e) => {
        e.preventDefault();
        if (!activeReviewInseratId || !reviewComment.trim()) return;

        const finalRating = Number(reviewRating || starRating) || 5;

        const newReview = {
            id: Date.now(),
            author: reviewAuthor.trim() || "Anonymer Besucher",
            rating: finalRating,
            comment: reviewComment.trim(),
            createdAt: new Date().toISOString().slice(0, 10)
        };

        setReviewsByInserat((prev) => {
            const currentList = Array.isArray(prev[activeReviewInseratId]) ? prev[activeReviewInseratId] : [];
            return {
                ...prev,
                [activeReviewInseratId]: [newReview, ...currentList]
            };
        });

        const targetInserat = inserate.find((item) => item.id === activeReviewInseratId);
        pushNotification({
            title: "Bewertung gespeichert",
            text: `${newReview.rating}/5 Sterne von ${newReview.author} für ${targetInserat?.title || "Inserat"}`,
            meta: targetInserat?.ort || "Tessin TI"
        });

        setReviewComment("");
    };

    const getRatingSummary = (inseratId) => {
        const list = Array.isArray(reviewsByInserat[inseratId]) ? reviewsByInserat[inseratId] : [];
        if (list.length === 0) return { avg: null, count: 0 };
        const sum = list.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
        return {
            avg: (sum / list.length).toFixed(1),
            count: list.length
        };
    };

    const toggleStreetView = (id) => {
        setOpenStreetViewIds((prev) => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const setMapMode = (id, mode) => {
        setViewModeById((prev) => ({
            ...prev,
            [id]: mode
        }));
    };

    const openInGoogleMaps = (location) => {
        const url = buildGoogleMapsLink(location);
        window.open(url, "_blank", "noopener,noreferrer");
    };

    const triggerNotification = (item, openPopup = false) => {
        pushNotification({
            title: "Neues Immobilien-Inserat!",
            text: `${item.title} (${item.ort}) – ${item.preis}`,
            meta: `${item.zimmer} • ${item.flaeche} • ${item.personen}`,
            openPopup
        });
    };

    const handleDeleteInserat = (id) => {
        const target = inserate.find((item) => item.id === id);
        setInserate((prev) => prev.filter((item) => item.id !== id));
        setFavoriteIds((prev) => prev.filter((favId) => favId !== id));
        setReviewsByInserat((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
        });
        if (activeReviewInseratId === id) {
            setActiveReviewInseratId(null);
        }
        setOpenStreetViewIds((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
        });
        if (target) {
            pushNotification({
                title: "Inserat wurde entfernt",
                text: `${target.title} (${target.ort})`,
                meta: target.preis
            });
        }
    };

    const handleSimulateIncomingInserat = () => {
        const template = DEMO_NEUE_INSERATE[demoIndex % DEMO_NEUE_INSERATE.length];
        setDemoIndex((prev) => prev + 1);

        const created = {
            ...template,
            id: Date.now()
        };

        setInserate((prev) => [created, ...prev]);
        triggerNotification(created, true);
    };

    const handleClearCompare = () => {
        setComparedIds([]);
        setShowCompareView(false);
    };

    const handleRemoveCompare = (id) => {
        setComparedIds((prev) => prev.filter((i) => i !== id));
    };

    const handleUpdateStatus = (id, newStatus) => {
        setInserate((prev) =>
            prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
        );
        pushNotification({
            title: "Inserat-Status aktualisiert",
            text: `Objekt #${id} steht nun auf "${newStatus}".`
        });
    };

    const handleCreateInseratFromMakler = (newItem) => {
        setInserate((prev) => [newItem, ...prev]);
        triggerNotification(newItem, true);
    };

    const handleUpdateLeadStatus = (leadId, newStatus) => {
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
        );
    };

    const handleAddLead = (newLead) => {
        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Neuer Interessent erfasst",
            text: `${newLead.name} – ${newLead.objektTitle}`
        });
    };

    const handleBookAppointment = (item) => {
        const newLead = {
            id: Date.now(),
            name: "Online-Besichtigungsanfrage",
            email: "anfrage@kunde.ch",
            phone: "+41 91 000 00 00",
            objektTitle: `${item.title} (${item.ort})`,
            status: "Neu",
            date: new Date().toLocaleDateString("de-CH"),
            note: `Besichtigungs- & Beratungsanfrage für Objekt (${item.preis})`
        };
        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Terminanfrage übermittelt!",
            text: `Ihre Anfrage für "${item.title}" wurde erfasst. Unser Maklerteam kontaktiert Sie umgehend.`
        });
    };

    const handleResetFilters = () => {
        setFilters({
            ortQuery: "",
            minZimmer: "",
            minPreis: "",
            maxPreis: "",
            metallFeature: "alle",
            sortierung: "neu"
        });
    };

    const comparedItems = inserate.filter((item) => comparedIds.includes(item.id));

    const visibleInserate = inserate
        .filter((item) => {
            if (onlyFavorites && !favoriteIds.includes(item.id)) return false;

            if (filters.ortQuery) {
                const q = filters.ortQuery.toLowerCase().trim();
                const matchOrt = (item.ort || "").toLowerCase().includes(q);
                const matchTitle = (item.title || "").toLowerCase().includes(q);
                if (!matchOrt && !matchTitle) return false;
            }

            if (filters.minZimmer) {
                const reqZimmer = parseFloat(filters.minZimmer);
                const itemZimmerNum = parseFloat(String(item.zimmer).replace(",", "."));
                if (!isNaN(reqZimmer) && !isNaN(itemZimmerNum) && itemZimmerNum < reqZimmer) return false;
            }

            if (filters.minPreis) {
                const reqMin = parseInt(filters.minPreis, 10);
                const itemPrice = parseInt(String(item.preis).replace(/[^0-9]/g, ""), 10);
                if (!isNaN(reqMin) && !isNaN(itemPrice) && itemPrice < reqMin) return false;
            }

            if (filters.maxPreis) {
                const reqMax = parseInt(filters.maxPreis, 10);
                const itemPrice = parseInt(String(item.preis).replace(/[^0-9]/g, ""), 10);
                if (!isNaN(reqMax) && !isNaN(itemPrice) && itemPrice > reqMax) return false;
            }

            if (filters.metallFeature && filters.metallFeature !== "alle") {
                const textContent = `${item.title} ${item.metallbauNote || ""}`.toLowerCase();
                if (filters.metallFeature === "balkon" && !textContent.includes("balkon") && !textContent.includes("terrazza")) return false;
                if (filters.metallFeature === "gelaender" && !textContent.includes("geländer") && !textContent.includes("parapetti")) return false;
                if (filters.metallFeature === "tor" && !textContent.includes("tor") && !textContent.includes("gitter") && !textContent.includes("cancello")) return false;
            }

            if (activeMainTab === "kunden" && item.status === "Entwurf") return false;

            return true;
        })
        .sort((a, b) => {
            const priceA = parseInt(String(a.preis).replace(/[^0-9]/g, ""), 10) || 0;
            const priceB = parseInt(String(b.preis).replace(/[^0-9]/g, ""), 10) || 0;
            const flaecheA = parseInt(String(a.flaeche).replace(/[^0-9]/g, ""), 10) || 0;
            const flaecheB = parseInt(String(b.flaeche).replace(/[^0-9]/g, ""), 10) || 0;

            if (filters.sortierung === "preis_asc") return priceA - priceB;
            if (filters.sortierung === "preis_desc") return priceB - priceA;
            if (filters.sortierung === "flaeche_desc") return flaecheB - flaecheA;
            return b.id - a.id;
        });

    return (
        <div
            style={{
                minHeight: "100vh",
                backgroundColor: "#111111",
                color: "#f5f5f5",
                fontFamily: "system-ui, -apple-system, sans-serif",
                padding: "24px 20px 96px"
            }}
        >
            <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
                <header
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px",
                        paddingBottom: "18px",
                        borderBottom: "1px solid #262626"
                    }}
                >
                    <div>
                        <div style={{ fontSize: "12px", color: "#ff6b6b", fontWeight: "bold", letterSpacing: "0.06em" }}>
                            IMMOBILIEN-INSERATE &amp; LIVE-BENACHRICHTIGUNG
                        </div>
                        <h1 style={{ margin: "4px 0 0", fontSize: "1.75rem" }}>
                            Aktuelle Immobilien-Inserate
                        </h1>
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                        <button
                            type="button"
                            onClick={openInfoPopup}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: unreadCount > 0 ? "1px solid #ff6b6b" : "1px solid #3a3a3a",
                                backgroundColor: unreadCount > 0 ? "#2a1414" : "#1d1d1d",
                                color: "#fff",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            <Sparkles size={15} color="#ff6b6b" />
                            <span>Neuigkeiten ({notifications.length})</span>
                            {unreadCount > 0 && (
                                <span
                                    style={{
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        borderRadius: "999px",
                                        padding: "1px 7px",
                                        fontSize: "11px"
                                    }}
                                >
                                    {unreadCount} neu
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => setOnlyFavorites((prev) => !prev)}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "7px",
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: onlyFavorites ? "1px solid #f43f5e" : "1px solid #3a3a3a",
                                backgroundColor: onlyFavorites ? "#4c0519" : "#1d1d1d",
                                color: onlyFavorites ? "#fda4af" : "#fff",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            <Heart size={15} fill={onlyFavorites ? "#f43f5e" : "none"} color="#f43f5e" />
                            <span>
                                {onlyFavorites ? "Alle anzeigen" : "Favoriten"} ({favoriteIds.length})
                            </span>
                        </button>

                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                            {stars.map((starIndex) => {
                                const active = isFilled(starIndex);
                                return (
                                    <button
                                        key={starIndex}
                                        type="button"
                                        onMouseEnter={() => handleMouseEnter(starIndex)}
                                        onMouseLeave={handleMouseLeave}
                                        onClick={() => handleSelectRating(starIndex)}
                                        aria-label={`${starIndex} von ${stars.length} Sternen`}
                                        style={{
                                            background: "transparent",
                                            border: "none",
                                            padding: "2px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <Star
                                            size={22}
                                            color={active ? "#facc15" : "#666"}
                                            fill={active ? "#facc15" : "none"}
                                        />
                                    </button>
                                );
                            })}
                            <span style={{ fontSize: "13px", color: "#ccc", marginLeft: "6px" }}>
                                {hoverRating > 0 ? hoverRating : reviewRating} / {stars.length}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={handleSimulateIncomingInserat}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: "none",
                                backgroundColor: "#e62b2b",
                                color: "#fff",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            <Bell size={15} />
                            <span>Neues Inserat simulieren</span>
                        </button>

                        <Link
                            to="/"
                            style={{
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: "1px solid #3a3a3a",
                                backgroundColor: "#1d1d1d",
                                color: "#fff",
                                textDecoration: "none",
                                fontSize: "13px"
                            }}
                        >
                            Zur Startseite
                        </Link>
                    </div>
                </header>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px",
                        margin: "24px 0 20px",
                        backgroundColor: "#181818",
                        border: "1px solid #2e2e2e",
                        borderRadius: "10px",
                        padding: "8px 12px"
                    }}
                >
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                            type="button"
                            onClick={() => setActiveMainTab("kunden")}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "9px 16px",
                                borderRadius: "7px",
                                border: activeMainTab === "kunden" ? "1px solid #e62b2b" : "1px solid transparent",
                                backgroundColor: activeMainTab === "kunden" ? "#381414" : "transparent",
                                color: activeMainTab === "kunden" ? "#ff7b7b" : "#aaa",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer",
                                transition: "all 0.15s ease"
                            }}
                        >
                            <Building2 size={16} />
                            <span>Kundenansicht &amp; Suche</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveMainTab("makler")}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "9px 16px",
                                borderRadius: "7px",
                                border: activeMainTab === "makler" ? "1px solid #e62b2b" : "1px solid transparent",
                                backgroundColor: activeMainTab === "makler" ? "#381414" : "transparent",
                                color: activeMainTab === "makler" ? "#ff7b7b" : "#aaa",
                                fontWeight: "bold",
                                fontSize: "13px",
                                cursor: "pointer",
                                transition: "all 0.15s ease"
                            }}
                        >
                            <Users size={16} />
                            <span>Makler-Cockpit &amp; CRM</span>
                            {leads.filter((l) => l.status === "Neu").length > 0 && (
                                <span
                                    style={{
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        borderRadius: "999px",
                                        padding: "1px 7px",
                                        fontSize: "11px"
                                    }}
                                >
                                    {leads.filter((l) => l.status === "Neu").length}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {activeMainTab === "kunden" ? (
                    <>
                        <ImmobilienFilterBar
                            filters={filters}
                            onChange={setFilters}
                            onReset={handleResetFilters}
                            totalCount={visibleInserate.length}
                        />

                        {showCompareView && comparedItems.length > 0 && (
                            <KundenObjektVergleich
                                items={comparedItems}
                                onRemove={handleRemoveCompare}
                                onClear={handleClearCompare}
                                onBookAppointment={handleBookAppointment}
                            />
                        )}
                    </>
                ) : (
                    <MaklerDashboard
                        inserate={inserate}
                        leads={leads}
                        onCreateInserat={handleCreateInseratFromMakler}
                        onUpdateStatus={handleUpdateStatus}
                        onDeleteInserat={handleDeleteInserat}
                        onAddLead={handleAddLead}
                        onUpdateLeadStatus={handleUpdateLeadStatus}
                        buildMapEmbedUrls={buildMapEmbedUrls}
                        openInGoogleMaps={openInGoogleMaps}
                        toggleStreetView={toggleStreetView}
                        setMapMode={setMapMode}
                        openStreetViewIds={openStreetViewIds}
                        viewModeById={viewModeById}
                        getRatingSummary={getRatingSummary}
                        openReviewPopup={openReviewPopup}
                    />
                )}
            </div>
        </div>
    );
}