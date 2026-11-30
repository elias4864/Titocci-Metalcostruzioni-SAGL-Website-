import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import initSqlJs from "sql.js";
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
const STORAGE_KEY_MOCK_USERS = "titocci_mock_users_from_db";

const FALLBACK_INIT_SQL = `
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kunden_typ TEXT NOT NULL,
    firma_oder_name TEXT NOT NULL,
    immobilien_objekt TEXT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    property_name TEXT NOT NULL,
    UNIQUE (user_id, property_name)
);
CREATE TABLE IF NOT EXISTS booking_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    customer TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    location TEXT,
    preferred_date TEXT,
    preferred_time TEXT,
    notes TEXT,
    service TEXT NOT NULL,
    material TEXT NOT NULL,
    montage TEXT NOT NULL,
    lfm REAL NOT NULL DEFAULT 0,
    price_chf REAL NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO users (id, kunden_typ, firma_oder_name, immobilien_objekt, email, password_hash) VALUES
(101, 'Immobilienverwaltung', 'Verwaltung Vallemaggia SA', 'Residenza Avegno', 'verwaltung@mock.ch', 'Password123'),
(102, 'Privatkunde', 'Luca Bernasconi', 'Casa Locarno', 'luca@mock.ch', 'Password123');
INSERT OR IGNORE INTO user_favorites (user_id, property_name) VALUES
(101, 'Residenza Avegno'),
(101, 'Villa Lugano'),
(102, 'Casa Locarno');
`;

function queryRows(db, sql) {
    try {
        const res = db.exec(sql);
        if (!res.length) return [];
        const { columns, values } = res[0];
        return values.map((row) =>
            Object.fromEntries(columns.map((col, idx) => [col, row[idx]]))
        );
    } catch {
        return [];
    }
}

function extractMockUsersFromSqlJs(db) {
    const rawUsers = queryRows(db, "SELECT * FROM users");
    const rawFavs = queryRows(db, "SELECT * FROM user_favorites");

    return rawUsers.map((u) => ({
        id: u.id,
        kundenTyp: u.kunden_typ,
        firmaOderName: u.firma_oder_name,
        immobilienObjekt: u.immobilien_objekt || "",
        email: u.email,
        password: u.password_hash,
        favorites: rawFavs
            .filter((f) => f.user_id === u.id)
            .map((f) => f.property_name)
    }));
}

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

    // Mock-Users direkt aus init.db laden
    const [mockUsers, setMockUsers] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_MOCK_USERS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {}
        return [];
    });
    const [activeMockUser, setActiveMockUser] = useState(null);
    const [dbSourceLabel, setDbSourceLabel] = useState("init.db wird geladen...");

    useEffect(() => {
        let active = true;

        async function loadInitDb() {
            try {
                const SQL = await initSqlJs({
                    locateFile: (file) => `https://sql.js.org/dist/${file}`
                });

                let db;
                const resp = await fetch("/init.db");
                if (resp.ok) {
                    const buf = await resp.arrayBuffer();
                    db = new SQL.Database(new Uint8Array(buf));
                    if (active) setDbSourceLabel("init.db (public/init.db)");
                } else {
                    db = new SQL.Database();
                    db.run(FALLBACK_INIT_SQL);
                    if (active) setDbSourceLabel("init.db Fallback-Schema");
                }

                const usersFromDb = extractMockUsersFromSqlJs(db);
                if (active && usersFromDb.length > 0) {
                    setMockUsers(usersFromDb);
                    try {
                        localStorage.setItem(STORAGE_KEY_MOCK_USERS, JSON.stringify(usersFromDb));
                    } catch {}
                }
            } catch {
                if (active) setDbSourceLabel("init.db nicht ladbar");
            }
        }

        loadInitDb();
        return () => {
            active = false;
        };
    }, []);

    const [inserate, setInserate] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_INSERATE);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch {}
        return INITIAL_INSERATE;
    });

    const [favoriteIds, setFavoriteIds] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_FAVORITES);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {}
        return [];
    });

    const [reviewsByInserat, setReviewsByInserat] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_REVIEWS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && typeof parsed === "object") return parsed;
            }
        } catch {}
        return INITIAL_REVIEWS;
    });

    const [notifications, setNotifications] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {}
        return INITIAL_NOTIFICATIONS;
    });

    const [isInfoPopupOpen, setIsInfoPopupOpen] = useState(false);
    const [activeReviewInseratId, setActiveReviewInseratId] = useState(null);
    const [reviewAuthor, setReviewAuthor] = useState("");
    const [reviewComment, setReviewComment] = useState("");

    const [onlyFavorites, setOnlyFavorites] = useState(false);
    const [notification, setNotification] = useState(null);
    const [demoIndex, setDemoIndex] = useState(0);

    const [activeMainTab, setActiveMainTab] = useState("kunden");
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
        } catch {}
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
        try { localStorage.setItem(STORAGE_KEY_INSERATE, JSON.stringify(inserate)); } catch {}
    }, [inserate]);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(favoriteIds)); } catch {}
    }, [favoriteIds]);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(reviewsByInserat)); } catch {}
    }, [reviewsByInserat]);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(notifications)); } catch {}
    }, [notifications]);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads)); } catch {}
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

    const handleSelectMockUser = (user) => {
        setActiveMockUser(user);
        setReviewAuthor(user.firmaOderName);
        pushNotification({
            title: "Mock-User aus init.db aktiv",
            text: `${user.firmaOderName} (${user.kundenTyp}) – ${user.email}`,
            meta: user.immobilienObjekt || dbSourceLabel
        });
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
            author: reviewAuthor.trim() || activeMockUser?.firmaOderName || "Anonymer Besucher",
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
            name: activeMockUser?.firmaOderName || "Online-Besichtigungsanfrage",
            email: activeMockUser?.email || "anfrage@kunde.ch",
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

                {/* Initialisierte Mock-Users aus init.db */}
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "10px",
                        marginTop: "14px",
                        backgroundColor: "#171717",
                        border: "1px solid #2b2b2b",
                        borderRadius: "8px",
                        padding: "10px 14px"
                    }}
                >
                    <div style={{ fontSize: "12px", color: "#bbb" }}>
                        <strong style={{ color: "#ff7b7b" }}>Mock-Users aus {dbSourceLabel}:</strong>{" "}
                        {activeMockUser
                            ? `Aktiv: ${activeMockUser.firmaOderName} (${activeMockUser.email})`
                            : "Wähle einen Mock-User aus init.db"}
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                        {mockUsers.map((u) => {
                            const isSelected = activeMockUser?.id === u.id;
                            return (
                                <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => handleSelectMockUser(u)}
                                    style={{
                                        padding: "6px 11px",
                                        borderRadius: "6px",
                                        border: isSelected ? "1px solid #ff6b6b" : "1px solid #3a3a3a",
                                        backgroundColor: isSelected ? "#381414" : "#222",
                                        color: isSelected ? "#ff9b9b" : "#eee",
                                        fontSize: "12px",
                                        fontWeight: "bold",
                                        cursor: "pointer"
                                    }}
                                >
                                    {u.firmaOderName} ({u.email})
                                </button>
                            );
                        })}
                        {activeMockUser && (
                            <button
                                type="button"
                                onClick={() => setActiveMockUser(null)}
                                style={{
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #3a3a3a",
                                    backgroundColor: "transparent",
                                    color: "#aaa",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </div>

                {/* Modus-Switch */}
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px",
                        margin: "18px 0 20px",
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
                            <span>Leitungs- &amp; Makler-Cockpit</span>
                            {draftCount > 0 && (
                                <span
                                    style={{
                                        backgroundColor: "#f59e0b",
                                        color: "#111",
                                        borderRadius: "999px",
                                        padding: "1px 7px",
                                        fontSize: "11px",
                                        fontWeight: "bold"
                                    }}
                                >
                                    {draftCount} Entwurf
                                </span>
                            )}
                        </button>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <Link
                            to="/calculatori"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 12px",
                                borderRadius: "6px",
                                border: "1px solid #3a3a3a",
                                backgroundColor: "#222",
                                color: "#ec9d0a",
                                textDecoration: "none",
                                fontSize: "12px",
                                fontWeight: "bold"
                            }}
                        >
                            <Calculator size={14} color="#ff6b6b" />
                            <span>Metallbau-Rechner</span>
                        </Link>

                        {comparedIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowCompareView((prev) => !prev)}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "8px 12px",
                                    borderRadius: "6px",
                                    border: "1px solid #e62b2b",
                                    backgroundColor: "#381414",
                                    color: "#ff9b9b",
                                    fontSize: "12px",
                                    fontWeight: "bold",
                                    cursor: "pointer"
                                }}
                            >
                                <Scale size={14} />
                                <span>Vergleich ({comparedIds.length}/3)</span>
                            </button>
                        )}
                    </div>
                </div>

                {activeMainTab === "makler" ? (
                    <MaklerDashboard
                        inserate={inserate}
                        leads={leads}
                        onCreateInserat={handleCreateInseratFromMakler}
                        onUpdateStatus={handleUpdateStatus}
                        onAssignOwner={handleAssignOwner}
                        onDeleteInserat={handleDeleteInserat}
                        onUpdateLeadStatus={handleUpdateLeadStatus}
                        onAssignLeadOwner={handleAssignLeadOwner}
                        onAddLead={handleAddLead}
                    />
                ) : (
                    <>
                        <ImmobilienFilterBar
                            filters={filters}
                            onChange={setFilters}
                            onReset={handleResetFilters}
                            totalCount={inserate.length}
                            filteredCount={visibleInserate.length}
                        />

                        {showCompareView && comparedItems.length > 0 && (
                            <KundenObjektVergleich
                                items={comparedItems}
                                onRemoveItem={handleRemoveCompare}
                                onClearAll={handleClearCompare}
                                onBookAppointment={handleBookAppointment}
                            />
                        )}

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                                gap: "22px",
                                marginTop: "24px"
                            }}
                        >
                            {visibleInserate.map((item) => {
                                const isFav = favoriteIds.includes(item.id);
                                const isCompared = comparedIds.includes(item.id);
                                const isMapOpen = !!openStreetViewIds[item.id];
                                const mapMode = viewModeById[item.id] || "streetview";
                                const mapUrls = buildMapEmbedUrls(item.ort);
                                const summary = getRatingSummary(item.id);

                                return (
                                    <article
                                        key={item.id}
                                        style={{
                                            backgroundColor: "#191919",
                                            border: "1px solid #2b2b2b",
                                            borderRadius: "10px",
                                            overflow: "hidden",
                                            display: "flex",
                                            flexDirection: "column"
                                        }}
                                    >
                                        <div style={{ position: "relative", height: "210px", backgroundColor: "#222" }}>
                                            <img
                                                src={item.image || Locarno}
                                                alt={item.title}
                                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                            />
                                            <span
                                                style={{
                                                    position: "absolute",
                                                    top: "12px",
                                                    left: "12px",
                                                    backgroundColor: "#e62b2b",
                                                    color: "#fff",
                                                    fontSize: "11px",
                                                    fontWeight: "bold",
                                                    padding: "4px 9px",
                                                    borderRadius: "4px"
                                                }}
                                            >
                                                {item.tag || "Objekt"}
                                            </span>
                                        </div>

                                        <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                                                <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{item.title}</h2>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleFavorite(item)}
                                                    title="Favorit"
                                                    style={{
                                                        background: "none",
                                                        border: "none",
                                                        cursor: "pointer",
                                                        padding: "2px"
                                                    }}
                                                >
                                                    <Heart
                                                        size={18}
                                                        fill={isFav ? "#f43f5e" : "none"}
                                                        color={isFav ? "#f43f5e" : "#888"}
                                                    />
                                                </button>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#bbb", fontSize: "13px" }}>
                                                <MapPin size={14} color="#ff6b6b" />
                                                <span>{item.ort}</span>
                                                <span style={{ marginLeft: "auto", fontWeight: "bold", color: "#fff", fontSize: "15px" }}>
                                                    {item.preis}
                                                </span>
                                            </div>

                                            <div style={{ fontSize: "12px", color: "#aaa" }}>
                                                {item.zimmer} • {item.flaeche} • {item.personen}
                                            </div>

                                            {item.metallbauNote && (
                                                <div
                                                    style={{
                                                        fontSize: "12px",
                                                        color: "#ffd0d0",
                                                        backgroundColor: "#241616",
                                                        border: "1px solid #3c2020",
                                                        borderRadius: "6px",
                                                        padding: "8px 10px"
                                                    }}
                                                >
                                                    {item.metallbauNote}
                                                </div>
                                            )}

                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#ccc" }}>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                    <Star size={14} fill="#facc15" color="#facc15" />
                                                    {summary.avg ? `${summary.avg} (${summary.count})` : "Noch keine Bewertungen"}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() => openReviewPopup(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        background: "none",
                                                        border: "1px solid #3a3a3a",
                                                        borderRadius: "5px",
                                                        color: "#eee",
                                                        padding: "4px 8px",
                                                        cursor: "pointer",
                                                        fontSize: "11px"
                                                    }}
                                                >
                                                    <MessageSquarePlus size={13} />
                                                    <span>Bewerten</span>
                                                </button>
                                            </div>

                                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "auto", paddingTop: "8px" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleStreetView(item.id)}
                                                    style={{
                                                        flex: 1,
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        gap: "6px",
                                                        padding: "8px 10px",
                                                        borderRadius: "6px",
                                                        border: "1px solid #3a3a3a",
                                                        backgroundColor: isMapOpen ? "#2a2a2a" : "#1f1f1f",
                                                        color: "#fff",
                                                        fontSize: "12px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Compass size={14} color="#ff6b6b" />
                                                    <span>{isMapOpen ? "Karte ausblenden" : "Karte / Street View"}</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleCompare(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "8px 10px",
                                                        borderRadius: "6px",
                                                        border: isCompared ? "1px solid #e62b2b" : "1px solid #3a3a3a",
                                                        backgroundColor: isCompared ? "#381414" : "#1f1f1f",
                                                        color: isCompared ? "#ff9b9b" : "#fff",
                                                        fontSize: "12px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Scale size={14} />
                                                    <span>{isCompared ? "Im Vergleich" : "Vergleichen"}</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleBookAppointment(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "8px 10px",
                                                        borderRadius: "6px",
                                                        border: "none",
                                                        backgroundColor: "#e62b2b",
                                                        color: "#fff",
                                                        fontSize: "12px",
                                                        fontWeight: "bold",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <CalendarCheck size={14} />
                                                    <span>Termin</span>
                                                </button>
                                            </div>

                                            {isMapOpen && (
                                                <div style={{ marginTop: "10px", borderTop: "1px solid #2b2b2b", paddingTop: "10px" }}>
                                                    <div style={{ display: "flex", gap: "6px", marginBottom: "8px", flexWrap: "wrap" }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "streetview")}
                                                            style={{
                                                                padding: "4px 8px",
                                                                fontSize: "11px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #3a3a3a",
                                                                backgroundColor: mapMode === "streetview" ? "#e62b2b" : "#222",
                                                                color: "#fff",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Street View / Satellit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "place")}
                                                            style={{
                                                                padding: "4px 8px",
                                                                fontSize: "11px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #3a3a3a",
                                                                backgroundColor: mapMode === "place" ? "#e62b2b" : "#222",
                                                                color: "#fff",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Karte
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openInGoogleMaps(item.ort)}
                                                            style={{
                                                                marginLeft: "auto",
                                                                padding: "4px 8px",
                                                                fontSize: "11px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #3a3a3a",
                                                                backgroundColor: "#222",
                                                                color: "#ff9b9b",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            In Google Maps öffnen
                                                        </button>
                                                    </div>
                                                    <iframe
                                                        title={`Karte ${item.title}`}
                                                        src={mapMode === "streetview" ? mapUrls.streetViewSrc : mapUrls.placeSrc}
                                                        width="100%"
                                                        height="200"
                                                        style={{ border: 0, borderRadius: "6px" }}
                                                        loading="lazy"
                                                        allowFullScreen
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>

            {/* Neuigkeiten-Popup */}
            {isInfoPopupOpen && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        zIndex: 1100,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "16px"
                    }}
                >
                    <div
                        style={{
                            backgroundColor: "#181818",
                            border: "1px solid #343434",
                            borderRadius: "10px",
                            maxWidth: "520px",
                            width: "100%",
                            maxHeight: "80vh",
                            overflowY: "auto",
                            padding: "20px"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                            <h3 style={{ margin: 0 }}>Neuigkeiten &amp; Aktivitäten</h3>
                            <button
                                type="button"
                                onClick={closeInfoPopup}
                                style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {notifications.length === 0 ? (
                            <p style={{ color: "#999", fontSize: "13px" }}>Keine Meldungen vorhanden.</p>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                {notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        style={{
                                            padding: "10px 12px",
                                            borderRadius: "7px",
                                            backgroundColor: "#202020",
                                            border: n.unread ? "1px solid #e62b2b" : "1px solid #2e2e2e"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#ff8585" }}>
                                            <strong>{n.title}</strong>
                                            <span>{n.createdAt}</span>
                                        </div>
                                        <div style={{ fontSize: "13px", color: "#eee", marginTop: "4px" }}>{n.text}</div>
                                        {n.meta && <div style={{ fontSize: "11px", color: "#999", marginTop: "4px" }}>{n.meta}</div>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Bewertungs-Popup */}
            {activeReviewInserat && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        zIndex: 1100,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "16px"
                    }}
                >
                    <div
                        style={{
                            backgroundColor: "#181818",
                            border: "1px solid #343434",
                            borderRadius: "10px",
                            maxWidth: "520px",
                            width: "100%",
                            maxHeight: "85vh",
                            overflowY: "auto",
                            padding: "20px"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                            <h3 style={{ margin: 0 }}>Bewertungen – {activeReviewInserat.title}</h3>
                            <button
                                type="button"
                                onClick={closeReviewPopup}
                                style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleAddReview} style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "18px" }}>
                            <input
                                type="text"
                                placeholder="Dein Name"
                                value={reviewAuthor}
                                onChange={(e) => setReviewAuthor(e.target.value)}
                                style={{
                                    padding: "9px 11px",
                                    borderRadius: "6px",
                                    border: "1px solid #3a3a3a",
                                    backgroundColor: "#222",
                                    color: "#fff",
                                    fontSize: "13px"
                                }}
                            />

                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }} onMouseLeave={handleMouseLeave}>
                                {stars.map((num, idx) => {
                                    const val = typeof num === "number" ? num : idx + 1;
                                    const activeStar = hoverRating ? val <= hoverRating : isFilled ? isFilled(val) : val <= reviewRating;
                                    return (
                                        <button
                                            key={val}
                                            type="button"
                                            onMouseEnter={() => handleMouseEnter && handleMouseEnter(val)}
                                            onClick={() => handleSelectRating(val)}
                                            style={{ background: "none", border: "none", cursor: "pointer", padding: "2px" }}
                                        >
                                            <Star
                                                size={20}
                                                fill={activeStar ? "#facc15" : "none"}
                                                color="#facc15"
                                            />
                                        </button>
                                    );
                                })}
                                <span style={{ fontSize: "12px", color: "#ccc", marginLeft: "6px" }}>{reviewRating} / 5</span>
                            </div>

                            <textarea
                                rows={3}
                                placeholder="Kommentar zum Objekt..."
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                style={{
                                    padding: "9px 11px",
                                    borderRadius: "6px",
                                    border: "1px solid #3a3a3a",
                                    backgroundColor: "#222",
                                    color: "#fff",
                                    fontSize: "13px"
                                }}
                            />

                            <button
                                type="submit"
                                style={{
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
                                Bewertung speichern
                            </button>
                        </form>

                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {activeReviews.length === 0 ? (
                                <div style={{ fontSize: "12px", color: "#999" }}>Noch keine Bewertungen vorhanden.</div>
                            ) : (
                                activeReviews.map((r) => (
                                    <div
                                        key={r.id}
                                        style={{
                                            padding: "10px 12px",
                                            borderRadius: "6px",
                                            backgroundColor: "#202020",
                                            border: "1px solid #2e2e2e"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                                            <strong>{r.author}</strong>
                                            <span style={{ color: "#facc15" }}>{r.rating} ★ • {r.createdAt}</span>
                                        </div>
                                        <div style={{ fontSize: "13px", color: "#ddd", marginTop: "4px" }}>{r.comment}</div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}