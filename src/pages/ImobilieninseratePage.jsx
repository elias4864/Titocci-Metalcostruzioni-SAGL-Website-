import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Bell,
    Building2,
    MapPin,
    X,
    Compass,
    Heart,
    Users,
    Star,
    MessageSquarePlus,
    Sparkles,
    Scale,
    Calculator,
    CalendarCheck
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
        tag: "Neu",
        status: "Aktiv",
        verantwortlich: "Leitung / Admin",
        metallbauNote: "BKP 272.1: Panoramageländer nach SIA 358 kalkuliert & montiert"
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
        tag: "Exklusiv",
        status: "Aktiv",
        verantwortlich: "Makler Tessin",
        metallbauNote: "Gartentor & Aussentreppe kalkuliert und feuerverzinkt"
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
        tag: "Ruhig",
        status: "Entwurf",
        verantwortlich: "Metallbau-Offerte",
        metallbauNote: "Balkonbrüstung Glas/Stahl – SIA-358-Prüfung offen"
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
        title: "Willkommen im Titocci Immobilien-Cockpit",
        text: "Neue Inserate, Freigaben, Bewertungen und Kundenanfragen werden hier gesammelt.",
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
        tag: "Neu eingestellt",
        status: "Aktiv",
        verantwortlich: "Makler Tessin",
        metallbauNote: "Seeseitige Balkongeländer kalkuliert & saniert"
    },
    {
        title: "Casa unifamiliare moderna",
        ort: "Gordola TI",
        preis: "965'000 CHF",
        zimmer: "5.0 Zimmer",
        flaeche: "155 m²",
        personen: "5 Personen",
        image: Steinhaus,
        tag: "Neu eingestellt",
        status: "Entwurf",
        verantwortlich: "Metallbau-Offerte",
        metallbauNote: "Einfahrtstor & Sichtschutz – SIA-358-Prüfung offen"
    },
    {
        title: "Loft luminoso con terrazza",
        ort: "Tenero TI",
        preis: "680'000 CHF",
        zimmer: "3.5 Zimmer",
        flaeche: "96 m²",
        personen: "2 Personen",
        image: Dachterasse,
        tag: "Neu eingestellt",
        status: "Aktiv",
        verantwortlich: "Leitung / Admin",
        metallbauNote: "Terrassengeländer kalkuliert und pulverbeschichtet"
    }
];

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

export default function ImmobilienInseratePage({ lang = "de" }) {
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
            // Fallback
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
            // Fallback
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
            // Fallback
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
            // Fallback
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
            // Fallback
        }
        return [
            {
                id: 1,
                name: "Marco Rossi (Architekturbüro Lugano)",
                email: "rossi@arch-lugano.ch",
                phone: "+41 91 922 40 10",
                objektTitle: "Attico con terrazza panoramica (Locarno TI)",
                status: "Neu",
                verantwortlich: "Leitung / Admin",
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
                verantwortlich: "Makler Tessin",
                date: "27.11.2026",
                note: "Besichtigungstermin vor Ort für Samstag vereinbart"
            }
        ];
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_INSERATE, JSON.stringify(inserate));
        } catch {}
    }, [inserate]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(favoriteIds));
        } catch {}
    }, [favoriteIds]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(reviewsByInserat));
        } catch {}
    }, [reviewsByInserat]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(notifications));
        } catch {}
    }, [notifications]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
        } catch {}
    }, [leads]);

    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => setNotification(null), 5000);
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
        if (openPopup) setIsInfoPopupOpen(true);
    };

    const openInfoPopup = () => setIsInfoPopupOpen(true);

    const closeInfoPopup = () => {
        setIsInfoPopupOpen(false);
        setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
    };

    const unreadCount = notifications.filter((item) => item.unread).length;
    const draftCount = inserate.filter((item) => item.status === "Entwurf").length;

    const openReviewPopup = (inseratId) => {
        setActiveReviewInseratId(inseratId);
        handleSelectRating(5);
        setReviewComment("");
    };

    const closeReviewPopup = () => setActiveReviewInseratId(null);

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

    const toggleFavorite = (item) => {
        setFavoriteIds((prev) => {
            const exists = prev.includes(item.id);
            const next = exists ? prev.filter((id) => id !== item.id) : [...prev, item.id];
            pushNotification({
                title: exists ? "Aus Favoriten entfernt" : "Zu Favoriten hinzugefügt",
                text: `${item.title} – ${item.preis}`,
                meta: item.ort
            });
            return next;
        });
    };

    const toggleStreetView = (id) => {
        setOpenStreetViewIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const setMapMode = (id, mode) => {
        setViewModeById((prev) => ({ ...prev, [id]: mode }));
    };

    const openInGoogleMaps = (location) => {
        window.open(buildGoogleMapsLink(location), "_blank", "noopener,noreferrer");
    };

    const handleDeleteInserat = (id) => {
        const target = inserate.find((item) => item.id === id);
        setInserate((prev) => prev.filter((item) => item.id !== id));
        setFavoriteIds((prev) => prev.filter((favId) => favId !== id));
        setComparedIds((prev) => prev.filter((compId) => compId !== id));
        if (target) {
            pushNotification({
                title: "Inserat entfernt",
                text: `${target.title} (${target.ort})`,
                meta: target.preis
            });
        }
    };

    const handleSimulateIncomingInserat = () => {
        const template = DEMO_NEUE_INSERATE[demoIndex % DEMO_NEUE_INSERATE.length];
        setDemoIndex((prev) => prev + 1);
        const created = { ...template, id: Date.now() };
        setInserate((prev) => [created, ...prev]);
        pushNotification({
            title: "Neues Immobilien-Inserat!",
            text: `${created.title} (${created.ort}) – ${created.preis}`,
            meta: `${created.zimmer} • ${created.flaeche}`,
            openPopup: true
        });
    };

    const toggleCompare = (id) => {
        setComparedIds((prev) => {
            if (prev.includes(id)) return prev.filter((i) => i !== id);
            if (prev.length >= 3) {
                alert("Sie können maximal 3 Objekte gleichzeitig vergleichen.");
                return prev;
            }
            return [...prev, id];
        });
        setShowCompareView(true);
    };

    const handleClearCompare = () => {
        setComparedIds([]);
        setShowCompareView(false);
    };

    const handleRemoveCompare = (id) => {
        setComparedIds((prev) => prev.filter((i) => i !== id));
    };

    const handleUpdateStatus = (id, newStatus) => {
        const target = inserate.find((item) => item.id === id);
        setInserate((prev) =>
            prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
        );
        pushNotification({
            title: newStatus === "Aktiv" ? "Objekt für Team & Kunden freigegeben" : "Status aktualisiert",
            text: `"${target?.title || `Objekt #${id}`}" steht nun auf "${newStatus}".`,
            meta: target?.verantwortlich || "Leitung / Admin"
        });
    };

    const handleAssignOwner = (id, owner) => {
        const target = inserate.find((item) => item.id === id);
        setInserate((prev) =>
            prev.map((item) => (item.id === id ? { ...item, verantwortlich: owner } : item))
        );
        pushNotification({
            title: "Zuständigkeit aktualisiert",
            text: `"${target?.title || `Objekt #${id}`}" ist jetzt "${owner}" zugewiesen.`
        });
    };

    const handleAssignLeadOwner = (leadId, owner) => {
        const targetLead = leads.find((l) => l.id === leadId);
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, verantwortlich: owner } : l))
        );
        pushNotification({
            title: "Lead-Zuständigkeit zugewiesen",
            text: `Lead "${targetLead?.name || `#${leadId}`}" geht an "${owner}".`
        });
    };

    const handleCreateInseratFromMakler = (newItem) => {
        setInserate((prev) => [newItem, ...prev]);
        pushNotification({
            title: "Neues Objekt erfasst",
            text: `${newItem.title} (${newItem.ort}) – ${newItem.preis}`,
            meta: `${newItem.status} • ${newItem.verantwortlich}`,
            openPopup: true
        });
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
            text: `${newLead.name} – ${newLead.objektTitle}`,
            meta: newLead.verantwortlich || "Leitung / Admin"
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
            verantwortlich: item.verantwortlich || "Leitung / Admin",
            date: new Date().toLocaleDateString("de-CH"),
            note: `Besichtigungs- & Beratungsanfrage für Objekt (${item.preis})`
        };
        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Terminanfrage übermittelt!",
            text: `Ihre Anfrage für "${item.title}" wurde erfasst.`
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

    const activeReviewInserat = inserate.find((item) => item.id === activeReviewInseratId) || null;
    const activeReviews = activeReviewInseratId ? reviewsByInserat[activeReviewInseratId] || [] : [];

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
            <div style={{ maxWidth: "1180px", margin: "0 auto" }}>
                {notification && (
                    <div
                        style={{
                            position: "fixed",
                            bottom: "20px",
                            right: "20px",
                            zIndex: 1000,
                            backgroundColor: "#1f1414",
                            border: "1px solid #e62b2b",
                            borderRadius: "10px",
                            padding: "14px 16px",
                            maxWidth: "360px",
                            boxShadow: "0 12px 30px rgba(0,0,0,0.6)"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                            <strong style={{ color: "#ff7b7b", fontSize: "13px" }}>{notification.title}</strong>
                            <button
                                type="button"
                                onClick={() => setNotification(null)}
                                style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <div style={{ fontSize: "12px", color: "#eee", marginTop: "4px" }}>{notification.text}</div>
                    </div>
                )}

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
                            TITOCCI IMMOBILIEN &amp; METALLBAU TESSIN
                        </div>
                        <h1 style={{ margin: "4px 0 0", fontSize: "1.75rem" }}>
                            Immobilien-Portal &amp; Leitungs-Cockpit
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
                                    {unreadCount}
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

                {/* Modus-Switch */}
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
                                cursor: "pointer"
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
                                cursor: "pointer"
                            }}
                        >
                            <Users size={16} />
                            <span>Leiter- &amp; Makler-Dashboard</span>
                            {(leads.filter((l) => l.status === "Neu").length + draftCount) > 0 && (
                                <span
                                    style={{
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        borderRadius: "999px",
                                        padding: "1px 7px",
                                        fontSize: "11px"
                                    }}
                                >
                                    {leads.filter((l) => l.status === "Neu").length + draftCount}
                                </span>
                            )}
                        </button>
                    </div>

                    {comparedIds.length > 0 && activeMainTab === "kunden" && (
                        <button
                            type="button"
                            onClick={() => setShowCompareView((prev) => !prev)}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 12px",
                                borderRadius: "6px",
                                border: "1px solid #38bdf8",
                                backgroundColor: "#0c2d3d",
                                color: "#7dd3fc",
                                fontSize: "12px",
                                fontWeight: "bold",
                                cursor: "pointer"
                            }}
                        >
                            <Scale size={14} />
                            <span>Objektvergleich ({comparedIds.length}/3)</span>
                        </button>
                    )}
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

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                                gap: "18px",
                                marginTop: "20px"
                            }}
                        >
                            {visibleInserate.map((item) => {
                                const isFav = favoriteIds.includes(item.id);
                                const isCompared = comparedIds.includes(item.id);
                                const ratingSummary = getRatingSummary(item.id);
                                const isMapOpen = Boolean(openStreetViewIds[item.id]);
                                const mapMode = viewModeById[item.id] || "place";
                                const mapUrls = buildMapEmbedUrls(item.ort);

                                return (
                                    <article
                                        key={item.id}
                                        style={{
                                            backgroundColor: "#181818",
                                            border: "1px solid #2c2c2c",
                                            borderRadius: "12px",
                                            overflow: "hidden",
                                            display: "flex",
                                            flexDirection: "column"
                                        }}
                                    >
                                        <div style={{ position: "relative", height: "190px", backgroundColor: "#242424" }}>
                                            <img
                                                src={item.image || Locarno}
                                                alt={item.title}
                                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                            />
                                            <span
                                                style={{
                                                    position: "absolute",
                                                    top: "10px",
                                                    left: "10px",
                                                    backgroundColor: "#e62b2b",
                                                    color: "#fff",
                                                    padding: "4px 10px",
                                                    borderRadius: "999px",
                                                    fontSize: "11px",
                                                    fontWeight: "bold"
                                                }}
                                            >
                                                {item.tag || "Neu"}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => toggleFavorite(item)}
                                                aria-label="Favorit umschalten"
                                                style={{
                                                    position: "absolute",
                                                    top: "10px",
                                                    right: "10px",
                                                    backgroundColor: "rgba(0,0,0,0.65)",
                                                    border: "1px solid #444",
                                                    borderRadius: "999px",
                                                    padding: "7px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Heart
                                                    size={16}
                                                    color="#f43f5e"
                                                    fill={isFav ? "#f43f5e" : "none"}
                                                />
                                            </button>
                                        </div>

                                        <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                                                <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#fff" }}>{item.title}</h3>
                                                <span style={{ color: "#ff7b7b", fontWeight: "bold", fontSize: "14px", whiteSpace: "nowrap" }}>
                                                    {item.preis}
                                                </span>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#aaa" }}>
                                                <MapPin size={14} color="#ff6b6b" />
                                                <span>{item.ort}</span>
                                                <span>•</span>
                                                <span>{item.zimmer}</span>
                                                <span>•</span>
                                                <span>{item.flaeche}</span>
                                            </div>

                                            {item.metallbauNote && (
                                                <div
                                                    style={{
                                                        fontSize: "12px",
                                                        color: "#fca5a5",
                                                        backgroundColor: "#261515",
                                                        border: "1px solid #472020",
                                                        borderRadius: "6px",
                                                        padding: "6px 9px"
                                                    }}
                                                >
                                                    {item.metallbauNote}
                                                </div>
                                            )}

                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => openReviewPopup(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        backgroundColor: "#232323",
                                                        border: "1px solid #383838",
                                                        color: "#facc15",
                                                        borderRadius: "6px",
                                                        padding: "5px 9px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Star size={13} fill="#facc15" />
                                                    <span>
                                                        {ratingSummary.avg ? `${ratingSummary.avg} (${ratingSummary.count})` : "Bewerten"}
                                                    </span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleCompare(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        backgroundColor: isCompared ? "#0c2d3d" : "#232323",
                                                        border: isCompared ? "1px solid #38bdf8" : "1px solid #383838",
                                                        color: isCompared ? "#7dd3fc" : "#ccc",
                                                        borderRadius: "6px",
                                                        padding: "5px 9px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Scale size={13} />
                                                    <span>{isCompared ? "Im Vergleich" : "Vergleichen"}</span>
                                                </button>
                                            </div>

                                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleStreetView(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        backgroundColor: "#222",
                                                        border: "1px solid #383838",
                                                        color: "#ddd",
                                                        borderRadius: "6px",
                                                        padding: "6px 10px",
                                                        fontSize: "12px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Compass size={13} />
                                                    <span>{isMapOpen ? "Karte schliessen" : "Lage / Street View"}</span>
                                                </button>

                                                <Link
                                                    to="/immobilien-preisrechner"
                                                    state={{
                                                        titel: item.title,
                                                        ort: item.ort,
                                                        flaeche: item.flaeche,
                                                        preis: item.preis
                                                    }}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        backgroundColor: "#222",
                                                        border: "1px solid #383838",
                                                        color: "#ddd",
                                                        borderRadius: "6px",
                                                        padding: "6px 10px",
                                                        fontSize: "12px",
                                                        textDecoration: "none"
                                                    }}
                                                >
                                                    <Calculator size={13} />
                                                    <span>Preisrechner</span>
                                                </Link>
                                            </div>

                                            {isMapOpen && (
                                                <div style={{ border: "1px solid #333", borderRadius: "8px", overflow: "hidden" }}>
                                                    <div style={{ display: "flex", gap: "6px", padding: "6px", backgroundColor: "#202020" }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "place")}
                                                            style={{
                                                                fontSize: "11px",
                                                                padding: "4px 8px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #444",
                                                                backgroundColor: mapMode === "place" ? "#e62b2b" : "#2a2a2a",
                                                                color: "#fff",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Karte
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "streetview")}
                                                            style={{
                                                                fontSize: "11px",
                                                                padding: "4px 8px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #444",
                                                                backgroundColor: mapMode === "streetview" ? "#e62b2b" : "#2a2a2a",
                                                                color: "#fff",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Street View
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openInGoogleMaps(item.ort)}
                                                            style={{
                                                                marginLeft: "auto",
                                                                fontSize: "11px",
                                                                padding: "4px 8px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #444",
                                                                backgroundColor: "#2a2a2a",
                                                                color: "#ccc",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            In Maps öffnen
                                                        </button>
                                                    </div>
                                                    <iframe
                                                        title={`Karte ${item.title}`}
                                                        src={mapMode === "streetview" ? mapUrls.streetViewSrc : mapUrls.placeSrc}
                                                        style={{ width: "100%", height: "170px", border: 0 }}
                                                        loading="lazy"
                                                    />
                                                </div>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => handleBookAppointment(item)}
                                                style={{
                                                    marginTop: "auto",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    gap: "7px",
                                                    backgroundColor: "#e62b2b",
                                                    color: "#fff",
                                                    border: "none",
                                                    borderRadius: "7px",
                                                    padding: "9px 12px",
                                                    fontWeight: "bold",
                                                    fontSize: "13px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <CalendarCheck size={15} />
                                                <span>Besichtigung anfragen</span>
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </>
                ) : (
                    <MaklerDashboard
                        inserate={inserate}
                        leads={leads}
                        onCreateInserat={handleCreateInseratFromMakler}
                        onUpdateStatus={handleUpdateStatus}
                        onAssignOwner={handleAssignOwner}
                        onAssignLeadOwner={handleAssignLeadOwner}
                        onDeleteInserat={handleDeleteInserat}
                        onAddLead={handleAddLead}
                        onUpdateLeadStatus={handleUpdateLeadStatus}
                        lang={lang}
                    />
                )}

                {activeReviewInserat && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            backgroundColor: "rgba(0,0,0,0.75)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                            zIndex: 1100
                        }}
                    >
                        <div
                            style={{
                                backgroundColor: "#1a1a1a",
                                border: "1px solid #333",
                                borderRadius: "12px",
                                padding: "20px",
                                width: "100%",
                                maxWidth: "460px"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                                <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Bewertung: {activeReviewInserat.title}</h3>
                                <button
                                    type="button"
                                    onClick={closeReviewPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleAddReview} style={{ display: "grid", gap: "10px", marginBottom: "16px" }}>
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

                                <input
                                    type="text"
                                    placeholder="Ihr Name (optional)"
                                    value={reviewAuthor}
                                    onChange={(e) => setReviewAuthor(e.target.value)}
                                    style={{
                                        backgroundColor: "#252525",
                                        border: "1px solid #3a3a3a",
                                        borderRadius: "6px",
                                        padding: "8px 10px",
                                        color: "#fff",
                                        fontSize: "13px"
                                    }}
                                />

                                <textarea
                                    rows={3}
                                    required
                                    placeholder="Ihr Eindruck zum Objekt..."
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    style={{
                                        backgroundColor: "#252525",
                                        border: "1px solid #3a3a3a",
                                        borderRadius: "6px",
                                        padding: "8px 10px",
                                        color: "#fff",
                                        fontSize: "13px"
                                    }}
                                />

                                <button
                                    type="submit"
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "6px",
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        border: "none",
                                        borderRadius: "6px",
                                        padding: "9px 14px",
                                        fontWeight: "bold",
                                        fontSize: "13px",
                                        cursor: "pointer"
                                    }}
                                >
                                    <MessageSquarePlus size={15} />
                                    <span>Bewertung speichern</span>
                                </button>
                            </form>

                            <div style={{ display: "grid", gap: "8px", maxHeight: "180px", overflowY: "auto" }}>
                                {activeReviews.map((rev) => (
                                    <div key={rev.id} style={{ backgroundColor: "#222", padding: "8px 10px", borderRadius: "6px", fontSize: "12px" }}>
                                        <strong>{rev.author}</strong> • {rev.rating}/5 ★ ({rev.createdAt})
                                        <div style={{ color: "#ccc", marginTop: "3px" }}>{rev.comment}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {isInfoPopupOpen && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            backgroundColor: "rgba(0,0,0,0.75)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px",
                            zIndex: 1100
                        }}
                    >
                        <div
                            style={{
                                backgroundColor: "#1a1a1a",
                                border: "1px solid #333",
                                borderRadius: "12px",
                                padding: "20px",
                                width: "100%",
                                maxWidth: "480px"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                                <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Aktivitäten &amp; Neuigkeiten</h3>
                                <button
                                    type="button"
                                    onClick={closeInfoPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ display: "grid", gap: "8px", maxHeight: "300px", overflowY: "auto" }}>
                                {notifications.map((n) => (
                                    <div key={n.id} style={{ backgroundColor: "#222", padding: "10px", borderRadius: "8px", fontSize: "12px" }}>
                                        <div style={{ fontWeight: "bold", color: "#ff7b7b" }}>{n.title}</div>
                                        <div style={{ color: "#eee", marginTop: "2px" }}>{n.text}</div>
                                        <div style={{ color: "#888", marginTop: "3px", fontSize: "11px" }}>
                                            {n.meta} • {n.createdAt}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}