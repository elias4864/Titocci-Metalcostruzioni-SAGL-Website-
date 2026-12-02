import React, { useState, useEffect, useRef } from "react";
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
    CalendarCheck,
    Trash2,
    ArrowUpRight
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

const INITIAL_FILTERS = {
    ortQuery: "",
    minZimmer: "",
    minPreis: "",
    maxPreis: "",
    metallFeature: "alle",
    sortierung: "neu"
};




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

function getFallbackMockUsers() {
    return [
        {
            id: 101,
            kundenTyp: "Immobilienverwaltung",
            firmaOderName: "Verwaltung Vallemaggia SA",
            immobilienObjekt: "Residenza Avegno",
            email: "verwaltung@mock.ch",
            password: "Password123",
            favorites: ["Residenza Avegno", "Villa Lugano"]
        },
        {
            id: 102,
            kundenTyp: "Privatkunde",
            firmaOderName: "Luca Bernasconi",
            immobilienObjekt: "Casa Locarno",
            email: "luca@mock.ch",
            password: "Password123",
            favorites: ["Casa Locarno"]
        }
    ];
}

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
        stars: hookStars,
        handleClick
    } = useStarRating(reviewRating);

    const stars = Array.isArray(hookStars) && hookStars.length > 0 ? hookStars : [1, 2, 3, 4, 5];

    const handleSelectRating = (value) => {
        setReviewRating(value);
        if (typeof handleClick === "function") handleClick(value);
    };

    const [openStreetViewIds, setOpenStreetViewIds] = useState({});
    const [viewModeById, setViewModeById] = useState({});

    const [mockUsers, setMockUsers] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_MOCK_USERS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch {}
        return getFallbackMockUsers();
    });
    const [activeMockUser, setActiveMockUser] = useState(null);
    const [dbSourceLabel, setDbSourceLabel] = useState("init.db wird geladen...");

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
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const compareSectionRef = useRef(null);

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
                const resolvedUsers = usersFromDb.length > 0 ? usersFromDb : getFallbackMockUsers();

                if (active) {
                    setMockUsers(resolvedUsers);
                    setActiveMockUser((prev) => prev || resolvedUsers[0] || null);
                    try {
                        localStorage.setItem(STORAGE_KEY_MOCK_USERS, JSON.stringify(resolvedUsers));
                    } catch {}
                }
            } catch {
                const fallbackUsers = getFallbackMockUsers();
                if (active) {
                    setDbSourceLabel("init.db nicht ladbar (Fallback aktiv)");
                    setMockUsers(fallbackUsers);
                    setActiveMockUser((prev) => prev || fallbackUsers[0] || null);
                }
            }
        }

        loadInitDb();
        return () => {
            active = false;
        };
    }, []);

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

    useEffect(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const raw = params.get("compare");
            if (!raw) return;
            const requestedIds = raw
                .split(",")
                .map((part) => Number(part.trim()))
                .filter((id) => Number.isFinite(id) && id > 0);
            const validIds = inserate
                .filter((item) => requestedIds.includes(item.id))
                .map((item) => item.id)
                .slice(0, 3);
            if (validIds.length > 0) {
                setComparedIds(validIds);
                setShowCompareView(true);
            }
        } catch {}
    }, []);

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

    // Speichert eine neue Bewertung inklusive Kommentar für das aktuell geöffnete Inserat
    const handleAddReview = (e) => {
        e.preventDefault();
        if (!activeReviewInseratId || !reviewComment.trim()) return;

        const finalRating = Number(reviewRating || starRating) || 5;
        const authorName =
            reviewAuthor.trim() ||
            activeMockUser?.firmaOderName ||
            "Anonymer Besucher";

        const newReview = {
            id: Date.now(),
            author: authorName,
            rating: finalRating,
            comment: reviewComment.trim(),
            createdAt: new Date().toISOString().slice(0, 10)
        };

        setReviewsByInserat((prev) => {
            const currentList = Array.isArray(prev[activeReviewInseratId])
                ? prev[activeReviewInseratId]
                : [];
            return {
                ...prev,
                [activeReviewInseratId]: [newReview, ...currentList]
            };
        });

        const targetInserat = inserate.find((item) => item.id === activeReviewInseratId);
        pushNotification({
            title: "Kommentar & Bewertung gespeichert",
            text: `${newReview.rating}/5 Sterne von ${newReview.author} für ${targetInserat?.title || "Inserat"}`,
            meta: targetInserat?.ort || "Tessin TI"
        });

        setReviewComment("");
    };

    // Berechnet Durchschnitt und Anzahl der Bewertungen für ein Inserat
    const getRatingSummary = (inseratId) => {
        const list = Array.isArray(reviewsByInserat[inseratId])
            ? reviewsByInserat[inseratId]
            : [];
        if (list.length === 0) return { avg: null, count: 0 };

        const sum = list.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
        return {
            avg: (sum / list.length).toFixed(1),
            count: list.length
        };
    };

    // Sortiert aktive, bewertete Inserate nach Durchschnitt und Anzahl Bewertungen
    const rankedInserate = inserate
        .filter((item) => item.status === "Aktiv")
        .map((item) => ({
            ...item,
            ranking: getRatingSummary(item.id)
        }))
        .filter((item) => item.ranking.count > 0)
        .sort((a, b) => {
            const ratingDifference = Number(b.ranking.avg) - Number(a.ranking.avg);
            if (ratingDifference !== 0) return ratingDifference;
            return b.ranking.count - a.ranking.count;
        });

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
            if (prev.includes(id)) {
                const next = prev.filter((i) => i !== id);
                if (next.length === 0) setShowCompareView(false);
                return next;
            }
            if (prev.length >= 3) {
                pushNotification({
                    title: "Vergleich voll (max. 3 Objekte)",
                    text: "Bitte entfernen Sie zuerst ein Objekt aus der Vergleichsleiste."
                });
                return prev;
            }
            return [...prev, id];
        });
    };

    const handleOpenAndScrollToCompare = () => {
        setShowCompareView(true);
        requestAnimationFrame(() => {
            compareSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    };

    const handleClearCompare = () => {
        setComparedIds([]);
        setShowCompareView(false);
    };

    const handleRemoveCompare = (id) => {
        setComparedIds((prev) => {
            const next = prev.filter((i) => i !== id);
            if (next.length === 0) setShowCompareView(false);
            return next;
        });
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
        setFilters(INITIAL_FILTERS);
        setOnlyFavorites(false);
    };

    const comparedItems = inserate.filter((item) => comparedIds.includes(item.id));

    const visibleInserate = inserate
        .filter((item) => {
            if (onlyFavorites && !favoriteIds.includes(item.id)) return false;

            if (filters.ortQuery) {
                const q = filters.ortQuery.toLowerCase().trim();
                const matchOrt = (item.ort || "").toLowerCase().includes(q);
                const matchTitle = (item.title || "").toLowerCase().includes(q);
                const matchMetal = (item.metallbauNote || "").toLowerCase().includes(q);
                if (!matchOrt && !matchTitle && !matchMetal) return false;
            }

            if (filters.minZimmer) {
                const reqZimmer = parseFloat(filters.minZimmer);
                const itemZimmerNum = parseFloat(String(item.zimmer || "").replace(",", "."));
                if (!isNaN(reqZimmer) && !isNaN(itemZimmerNum) && itemZimmerNum < reqZimmer) return false;
            }

            if (filters.minPreis) {
                const reqMin = parseInt(filters.minPreis, 10);
                const itemPrice = parseInt(String(item.preis || "").replace(/[^0-9]/g, ""), 10);
                if (!isNaN(reqMin) && !isNaN(itemPrice) && itemPrice < reqMin) return false;
            }

            if (filters.maxPreis) {
                const reqMax = parseInt(filters.maxPreis, 10);
                const itemPrice = parseInt(String(item.preis || "").replace(/[^0-9]/g, ""), 10);
                if (!isNaN(reqMax) && !isNaN(itemPrice) && itemPrice > reqMax) return false;
            }

            if (filters.metallFeature && filters.metallFeature !== "alle") {
                const textContent = `${item.title || ""} ${item.metallbauNote || ""}`.toLowerCase();
                if (filters.metallFeature === "balkon" && !textContent.includes("balkon") && !textContent.includes("terrazza")) return false;
                if (filters.metallFeature === "gelaender" && !textContent.includes("geländer") && !textContent.includes("parapetti")) return false;
                if (filters.metallFeature === "tor" && !textContent.includes("tor") && !textContent.includes("gitter") && !textContent.includes("cancello")) return false;
            }

            if (activeMainTab === "kunden" && item.status === "Entwurf") return false;

            return true;
        })
        .sort((a, b) => {
            const priceA = parseInt(String(a.preis || "").replace(/[^0-9]/g, ""), 10) || 0;
            const priceB = parseInt(String(b.preis || "").replace(/[^0-9]/g, ""), 10) || 0;
            const flaecheA = parseInt(String(a.flaeche || "").replace(/[^0-9]/g, ""), 10) || 0;
            const flaecheB = parseInt(String(b.flaeche || "").replace(/[^0-9]/g, ""), 10) || 0;

            if (filters.sortierung === "preis_asc") return priceA - priceB;
            if (filters.sortierung === "preis_desc") return priceB - priceA;
            if (filters.sortierung === "flaeche_desc") return flaecheB - flaecheA;
            return (b.id || 0) - (a.id || 0);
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
                {/* Toast Notification */}
                {notification && (
                    <div
                        style={{
                            position: "fixed",
                            bottom: activeMainTab === "kunden" && comparedItems.length > 0 ? "96px" : "20px",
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
                        {notification.meta && (
                            <div style={{ fontSize: "11px", color: "#999", marginTop: "4px" }}>{notification.meta}</div>
                        )}
                    </div>
                )}

                {/* Header */}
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
                        <Link
                            to="/kalkulator"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: "1px solid #3a3a3a",
                                backgroundColor: "#1d1d1d",
                                color: "#eee",
                                textDecoration: "none",
                                fontSize: "13px"
                            }}
                        >
                            <Calculator size={15} color="#ff6b6b" />
                            <span>Metallbau-Kalkulator</span>
                        </Link>

                        <button
                            type="button"
                            onClick={handleSimulateIncomingInserat}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "10px 14px",
                                borderRadius: "6px",
                                border: "1px solid #3a3a3a",
                                backgroundColor: "#1d1d1d",
                                color: "#eee",
                                fontSize: "13px",
                                cursor: "pointer"
                            }}
                        >
                            <Bell size={15} color="#ff6b6b" />
                            <span>Demo-Inserat</span>
                        </button>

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
                    </div>
                </header>

                {/* Mock User Switcher aus init.db */}
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "10px",
                        marginTop: "14px",
                        padding: "10px 14px",
                        backgroundColor: "#171717",
                        border: "1px solid #262626",
                        borderRadius: "8px",
                        fontSize: "12px"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <Users size={14} color="#ff6b6b" />
                        <span style={{ color: "#aaa" }}>Profil ({dbSourceLabel}):</span>
                        {mockUsers.map((u) => {
                            const selected = activeMockUser?.id === u.id;
                            return (
                                <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => handleSelectMockUser(u)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "5px",
                                        border: selected ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: selected ? "#331414" : "#212121",
                                        color: selected ? "#ff8b8b" : "#ddd",
                                        cursor: "pointer",
                                        fontSize: "12px"
                                    }}
                                >
                                    {u.firmaOderName} ({u.kundenTyp})
                                </button>
                            );
                        })}
                    </div>

                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <button
                            type="button"
                            onClick={() => setActiveMainTab("kunden")}
                            style={{
                                padding: "7px 14px",
                                borderRadius: "6px",
                                border: activeMainTab === "kunden" ? "1px solid #e62b2b" : "1px solid #333",
                                backgroundColor: activeMainTab === "kunden" ? "#3a1313" : "#202020",
                                color: activeMainTab === "kunden" ? "#ff7b7b" : "#ccc",
                                cursor: "pointer",
                                fontWeight: activeMainTab === "kunden" ? "bold" : "normal",
                                fontSize: "13px"
                            }}
                        >
                            Kundenansicht ({inserate.filter((i) => i.status !== "Entwurf").length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveMainTab("makler")}
                            style={{
                                padding: "7px 14px",
                                borderRadius: "6px",
                                border: activeMainTab === "makler" ? "1px solid #e62b2b" : "1px solid #333",
                                backgroundColor: activeMainTab === "makler" ? "#3a1313" : "#202020",
                                color: activeMainTab === "makler" ? "#ff7b7b" : "#ccc",
                                cursor: "pointer",
                                fontWeight: activeMainTab === "makler" ? "bold" : "normal",
                                fontSize: "13px"
                            }}
                        >
                            Leitung &amp; Makler ({inserate.length} • {draftCount} Entwürfe)
                        </button>
                    </div>
                </div>

                {/* Hauptinhalt */}
                <div style={{ marginTop: "20px" }}>
                    {activeMainTab === "makler" ? (
                        <MaklerDashboard
                            inserate={inserate}
                            leads={leads}
                            onUpdateStatus={handleUpdateStatus}
                            onAssignOwner={handleAssignOwner}
                            onAssignLeadOwner={handleAssignLeadOwner}
                            onCreateInserat={handleCreateInseratFromMakler}
                            onUpdateLeadStatus={handleUpdateLeadStatus}
                            onAddLead={handleAddLead}
                            onDeleteInserat={handleDeleteInserat}
                        />
                    ) : (
                        <>
                            <ImmobilienFilterBar
                                lang={lang}
                                filters={filters}
                                onChangeFilters={setFilters}
                                onReset={handleResetFilters}
                                totalCount={visibleInserate.length}
                            />

                            {/* Zusatz-Leiste: Favoriten & Vergleich */}
                            <div
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "10px",
                                    marginBottom: "18px"
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => setOnlyFavorites((prev) => !prev)}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        padding: "8px 14px",
                                        borderRadius: "6px",
                                        border: onlyFavorites ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: onlyFavorites ? "#331414" : "#1d1d1d",
                                        color: onlyFavorites ? "#ff8b8b" : "#ddd",
                                        cursor: "pointer",
                                        fontSize: "13px"
                                    }}
                                >
                                    <Heart size={14} color="#ff6b6b" fill={onlyFavorites ? "#ff6b6b" : "none"} />
                                    <span>Nur Favoriten ({favoriteIds.length})</span>
                                </button>

                                {comparedIds.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowCompareView((prev) => !prev)}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "6px",
                                            padding: "8px 14px",
                                            borderRadius: "6px",
                                            border: "1px solid #e62b2b",
                                            backgroundColor: "#2d1414",
                                            color: "#ff8b8b",
                                            cursor: "pointer",
                                            fontSize: "13px",
                                            fontWeight: "bold"
                                        }}
                                    >
                                        <Scale size={14} />
                                        <span>
                                            {showCompareView ? "Vergleich ausblenden" : "Objekte vergleichen"} ({comparedIds.length}/3)
                                        </span>
                                    </button>
                                )}
                            </div>

                            <div ref={compareSectionRef}>
                                {showCompareView && comparedItems.length > 0 && (
                                    <KundenObjektVergleich
                                        comparedItems={comparedItems}
                                        onRemove={handleRemoveCompare}
                                        onClear={handleClearCompare}
                                        onBookAppointment={handleBookAppointment}
                                        lang={lang}
                                    />
                                )}
                            </div>

                            {/* Objekt-Liste */}
                            {visibleInserate.length === 0 ? (
                                <div
                                    style={{
                                        padding: "40px 20px",
                                        textAlign: "center",
                                        backgroundColor: "#181818",
                                        border: "1px solid #2a2a2a",
                                        borderRadius: "12px",
                                        color: "#aaa"
                                    }}
                                >
                                    <Building2 size={32} color="#666" style={{ marginBottom: "8px" }} />
                                    <div>Keine passenden Immobilien gefunden.</div>
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        style={{
                                            marginTop: "12px",
                                            padding: "8px 16px",
                                            borderRadius: "6px",
                                            border: "1px solid #e62b2b",
                                            backgroundColor: "#2d1414",
                                            color: "#ff8b8b",
                                            cursor: "pointer"
                                        }}
                                    >
                                        Filter zurücksetzen
                                    </button>
                                </div>
                            ) : (
                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                                        gap: "20px"
                                    }}
                                >
                                    {visibleInserate.map((item) => {
                                        const isFav = favoriteIds.includes(item.id);
                                        const isCompared = comparedIds.includes(item.id);
                                        const ratingInfo = getRatingSummary(item.id);
                                        const isMapOpen = Boolean(openStreetViewIds[item.id]);
                                        const mapMode = viewModeById[item.id] || "place";
                                        const mapUrls = buildMapEmbedUrls(item.ort);

                                        return (
                                            <article
                                                key={item.id}
                                                style={{
                                                    backgroundColor: "#181818",
                                                    border: "1px solid #2b2b2b",
                                                    borderRadius: "12px",
                                                    overflow: "hidden",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    justifyContent: "space-between",
                                                    boxShadow: "0 8px 24px rgba(0,0,0,0.35)"
                                                }}
                                            >
                                                <div>
                                                    <div style={{ position: "relative", height: "200px", backgroundColor: "#222" }}>
                                                        {item.image && (
                                                            <img
                                                                src={item.image}
                                                                alt={item.title}
                                                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                            />
                                                        )}
                                                        {item.tag && (
                                                            <span
                                                                style={{
                                                                    position: "absolute",
                                                                    top: "12px",
                                                                    left: "12px",
                                                                    backgroundColor: "#e62b2b",
                                                                    color: "#fff",
                                                                    padding: "4px 10px",
                                                                    borderRadius: "999px",
                                                                    fontSize: "11px",
                                                                    fontWeight: "bold"
                                                                }}
                                                            >
                                                                {item.tag}
                                                            </span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleFavorite(item)}
                                                            title="Favorit"
                                                            style={{
                                                                position: "absolute",
                                                                top: "12px",
                                                                right: "12px",
                                                                width: "34px",
                                                                height: "34px",
                                                                borderRadius: "50%",
                                                                border: "1px solid rgba(255,255,255,0.2)",
                                                                backgroundColor: "rgba(17,17,17,0.8)",
                                                                color: isFav ? "#ff6b6b" : "#fff",
                                                                display: "flex",
                                                                alignItems: "center",
                                                                justifyContent: "center",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            <Heart size={16} fill={isFav ? "#ff6b6b" : "none"} />
                                                        </button>
                                                    </div>

                                                    <div style={{ padding: "16px" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                            <span style={{ fontSize: "12px", color: "#ff8b8b", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                                <MapPin size={13} /> {item.ort}
                                                            </span>
                                                            {ratingInfo.avg && (
                                                                <span style={{ fontSize: "12px", color: "#fbbf24", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                                    <Star size={13} fill="#fbbf24" /> {ratingInfo.avg} ({ratingInfo.count})
                                                                </span>
                                                            )}
                                                        </div>

                                                        <h2 style={{ margin: "6px 0", fontSize: "1.1rem" }}>{item.title}</h2>
                                                        <div style={{ fontSize: "1.15rem", fontWeight: "bold", color: "#fff", marginBottom: "10px" }}>
                                                            {item.preis}
                                                        </div>

                                                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", fontSize: "12px", color: "#bbb", marginBottom: "10px" }}>
                                                            <span>{item.zimmer}</span>
                                                            <span>•</span>
                                                            <span>{item.flaeche}</span>
                                                            {item.personen && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span>{item.personen}</span>
                                                                </>
                                                            )}
                                                        </div>

                                                        {item.metallbauNote && (
                                                            <div
                                                                style={{
                                                                    fontSize: "12px",
                                                                    color: "#d4d4d4",
                                                                    backgroundColor: "#202020",
                                                                    borderLeft: "3px solid #e62b2b",
                                                                    padding: "8px 10px",
                                                                    borderRadius: "4px"
                                                                }}
                                                            >
                                                                {item.metallbauNote}
                                                            </div>
                                                        )}

                                                        {isMapOpen && (
                                                            <div style={{ marginTop: "12px" }}>
                                                                <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setMapMode(item.id, "place")}
                                                                        style={{
                                                                            padding: "4px 8px",
                                                                            fontSize: "11px",
                                                                            borderRadius: "4px",
                                                                            border: "1px solid #3a3a3a",
                                                                            backgroundColor: mapMode === "place" ? "#331414" : "#222",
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
                                                                            padding: "4px 8px",
                                                                            fontSize: "11px",
                                                                            borderRadius: "4px",
                                                                            border: "1px solid #3a3a3a",
                                                                            backgroundColor: mapMode === "streetview" ? "#331414" : "#222",
                                                                            color: "#fff",
                                                                            cursor: "pointer"
                                                                        }}
                                                                    >
                                                                        Satellit / Street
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
                                                                            color: "#ff8b8b",
                                                                            cursor: "pointer"
                                                                        }}
                                                                    >
                                                                        Google Maps ↗
                                                                    </button>
                                                                </div>
                                                                <iframe
                                                                    title={`Karte ${item.title}`}
                                                                    src={mapMode === "streetview" ? mapUrls.streetViewSrc : mapUrls.placeSrc}
                                                                    style={{ width: "100%", height: "180px", border: "1px solid #333", borderRadius: "6px" }}
                                                                    loading="lazy"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                <div
                                                    style={{
                                                        padding: "12px 16px",
                                                        borderTop: "1px solid #262626",
                                                        display: "flex",
                                                        gap: "8px",
                                                        flexWrap: "wrap"
                                                    }}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => handleBookAppointment(item)}
                                                        style={{
                                                            flex: "1 1 auto",
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            gap: "6px",
                                                            padding: "8px 10px",
                                                            borderRadius: "6px",
                                                            border: "1px solid #e62b2b",
                                                            backgroundColor: "#331414",
                                                            color: "#ff8b8b",
                                                            fontSize: "12px",
                                                            fontWeight: "bold",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        <CalendarCheck size={14} />
                                                        <span>Anfrage</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => toggleCompare(item.id)}
                                                        style={{
                                                            padding: "8px 10px",
                                                            borderRadius: "6px",
                                                            border: isCompared ? "1px solid #e62b2b" : "1px solid #383838",
                                                            backgroundColor: isCompared ? "#2d1414" : "#222",
                                                            color: isCompared ? "#ff8b8b" : "#ccc",
                                                            fontSize: "12px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        Vergleichen
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => openReviewPopup(item.id)}
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "4px",
                                                            padding: "8px 10px",
                                                            borderRadius: "6px",
                                                            border: "1px solid #383838",
                                                            backgroundColor: "#222",
                                                            color: "#ccc",
                                                            fontSize: "12px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        <MessageSquarePlus size={14} />
                                                        <span>Bewerten</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => toggleStreetView(item.id)}
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "4px",
                                                            padding: "8px 10px",
                                                            borderRadius: "6px",
                                                            border: isMapOpen ? "1px solid #e62b2b" : "1px solid #383838",
                                                            backgroundColor: isMapOpen ? "#2d1414" : "#222",
                                                            color: isMapOpen ? "#ff8b8b" : "#ccc",
                                                            fontSize: "12px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        <Compass size={14} />
                                                        <span>Karte</span>
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Neuigkeiten Popup */}
                {isInfoPopupOpen && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 1100,
                            backgroundColor: "rgba(0,0,0,0.75)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px"
                        }}
                    >
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "520px",
                                backgroundColor: "#191919",
                                border: "1px solid #333",
                                borderRadius: "12px",
                                padding: "20px",
                                maxHeight: "80vh",
                                overflowY: "auto"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                                <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Neuigkeiten &amp; Aktivitäten</h2>
                                <button
                                    type="button"
                                    onClick={closeInfoPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            {notifications.length === 0 ? (
                                <div style={{ color: "#888", fontSize: "13px" }}>Keine Meldungen vorhanden.</div>
                            ) : (
                                notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        style={{
                                            padding: "10px 12px",
                                            borderBottom: "1px solid #282828",
                                            backgroundColor: n.unread ? "#231515" : "transparent",
                                            borderRadius: "6px",
                                            marginBottom: "8px"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                                            <strong>{n.title}</strong>
                                            <span style={{ color: "#888", fontSize: "11px" }}>{n.createdAt}</span>
                                        </div>
                                        <div style={{ fontSize: "12px", color: "#ddd", marginTop: "4px" }}>{n.text}</div>
                                        {n.meta && <div style={{ fontSize: "11px", color: "#999", marginTop: "2px" }}>{n.meta}</div>}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}


                {/* TOP IMMOBILIEN RANKING */}
                {activeMainTab === "kunden" && (
                    <section
                        style={{
                            marginBottom: "25px",
                            padding: "20px",
                            background: "linear-gradient(135deg, #241717, #171717)",
                            border: "1px solid #633030",
                            borderRadius: "12px"
                        }}
                    >
                        <div style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            marginBottom: "16px"
                        }}>
                            <Star size={22} color="#fbbf24" fill="#fbbf24" />
                            <h2 style={{ margin: 0, fontSize: "20px" }}>
                                Immobilien-Ranking
                            </h2>
                            <span style={{
                                marginLeft: "auto",
                                color: "#aaa",
                                fontSize: "11px"
                            }}>
                TOP 3
            </span>
                        </div>

                        {rankedInserate.length === 0 ? (
                            <p style={{ color: "#aaa", fontSize: "13px" }}>
                                Noch keine Kundenbewertungen vorhanden.
                            </p>
                        ) : (
                            <div style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                                gap: "12px"
                            }}>
                                {rankedInserate.slice(0, 3).map((item, index) => {
                                    const medals = ["🥇", "🥈", "🥉"];

                                    return (
                                        <div
                                            key={item.id}
                                            style={{
                                                padding: "14px",
                                                background: "#202020",
                                                border: index === 0
                                                    ? "1px solid #d6a936"
                                                    : "1px solid #383838",
                                                borderRadius: "9px"
                                            }}
                                        >
                                            <div style={{
                                                fontSize: "24px",
                                                marginBottom: "8px"
                                            }}>
                                                {medals[index]}
                                                <span style={{
                                                    marginLeft: "8px",
                                                    color: "#fbbf24",
                                                    fontSize: "12px",
                                                    fontWeight: "bold"
                                                }}>
                                    PLATZ {index + 1}
                                </span>
                                            </div>

                                            <strong style={{
                                                display: "block",
                                                fontSize: "14px",
                                                marginBottom: "5px"
                                            }}>
                                                {item.title}
                                            </strong>

                                            <div style={{
                                                color: "#ff8b8b",
                                                fontSize: "12px"
                                            }}>
                                                {item.ort}
                                            </div>

                                            <div style={{
                                                marginTop: "10px",
                                                color: "#fbbf24",
                                                fontSize: "17px",
                                                fontWeight: "bold"
                                            }}>
                                                ★ {item.ranking.avg} / 5
                                            </div>

                                            <div style={{
                                                color: "#aaa",
                                                fontSize: "11px"
                                            }}>
                                                {item.ranking.count} Kundenbewertungen
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}


                {/* Bewertungs-Popup */}
                {activeReviewInserat && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 1100,
                            backgroundColor: "rgba(0,0,0,0.75)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px"
                        }}
                    >
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "480px",
                                backgroundColor: "#191919",
                                border: "1px solid #333",
                                borderRadius: "12px",
                                padding: "20px",
                                maxHeight: "85vh",
                                overflowY: "auto"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                                <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Bewertung: {activeReviewInserat.title}</h2>
                                <button
                                    type="button"
                                    onClick={closeReviewPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleAddReview} style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
                                <input
                                    type="text"
                                    placeholder="Ihr Name"
                                    value={reviewAuthor}
                                    onChange={(e) => setReviewAuthor(e.target.value)}
                                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #3a3a3a", backgroundColor: "#222", color: "#fff" }}
                                />
                                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                    <span style={{ fontSize: "12px", color: "#aaa" }}>Sterne:</span>
                                    {stars.map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => handleSelectRating(s)}
                                            style={{ background: "none", border: "none", cursor: "pointer", padding: "2px" }}
                                        >
                                            <Star
                                                size={18}
                                                color="#fbbf24"
                                                fill={s <= (reviewRating || starRating) ? "#fbbf24" : "none"}
                                            />
                                        </button>
                                    ))}
                                </div>
                                <textarea
                                    rows={3}
                                    placeholder="Kommentar zum Objekt..."
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #3a3a3a", backgroundColor: "#222", color: "#fff", resize: "vertical" }}
                                />
                                <button
                                    type="submit"
                                    style={{
                                        padding: "9px 14px",
                                        borderRadius: "6px",
                                        border: "1px solid #e62b2b",
                                        backgroundColor: "#331414",
                                        color: "#ff8b8b",
                                        fontWeight: "bold",
                                        cursor: "pointer"
                                    }}
                                >
                                    Bewertung speichern
                                </button>
                            </form>

                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {activeReviews.map((r) => (
                                    <div key={r.id} style={{ padding: "10px", backgroundColor: "#202020", borderRadius: "6px", fontSize: "12px" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                                            <strong>{r.author}</strong>
                                            <span style={{ color: "#fbbf24" }}>{r.rating}/5 ★ • {r.createdAt}</span>
                                        </div>
                                        <div style={{ color: "#ddd", marginTop: "4px" }}>{r.comment}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                {/* Sticky-Vergleichsleiste */}
                {activeMainTab === "kunden" && comparedItems.length > 0 && (
                    <aside
                        aria-label="Sticky Objekt-Vergleichsleiste"
                        style={{
                            position: "fixed",
                            left: "50%",
                            bottom: "16px",
                            transform: "translateX(-50%)",
                            zIndex: 950,
                            width: "min(1100px, calc(100% - 24px))",
                            backgroundColor: "rgba(22, 22, 22, 0.96)",
                            backdropFilter: "blur(10px)",
                            border: "1px solid #e62b2b",
                            borderRadius: "12px",
                            padding: "12px 16px",
                            boxShadow: "0 14px 36px rgba(0,0,0,0.75)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "12px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", flex: "1 1 auto" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginRight: "4px" }}>
                                <Scale size={16} color="#ff6b6b" />
                                <strong style={{ fontSize: "13px", color: "#fff" }}>
                                    Vergleich ({comparedItems.length}/3)
                                </strong>
                                {comparedItems.length === 1 && (
                                    <span style={{ fontSize: "11px", color: "#aaa" }}>
                                        • Noch 1 Objekt wählen
                                    </span>
                                )}
                            </div>

                            {comparedItems.map((item) => (
                                <div
                                    key={item.id}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        backgroundColor: "#232323",
                                        border: "1px solid #383838",
                                        borderRadius: "8px",
                                        padding: "4px 8px 4px 5px",
                                        maxWidth: "240px"
                                    }}
                                >
                                    {item.image && (
                                        <img
                                            src={item.image}
                                            alt={item.title}
                                            style={{
                                                width: "28px",
                                                height: "28px",
                                                borderRadius: "5px",
                                                objectFit: "cover",
                                                flexShrink: 0
                                            }}
                                        />
                                    )}
                                    <div style={{ minWidth: 0 }}>
                                        <div
                                            style={{
                                                fontSize: "11px",
                                                fontWeight: "bold",
                                                color: "#fff",
                                                whiteSpace: "nowrap",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis"
                                            }}
                                        >
                                            {item.title}
                                        </div>
                                        <div style={{ fontSize: "10px", color: "#ff8b8b" }}>{item.preis}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveCompare(item.id)}
                                        aria-label={`${item.title} aus Vergleich entfernen`}
                                        style={{
                                            background: "none",
                                            border: "none",
                                            color: "#aaa",
                                            cursor: "pointer",
                                            padding: "2px",
                                            display: "flex",
                                            alignItems: "center"
                                        }}
                                    >
                                        <X size={13} />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <button
                                type="button"
                                onClick={handleClearCompare}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "8px 12px",
                                    borderRadius: "6px",
                                    border: "1px solid #3d3d3d",
                                    backgroundColor: "#222",
                                    color: "#ccc",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Trash2 size={13} />
                                <span>Leeren</span>
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    showCompareView
                                        ? setShowCompareView(false)
                                        : handleOpenAndScrollToCompare()
                                }
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "8px 14px",
                                    borderRadius: "6px",
                                    border: "none",
                                    backgroundColor: "#e62b2b",
                                    color: "#fff",
                                    fontSize: "12px",
                                    fontWeight: "bold",
                                    cursor: "pointer"
                                }}
                            >
                                <span>{showCompareView ? "Vergleich schliessen" : "Jetzt vergleichen"}</span>
                                <ArrowUpRight size={14} />
                            </button>
                        </div>
                    </aside>
                )}
            </div>
        </div>
    );
}