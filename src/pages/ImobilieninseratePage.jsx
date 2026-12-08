import React, { useState, useEffect, useRef } from "react";
import initSqlJs from "sql.js";
import { jsPDF } from "jspdf";
import "../Styles/ImobiliaInserate.css";
import {
    Bell,
    MapPin,
    X,
    Compass,
    Heart,
    Star,
    MessageSquarePlus,
    Scale,
    Calculator,
    CalendarCheck,
    Calendar,
    Clock,
    CheckCircle2,
    XCircle,
    Trash2,
    ArrowUpRight,
    FileDown,
    FileText,
    Sparkles
} from "lucide-react";

import Locarno from "../assets/Locarno.jfif";
import Steinhaus from "../assets/Steinhaus.jfif";
import Dachterasse from "../assets/Dachterasse.jpg";
import Innenhof from "../assets/Innenhof.jpg";
import KundenObjektVergleich from "../components/KundenObjektVergleich.jsx";
import MaklerDashboard from "../components/MaklerDashboard.jsx";
import ImmobilienFilterBar2 from "../components/ImmobilienFilterBar.jsx";
import { analyzeUploadedDocument } from "../utils/documentOcr.js";

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const STORAGE_KEY_INSERATE = "titocci_immobilien_inserate";
const STORAGE_KEY_FAVORITES = "titocci_immobilien_favoriten";
const STORAGE_KEY_REVIEWS = "titocci_immobilien_reviews";
const STORAGE_KEY_NOTIFICATIONS = "titocci_immobilien_notifications";
const STORAGE_KEY_LEADS = "titocci_immobilien_leads";
const STORAGE_KEY_BOOKINGS = "titocci_immobilien_bookings";
const STORAGE_KEY_MOCK_USERS = "titocci_mock_users_from_db";

const INITIAL_FILTERS = {
    ortQuery: "",
    minZimmer: "",
    minPreis: "",
    maxPreis: "",
    metallFeature: "alle",
    sortierung: "neu"
};

const SQL_SCHEMA = `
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
`;

const SQL_SEED_DATA = `
INSERT OR IGNORE INTO users (id, kunden_typ, firma_oder_name, immobilien_objekt, email, password_hash) VALUES
(101, 'Immobilienverwaltung', 'Verwaltung Vallemaggia SA', 'Residenza Avegno', 'verwaltung@mock.ch', 'Password123'),
(102, 'Privatkunde', 'Luca Bernasconi', 'Casa Locarno', 'luca@mock.ch', 'Password123');

INSERT OR IGNORE INTO user_favorites (user_id, property_name) VALUES
(101, 'Residenza Avegno'),
(101, 'Villa Lugano'),
(102, 'Casa Locarno');
`;

const FALLBACK_INIT_SQL = `${SQL_SCHEMA}\n${SQL_SEED_DATA}`;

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
        gallery: [Dachterasse],
        documents: [],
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
        gallery: [Steinhaus],
        documents: [],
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
        gallery: [Innenhof],
        documents: [],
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

const INITIAL_BOOKINGS = [
    {
        id: 501,
        inseratId: 1,
        objektTitle: "Attico con terrazza panoramica",
        ort: "Locarno TI",
        bookingType: "Besichtigung",
        customerName: "Luca Bernasconi",
        email: "luca@mock.ch",
        phone: "+41 79 410 22 11",
        date: "2026-12-14",
        time: "10:30",
        notes: "Vorzugsweise Terrasse am Vormittag besichtigen.",
        status: "Bestätigt",
        createdAt: "2026-12-08"
    },
    {
        id: 502,
        inseratId: 2,
        objektTitle: "Rustico ristrutturato con giardino",
        ort: "Avegno TI",
        bookingType: "Metallbau-Termin",
        customerName: "Verwaltung Vallemaggia SA",
        email: "verwaltung@mock.ch",
        phone: "+41 91 755 18 00",
        date: "2026-12-16",
        time: "14:00",
        notes: "Ausmass Gartentor & Aussentreppe vor Ort.",
        status: "Ausstehend",
        createdAt: "2026-12-08"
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
        metallbauNote: "Aussentreppe & Geländer nach SIA 358 montiert"
    }
];

const parseChfPrice = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(/['’\s]/g, "").replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

const parseAreaSqm = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(",", ".").replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

const formatChf = (amount) =>
    `${Math.round(amount || 0).toLocaleString("de-CH")} CHF`;

const buildGoogleMapsLink = (ort) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ort || "Tessin, Schweiz")}`;

const buildMapEmbedUrls = (ort) => {
    const q = encodeURIComponent(ort || "Locarno TI, Schweiz");
    if (GOOGLE_MAPS_API_KEY) {
        return {
            placeSrc: `https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_API_KEY}&q=${q}`,
            streetViewSrc: `https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_API_KEY}&q=${q}&maptype=satellite`
        };
    }
    return {
        placeSrc: `https://maps.google.com/maps?q=${q}&t=&z=13&ie=UTF8&iwloc=&output=embed`,
        streetViewSrc: `https://maps.google.com/maps?q=${q}&t=k&z=16&ie=UTF8&iwloc=&output=embed`
    };
};

export default function ImmobilienInseratePage({ lang = "de" }) {
    const [reviewRating, setReviewRating] = useState(5);
    const handleSelectRating = (value) => setReviewRating(value);

    const [openStreetViewIds, setOpenStreetViewIds] = useState({});
    const [viewModeById, setViewModeById] = useState({});
    const [activeGalleryIdxById, setActiveGalleryIdxById] = useState({});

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
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_FAVORITES) || "[]");
            return Array.isArray(saved) ? saved : [];
        } catch {
            return [];
        }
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
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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

    // Tabs: "kunden" | "buchungen" | "makler"
    const [activeMainTab, setActiveMainTab] = useState("kunden");
    const [comparedIds, setComparedIds] = useState(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const raw = params.get("compare");
            if (!raw) return [];
            return raw
                .split(",")
                .map((id) => Number(id.trim()))
                .filter((id) => !Number.isNaN(id) && id > 0)
                .slice(0, 3);
        } catch {
            return [];
        }
    });
    const [showCompareView, setShowCompareView] = useState(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            return Boolean(params.get("compare"));
        } catch {
            return false;
        }
    });
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const compareSectionRef = useRef(null);

    const [financeInserat, setFinanceInserat] = useState(null);
    const [eigenmittelProzent, setEigenmittelProzent] = useState(20);
    const [bruttoEinkommen, setBruttoEinkommen] = useState(180000);

    const [metalCalcInserat, setMetalCalcInserat] = useState(null);
    const [metalService, setMetalService] = useState("Balkongeländer SIA 358");
    const [metalMaterial, setMetalMaterial] = useState("Stahl feuerverzinkt");
    const [metalMontage, setMetalMontage] = useState("Inkl. Montage vor Ort");
    const [metalLfm, setMetalLfm] = useState(12);
    const [metalOcrStatus, setMetalOcrStatus] = useState("");
    const [metalOcrLoading, setMetalOcrLoading] = useState(false);

    const [isFocused, setIsFocused] = useState(false);



    const handleOnFocus = () => {
        setIsFocused(true);
    };

    const handleBlur = () => {
        setIsFocused(false);
    };


    // Buchungs-State & Formular-State
    const [bookings, setBookings] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY_BOOKINGS);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {}
        return INITIAL_BOOKINGS;
    });
    const [bookingStatusFilter, setBookingStatusFilter] = useState("Alle");
    const [bookingInserat, setBookingInserat] = useState(null);
    const [bookingForm, setBookingForm] = useState({
        bookingType: "Besichtigung",
        customerName: "",
        email: "",
        phone: "",
        date: "",
        time: "10:00",
        notes: "",
        createLead: true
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
                id: 7001,
                name: "Verwaltung Vallemaggia SA",
                email: "verwaltung@mock.ch",
                phone: "+41 91 755 18 00",
                objektTitle: "Attico con terrazza panoramica",
                status: "In Prüfung",
                verantwortlich: "Makler Tessin",
                date: "12.10.2026",
                note: "Anfrage für Terrassen-Geländer & Kaufoption"
            }
        ];
    });

    // init.db via sql.js laden (mit Fallback-Schema)
    useEffect(() => {
        let cancelled = false;

        async function loadSqlMockUsers() {
            try {
                const SQL = await initSqlJs({
                    locateFile: (file) => `/${file}`
                });

                let db;
                let source = "init.db (public/init.db)";

                try {
                    const res = await fetch("/init.db");
                    if (res.ok) {
                        const buf = await res.arrayBuffer();
                        db = new SQL.Database(new Uint8Array(buf));
                        const checkUsers = queryRows(db, "SELECT * FROM users");
                        if (!checkUsers.length) {
                            db.run(FALLBACK_INIT_SQL);
                            source = "init.db Fallback-Schema";
                        }
                    } else {
                        db = new SQL.Database();
                        db.run(FALLBACK_INIT_SQL);
                        source = "init.db Fallback-Schema";
                    }
                } catch {
                    db = new SQL.Database();
                    db.run(FALLBACK_INIT_SQL);
                    source = "init.db Fallback-Schema";
                }

                const extracted = extractMockUsersFromSqlJs(db);
                const finalUsers = extracted.length > 0 ? extracted : getFallbackMockUsers();

                if (!cancelled) {
                    setMockUsers(finalUsers);
                    setDbSourceLabel(source);
                    try {
                        localStorage.setItem(STORAGE_KEY_MOCK_USERS, JSON.stringify(finalUsers));
                    } catch {}
                }
            } catch {
                if (!cancelled) {
                    const fallback = getFallbackMockUsers();
                    setMockUsers(fallback);
                    setDbSourceLabel("init.db Fallback-Schema");
                    try {
                        localStorage.setItem(STORAGE_KEY_MOCK_USERS, JSON.stringify(fallback));
                    } catch {}
                }
            }
        }

        loadSqlMockUsers();
        return () => {
            cancelled = true;
        };
    }, []);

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
            localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(bookings));
        } catch {}
    }, [bookings]);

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

    const unreadCount = notifications.filter((n) => n.unread).length;
    const draftCount = inserate.filter((item) => item.status === "Entwurf").length;

    const openInfoPopup = () => {
        setIsInfoPopupOpen(true);
        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    };

    const closeInfoPopup = () => setIsInfoPopupOpen(false);

    const handleSelectMockUser = (user) => {
        setActiveMockUser(user);
        pushNotification({
            title: "Konto gewechselt",
            text: `Aktives Profil: ${user.firmaOderName} (${user.kundenTyp})`,
            meta: user.email
        });
    };

    const toggleFavorite = (item) => {
        const exists = favoriteIds.includes(item.id);
        setFavoriteIds((prev) =>
            exists ? prev.filter((id) => id !== item.id) : [...prev, item.id]
        );
        pushNotification({
            title: exists ? "Aus Favoriten entfernt" : "Zu Favoriten hinzugefügt",
            text: `${item.title} (${item.ort})`
        });
    };

    const toggleCompare = (id) => {
        setComparedIds((prev) => {
            if (prev.includes(id)) {
                return prev.filter((x) => x !== id);
            }
            if (prev.length >= 3) {
                return [...prev.slice(1), id];
            }
            return [...prev, id];
        });
    };

    const handleRemoveCompare = (id) => {
        setComparedIds((prev) => prev.filter((x) => x !== id));
    };

    const handleClearCompare = () => {
        setComparedIds([]);
        setShowCompareView(false);
    };

    const handleOpenAndScrollToCompare = () => {
        setShowCompareView(true);
        setTimeout(() => {
            compareSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
    };

    const handleCopyCompareLink = async () => {
        const shareUrl = `${window.location.origin}${window.location.pathname}?compare=${comparedIds.join(",")}`;
        try {
            await navigator.clipboard.writeText(shareUrl);
            pushNotification({
                title: "Vergleichslink kopiert!",
                text: shareUrl
            });
        } catch {
            pushNotification({
                title: "Vergleichslink",
                text: shareUrl
            });
        }
    };

    const toggleStreetView = (id) => {
        setOpenStreetViewIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const setMapMode = (id, mode) => {
        setViewModeById((prev) => ({ ...prev, [id]: mode }));
    };

    const openInGoogleMaps = (ort) => {
        window.open(buildGoogleMapsLink(ort), "_blank", "noopener,noreferrer");
    };

    const openReviewPopup = (id) => {
        setActiveReviewInseratId(id);
        setReviewAuthor(activeMockUser?.firmaOderName || "");
        setReviewComment("");
        setReviewRating(5);
    };

    const closeReviewPopup = () => setActiveReviewInseratId(null);

    const handleAddReview = (e) => {
        e.preventDefault();
        if (!activeReviewInseratId) return;
        const author = reviewAuthor.trim() || "Anonym";
        const comment = reviewComment.trim();
        if (!comment) return;

        const newReview = {
            id: Date.now(),
            author,
            rating: reviewRating,
            comment,
            createdAt: new Date().toISOString().slice(0, 10)
        };

        setReviewsByInserat((prev) => {
            const existing = prev[activeReviewInseratId] || [];
            const nextList = [newReview, ...existing];
            const avg = Number(
                (nextList.reduce((acc, r) => acc + r.rating, 0) / nextList.length).toFixed(2)
            );
            setInserate((curr) =>
                curr.map((ins) =>
                    ins.id === activeReviewInseratId
                        ? { ...ins, rating: avg, votes: nextList.length }
                        : ins
                )
            );
            return {
                ...prev,
                [activeReviewInseratId]: nextList
            };
        });

        setReviewComment("");
        pushNotification({
            title: "Bewertung gespeichert",
            text: `${author}: ${reviewRating}/5 Sterne`
        });
    };

    const getRatingSummary = (inseratId) => {
        const list = reviewsByInserat[inseratId] || [];
        if (list.length === 0) return { avg: null, count: 0 };
        const sum = list.reduce((acc, r) => acc + Number(r.rating || 0), 0);
        return {
            avg: (sum / list.length).toFixed(1),
            count: list.length
        };
    };

    const handleRateInserat = (id, ratingData) => {
        setInserate((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                if (!ratingData) {
                    return { ...item, rating: 3.8, votes: 1 };
                }
                return {
                    ...item,
                    rating: ratingData.stars,
                    votes: Math.max(1, ratingData.votes || 1)
                };
            })
        );
    };

    const openExposePrintWindow = (item) => {
        const win = window.open("", "_blank", "width=820,height=680");
        if (!win) return;
        win.document.write(`
            <html>
                <head><title>Exposé – ${item.title}</title></head>
                <body style="font-family: Arial, sans-serif; padding: 28px; color: #111;">
                    <h1 style="color:#b91c1c;">Titocci Immobilien & Metalcostruzioni SAGL</h1>
                    <h2>${item.title}</h2>
                    <p><strong>Ort:</strong> ${item.ort}</p>
                    <p><strong>Kaufpreis:</strong> ${item.preis}</p>
                    <p><strong>Zimmer / Fläche:</strong> ${item.zimmer} • ${item.flaeche}</p>
                    <p><strong>Metallbau / SIA 358:</strong> ${item.metallbauNote || "Auf Anfrage"}</p>
                    <hr/>
                    <p style="font-size:12px; color:#555;">Erstellt über das Titocci Immobilien-Cockpit</p>
                </body>
            </html>
        `);
        win.document.close();
    };

    const handleDownloadExposePdf = (item) => {
        try {
            const doc = new jsPDF();
            const price = parseChfPrice(item.preis);
            const eigenmittel = price * 0.2;
            const hypothek = price - eigenmittel;

            doc.setFontSize(16);
            doc.setTextColor(185, 28, 28);
            doc.text("Titocci Immobilien & Metalcostruzioni SAGL", 14, 20);

            doc.setFontSize(13);
            doc.setTextColor(20, 20, 20);
            doc.text(String(item.title || "Immobilien-Exposé"), 14, 32);

            doc.setFontSize(10);
            doc.text(`Ort: ${item.ort || "-"}`, 14, 44);
            doc.text(`Kaufpreis: ${item.preis || "-"}`, 14, 51);
            doc.text(`Zimmer / Wohnfläche: ${item.zimmer || "-"} • ${item.flaeche || "-"}`, 14, 58);
            doc.text(`Eignung: ${item.personen || "-"}`, 14, 65);
            doc.text(`Status: ${item.status || "Aktiv"} | Zuständig: ${item.verantwortlich || "Leitung / Admin"}`, 14, 72);

            doc.setFontSize(11);
            doc.text("Metallbau & SIA 358 Hinweis:", 14, 86);
            doc.setFontSize(10);
            doc.text(doc.splitTextToSize(item.metallbauNote || "Geländer nach SIA 358 kalkuliert", 180), 14, 93);

            if (price > 0) {
                doc.setFontSize(11);
                doc.text("Finanzierungs-Richtwert (20% Eigenmittel):", 14, 112);
                doc.setFontSize(10);
                doc.text(`Eigenmittel: ${formatChf(eigenmittel)} | Hypothek (80%): ${formatChf(hypothek)}`, 14, 119);
            }

            const docs = Array.isArray(item.documents) ? item.documents : [];
            if (docs.length > 0) {
                doc.setFontSize(11);
                doc.text("Hinterlegte Unterlagen:", 14, 134);
                doc.setFontSize(9);
                docs.slice(0, 6).forEach((d, idx) => {
                    doc.text(`- [${d.category}] ${d.name}`, 14, 141 + idx * 6);
                });
            }

            const safeSlug = String(item.title || "expose")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/(^-|-$)/g, "");
            doc.save(`titocci-expose-${safeSlug || item.id}.pdf`);
            pushNotification({
                title: "PDF-Exposé erstellt",
                text: `${item.title} wurde als PDF heruntergeladen.`
            });
        } catch {
            openExposePrintWindow(item);
        }
    };

    const calculateMetalOfferPrice = () => {
        const baseRate =
            metalService === "Aussentreppe / Podest"
                ? 540
                : metalService === "Einfahrtstor & Sichtschutz"
                    ? 460
                    : 360;
        const matFactor =
            metalMaterial === "Chromstahl / Inox"
                ? 1.35
                : metalMaterial === "Stahl + Verbundglas"
                    ? 1.45
                    : 1.15;
        const montageFactor = metalMontage === "Inkl. Montage vor Ort" ? 1.2 : 1.0;
        return Math.round((Number(metalLfm) || 0) * baseRate * matFactor * montageFactor);
    };

    const handleMetalPlanOcrUpload = async (file) => {
        if (!file) return;
        setMetalOcrLoading(true);
        setMetalOcrStatus("");
        try {
            const result = await analyzeUploadedDocument(file, "metallbau");
            const d = result.data || {};
            if (d.metalService) setMetalService(d.metalService);
            if (d.metalMaterial) setMetalMaterial(d.metalMaterial);
            if (d.metalMontage) setMetalMontage(d.metalMontage);
            if (d.metalLfm) setMetalLfm(Number(d.metalLfm) || 12);
            setMetalOcrStatus(
                `Erkannt via ${result.source}: ${d.metalService || metalService}, ${d.metalLfm || metalLfm} lfm`
            );
        } catch (err) {
            setMetalOcrStatus(err?.message || "Plan-OCR fehlgeschlagen");
        } finally {
            setMetalOcrLoading(false);
        }
    };

    const handleSubmitMetalOfferLead = (e) => {
        e.preventDefault();
        if (!metalCalcInserat) return;
        const richtpreis = calculateMetalOfferPrice();
        handleAddLead({
            name: activeMockUser?.firmaOderName || "Interessent Metallbau",
            email: activeMockUser?.email || "anfrage@titocci-demo.ch",
            phone: "+41 91 000 00 00",
            objektTitle: `${metalCalcInserat.title} (${metalCalcInserat.ort})`,
            status: "Neu",
            verantwortlich: "Metallbau-Offerte",
            note: `${metalService} • ${metalMaterial} • ${metalLfm} lfm • ${metalMontage} (~${formatChf(richtpreis)})`
        });
        setMetalCalcInserat(null);
        setMetalOcrStatus("");
    };

    const handleSimulateIncomingInserat = () => {
        const template = DEMO_NEUE_INSERATE[demoIndex % DEMO_NEUE_INSERATE.length];
        setDemoIndex((prev) => prev + 1);
        handleCreateInserat({
            ...template,
            id: Date.now()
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

    const handleCreateInserat = (newItem) => {
        const gallery = Array.isArray(newItem.gallery) && newItem.gallery.length > 0
            ? newItem.gallery
            : [newItem.image || Locarno];
        const created = {
            ...newItem,
            id: newItem.id || Date.now(),
            image: newItem.image || gallery[0] || Locarno,
            gallery,
            documents: Array.isArray(newItem.documents) ? newItem.documents : [],
            status: newItem.status || "Aktiv",
            verantwortlich: newItem.verantwortlich || "Leitung / Admin"
        };
        setInserate((prev) => [created, ...prev]);
        pushNotification({
            title: "Neues Inserat erfasst",
            text: `${created.title} (${created.ort}) – ${created.preis}`
        });
    };

    const handleUpdateInserat = (id, patch) => {
        setInserate((prev) =>
            prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
        );
        pushNotification({
            title: "Inserat aktualisiert",
            text: `${patch.title || `Objekt #${id}`} wurde gespeichert.`
        });
    };

    const handleDeleteInserat = (id) => {
        const target = inserate.find((item) => item.id === id);
        setInserate((prev) => prev.filter((item) => item.id !== id));
        setComparedIds((prev) => prev.filter((cId) => cId !== id));
        setFavoriteIds((prev) => prev.filter((fId) => fId !== id));
        if (target) {
            pushNotification({
                title: "Inserat entfernt",
                text: `${target.title} wurde gelöscht.`
            });
        }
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

    const handleUpdateLeadStatus = (leadId, newStatus) => {
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
        );
    };

    const handleAddLead = (newLead) => {
        const leadWithId = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            status: "Neu",
            verantwortlich: "Leitung / Admin",
            date: new Date().toLocaleDateString("de-CH"),
            ...newLead
        };
        setLeads((prev) => [leadWithId, ...prev]);
        pushNotification({
            title: "Neuer Lead erfasst",
            text: `${leadWithId.name} (${leadWithId.objektTitle || "Allgemeine Anfrage"})`,
            meta: leadWithId.email || ""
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

    const handleImportBackup = (backup) => {
        if (Array.isArray(backup.inserate) && backup.inserate.length > 0) {
            setInserate(backup.inserate);
        }
        if (Array.isArray(backup.leads)) {
            setLeads(backup.leads);
        }
        pushNotification({
            title: "Backup wiederhergestellt",
            text: `${backup.inserate?.length || 0} Inserate und ${backup.leads?.length || 0} Leads geladen.`
        });
    };

    // Buchungs-Handler
    const openBookingModal = (inserat) => {
        const defaultDate = new Date(Date.now() + 3 * 86400000)
            .toISOString()
            .slice(0, 10);

        setBookingInserat(inserat);
        setBookingForm({
            bookingType: "Besichtigung",
            customerName: activeMockUser?.firmaOderName || "",
            email: activeMockUser?.email || "",
            phone: "",
            date: defaultDate,
            time: "10:00",
            notes: "",
            createLead: true
        });
    };

    const closeBookingModal = () => setBookingInserat(null);

    const handleCreateBooking = (e) => {
        e.preventDefault();
        if (!bookingInserat) return;
        if (!bookingForm.customerName.trim() || !bookingForm.email.trim() || !bookingForm.date) {
            pushNotification({
                title: "Angaben unvollständig",
                text: "Bitte Name, E-Mail und Wunschdatum ausfüllen."
            });
            return;
        }

        const createdBooking = {
            id: Date.now(),
            inseratId: bookingInserat.id,
            objektTitle: bookingInserat.title,
            ort: bookingInserat.ort,
            bookingType: bookingForm.bookingType,
            customerName: bookingForm.customerName.trim(),
            email: bookingForm.email.trim(),
            phone: bookingForm.phone.trim(),
            date: bookingForm.date,
            time: bookingForm.time,
            notes: bookingForm.notes.trim(),
            status: "Ausstehend",
            createdAt: new Date().toISOString().slice(0, 10)
        };

        setBookings((prev) => [createdBooking, ...prev]);

        if (bookingForm.createLead) {
            handleAddLead({
                name: createdBooking.customerName,
                email: createdBooking.email,
                phone: createdBooking.phone || "-",
                objektTitle: `${createdBooking.objektTitle} (${createdBooking.ort})`,
                status: createdBooking.bookingType === "Besichtigung" ? "Besichtigung" : "Neu",
                verantwortlich: bookingInserat.verantwortlich || "Makler Tessin",
                note: `Buchung (${createdBooking.bookingType}) am ${createdBooking.date} um ${createdBooking.time} Uhr. ${createdBooking.notes}`.trim()
            });
        }

        pushNotification({
            title: "Buchung erfasst!",
            text: `${createdBooking.bookingType} für "${createdBooking.objektTitle}" am ${createdBooking.date} (${createdBooking.time})`,
            meta: createdBooking.customerName
        });

        setBookingInserat(null);
    };

    const handleUpdateBookingStatus = (bookingId, newStatus) => {
        const target = bookings.find((b) => b.id === bookingId);
        setBookings((prev) =>
            prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b))
        );
        if (target) {
            pushNotification({
                title: `Buchung: ${newStatus}`,
                text: `${target.customerName} – ${target.objektTitle} (${target.date} ${target.time})`,
                meta: target.bookingType
            });
        }
    };

    const handleDeleteBooking = (bookingId) => {
        const target = bookings.find((b) => b.id === bookingId);
        setBookings((prev) => prev.filter((b) => b.id !== bookingId));
        if (target) {
            pushNotification({
                title: "Buchung gelöscht",
                text: `${target.objektTitle} (${target.date}) wurde entfernt.`
            });
        }
    };

    const visibleInserate = inserate
        .filter((item) => (activeMainTab === "makler" ? true : item.status === "Aktiv"))
        .filter((item) => (onlyFavorites ? favoriteIds.includes(item.id) : true))
        .filter((item) => {
            if (!filters.ortQuery.trim()) return true;
            const q = filters.ortQuery.trim().toLowerCase();
            return (
                String(item.title || "").toLowerCase().includes(q) ||
                String(item.ort || "").toLowerCase().includes(q)
            );
        })
        .filter((item) => {
            const minZ = parseFloat(filters.minZimmer);
            if (!minZ) return true;
            const z = parseFloat(String(item.zimmer || "").replace(",", "."));
            return z >= minZ;
        })
        .filter((item) => {
            const price = parseChfPrice(item.preis);
            const minP = parseChfPrice(filters.minPreis);
            const maxP = parseChfPrice(filters.maxPreis);
            if (minP && price < minP) return false;
            if (maxP && price > maxP) return false;
            return true;
        })
        .filter((item) => {
            if (!filters.metallFeature || filters.metallFeature === "alle") return true;
            return String(item.metallbauNote || "")
                .toLowerCase()
                .includes(filters.metallFeature.toLowerCase());
        })
        .sort((a, b) => {
            if (filters.sortierung === "preis_asc") return parseChfPrice(a.preis) - parseChfPrice(b.preis);
            if (filters.sortierung === "preis_desc") return parseChfPrice(b.preis) - parseChfPrice(a.preis);
            if (filters.sortierung === "flaeche_desc") return parseAreaSqm(b.flaeche) - parseAreaSqm(a.flaeche);
            return b.id - a.id;
        });

    const comparedItems = inserate.filter((item) => comparedIds.includes(item.id));
    const activeReviewInserat = inserate.find((item) => item.id === activeReviewInseratId);
    const activeReviewList = activeReviewInseratId
        ? reviewsByInserat[activeReviewInseratId] || []
        : [];

    const pendingBookingsCount = bookings.filter((b) => b.status === "Ausstehend").length;
    const filteredBookings =
        bookingStatusFilter === "Alle"
            ? bookings
            : bookings.filter((b) => b.status === bookingStatusFilter);

    const financePrice = financeInserat ? parseChfPrice(financeInserat.preis) : 0;
    const eigenmittelBetrag = (financePrice * eigenmittelProzent) / 100;
    const hypothekBetrag = Math.max(0, financePrice - eigenmittelBetrag);
    const kalkulatorischeKostenJahr = hypothekBetrag * 0.05 + financePrice * 0.01;
    const tragbarkeitProzent =
        bruttoEinkommen > 0 ? (kalkulatorischeKostenJahr / bruttoEinkommen) * 100 : 0;

    const stars = [1, 2, 3, 4, 5];

    return (
        <div className="immobilien-page inserate-page">
            {/* Kopfzeile: Titel, DB-Quelle, Mock-User & Cockpit-Tabs */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "20px" }}>
                <div>
                    <h1 style={{ margin: 0, color: "#fff" }}>
                        {lang === "it" ? "Annunci Immobiliari & Metallbau" : "Immobilien-Inserate & Metallbau"}
                    </h1>
                    <p style={{ margin: "4px 0 0", color: "#ccc", fontSize: "13px" }}>
                        DB-Quelle: {dbSourceLabel}
                        {activeMockUser ? ` • Aktiv: ${activeMockUser.firmaOderName}` : ""}
                    </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                    {mockUsers.map((u) => (
                        <button
                            key={u.id}
                            type="button"
                            onClick={() => handleSelectMockUser(u)}
                            style={{
                                padding: "6px 10px",
                                borderRadius: "6px",
                                border: activeMockUser?.id === u.id ? "1px solid #e62b2b" : "1px solid #333",
                                backgroundColor: activeMockUser?.id === u.id ? "#381414" : "#222",
                                color: activeMockUser?.id === u.id ? "#ff7b7b" : "#ccc",
                                fontSize: "12px",
                                cursor: "pointer"
                            }}
                        >
                            {u.firmaOderName}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={() => setActiveMainTab("buchungen")}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: activeMainTab === "buchungen" ? "1px solid #e62b2b" : "1px solid #444",
                            backgroundColor: activeMainTab === "buchungen" ? "#381414" : "#262626",
                            color: "#fff",
                            fontSize: "12px",
                            fontWeight: "bold",
                            cursor: "pointer"
                        }}
                    >
                        <CalendarCheck size={14} />
                        Buchungen ({bookings.length})
                        {pendingBookingsCount > 0 && (
                            <span style={{ color: "#fbbf24" }}>• {pendingBookingsCount} offen</span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveMainTab(activeMainTab === "makler" ? "kunden" : "makler")}
                        style={{
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: "1px solid #444",
                            backgroundColor: "#262626",
                            color: "#fff",
                            fontSize: "12px",
                            fontWeight: "bold",
                            cursor: "pointer"
                        }}
                    >
                        {activeMainTab === "makler" ? "Zur Kundenansicht" : "Zum Makler-Cockpit"}
                    </button>

                    <button
                        type="button"
                        onClick={openInfoPopup}
                        aria-label="Meldungen öffnen"
                        style={{
                            position: "relative",
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "1px solid #333",
                            backgroundColor: "#222",
                            color: "#fff",
                            cursor: "pointer"
                        }}
                    >
                        <Bell size={16} />
                        {unreadCount > 0 && (
                            <span style={{ marginLeft: "4px", fontSize: "11px", color: "#fbbf24" }}>
                                ({unreadCount})
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {notification && (
                <div
                    role="status"
                    style={{
                        backgroundColor: "#202020",
                        border: "1px solid #e62b2b",
                        borderRadius: "8px",
                        padding: "10px 14px",
                        marginBottom: "16px",
                        color: "#fff",
                        fontSize: "13px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                    }}
                >
                    <div>
                        <strong>{notification.title}:</strong> {notification.text}
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotification(null)}
                        aria-label="Schliessen"
                        style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            {activeMainTab === "makler" ? (
                <MaklerDashboard
                    inserate={inserate}
                    onUpdateStatus={handleUpdateStatus}
                    onCreateInserat={handleCreateInserat}
                    onUpdateInserat={handleUpdateInserat}
                    onDeleteInserat={handleDeleteInserat}
                    onRateInserat={handleRateInserat}
                    onAssignOwner={handleAssignOwner}
                    leads={leads}
                    onUpdateLeadStatus={handleUpdateLeadStatus}
                    onAddLead={handleAddLead}
                    onAssignLeadOwner={handleAssignLeadOwner}
                    onImportBackup={handleImportBackup}
                    lang={lang}
                />
            ) : activeMainTab === "buchungen" ? (
                <section className="bookings-manager-panel">
                    <div className="bookings-toolbar">
                        <div>
                            <h2>Buchungsverwaltung</h2>
                            <p>
                                Termine bestätigen, stornieren oder entfernen ({filteredBookings.length} Einträge)
                            </p>
                        </div>

                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                            <div className="filter-pills">
                                {["Alle", "Ausstehend", "Bestätigt", "Storniert"].map((statusOption) => (
                                    <button
                                        key={statusOption}
                                        type="button"
                                        className={
                                            bookingStatusFilter === statusOption
                                                ? "filter-pill active"
                                                : "filter-pill"
                                        }
                                        onClick={() => setBookingStatusFilter(statusOption)}
                                    >
                                        {statusOption}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => setActiveMainTab("kunden")}
                            >
                                Zur Kundenansicht
                            </button>
                        </div>
                    </div>

                    {filteredBookings.length === 0 ? (
                        <div className="empty-state">
                            Keine Buchungen für den Filter „{bookingStatusFilter}“ vorhanden.
                        </div>
                    ) : (
                        <div className="bookings-table-wrap">
                            <table className="bookings-table">
                                <thead>
                                <tr>
                                    <th>Datum &amp; Zeit</th>
                                    <th>Objekt</th>
                                    <th>Art</th>
                                    <th>Kunde / Kontakt</th>
                                    <th>Status</th>
                                    <th>Aktionen</th>
                                </tr>
                                </thead>
                                <tbody>
                                {filteredBookings.map((b) => (
                                    <tr key={b.id}>
                                        <td>
                                            <strong>{b.date}</strong>
                                            <div>
                                                <Clock size={13} /> {b.time} Uhr
                                            </div>
                                        </td>
                                        <td>
                                            <strong>{b.objektTitle}</strong>
                                            <div>{b.ort}</div>
                                            {b.notes && <small className="booking-note">{b.notes}</small>}
                                        </td>
                                        <td>{b.bookingType}</td>
                                        <td>
                                            <strong>{b.customerName}</strong>
                                            <div>{b.email}</div>
                                            {b.phone && <div>{b.phone}</div>}
                                        </td>
                                        <td>
                                            <span className={`status-badge status-${b.status.toLowerCase()}`}>
                                                {b.status}
                                            </span>
                                        </td>
                                        <td className="booking-actions-cell">
                                            {b.status !== "Bestätigt" && (
                                                <button
                                                    type="button"
                                                    className="btn-confirm"
                                                    onClick={() =>
                                                        handleUpdateBookingStatus(b.id, "Bestätigt")
                                                    }
                                                >
                                                    <CheckCircle2 size={15} /> Bestätigen
                                                </button>
                                            )}
                                            {b.status !== "Storniert" && (
                                                <button
                                                    type="button"
                                                    className="btn-cancel"
                                                    onClick={() =>
                                                        handleUpdateBookingStatus(b.id, "Storniert")
                                                    }
                                                >
                                                    <XCircle size={15} /> Stornieren
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className="btn-delete"
                                                onClick={() => handleDeleteBooking(b.id)}
                                                aria-label="Buchung löschen"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            ) : (
                <>
                    <ImmobilienFilterBar2
                        lang={lang}
                        filters={filters}
                        setFilters={setFilters}
                        onReset={() => setFilters(INITIAL_FILTERS)}
                        totalCount={visibleInserate.length}
                        onlyFavorites={onlyFavorites}
                        setOnlyFavorites={setOnlyFavorites}
                        favoritesCount={favoriteIds.length}
                        onSimulateIncoming={handleSimulateIncomingInserat}
                        draftCount={draftCount}
                    />

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                            gap: "18px",
                            marginTop: "20px"
                        }}
                    >
                        {visibleInserate.map((item) => {
                            const isFav = favoriteIds.includes(item.id);
                            const isCompared = comparedIds.includes(item.id);
                            const ratingInfo = getRatingSummary(item.id);
                            const mapUrls = buildMapEmbedUrls(item.ort);
                            const mapMode = viewModeById[item.id] || "street";
                            const isMapOpen = Boolean(openStreetViewIds[item.id]);
                            const gallery = Array.isArray(item.gallery) && item.gallery.length > 0
                                ? item.gallery
                                : item.image
                                    ? [item.image]
                                    : [];
                            const activeImgIdx = activeGalleryIdxById[item.id] || 0;
                            const activeImage = gallery[activeImgIdx] || item.image;
                            const itemDocs = Array.isArray(item.documents) ? item.documents : [];
                            const itemBookingsCount = bookings.filter(
                                (b) => b.inseratId === item.id && b.status !== "Storniert"
                            ).length;

                            return (
                                <div
                                    key={item.id}
                                    style={{
                                        backgroundColor: "#181818",
                                        border: "1px solid #2c2c2c",
                                        borderRadius: "12px",
                                        overflow: "hidden",
                                        color: "#fff"
                                    }}
                                >
                                    {activeImage && (
                                        <img
                                            src={activeImage}
                                            alt={item.title}
                                            style={{ width: "100%", height: "180px", objectFit: "cover" }}
                                        />
                                    )}

                                    <div style={{ padding: "14px" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "8px" }}>
                                            <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{item.title}</h3>
                                            <button
                                                type="button"
                                                onClick={() => toggleFavorite(item)}
                                                aria-label={isFav ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen"}
                                                style={{ background: "none", border: "none", color: isFav ? "#e62b2b" : "#888", cursor: "pointer" }}
                                            >
                                                <Heart size={18} fill={isFav ? "currentColor" : "none"} />
                                            </button>
                                        </div>

                                        <div style={{ fontSize: "12px", color: "#aaa", marginTop: "4px" }}>
                                            <MapPin size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
                                            {item.ort} • {item.zimmer} • {item.flaeche}
                                        </div>

                                        <div style={{ fontSize: "1.15rem", fontWeight: "bold", color: "#e62b2b", marginTop: "8px" }}>
                                            {item.preis}
                                        </div>

                                        {item.metallbauNote && (
                                            <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "6px" }}>
                                                {item.metallbauNote}
                                            </div>
                                        )}

                                        <div style={{ fontSize: "12px", color: "#fbbf24", marginTop: "6px" }}>
                                            {ratingInfo.avg ? `★ ${ratingInfo.avg} (${ratingInfo.count})` : "Noch keine Bewertungen"}
                                        </div>

                                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "12px" }}>
                                            <button
                                                type="button"
                                                onClick={() => toggleCompare(item.id)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: isCompared ? "1px solid #fbbf24" : "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: isCompared ? "#fbbf24" : "#ddd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Scale size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                {isCompared ? "Im Vergleich" : "Vergleichen"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setFinanceInserat(item)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: "#ddd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Calculator size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                Hypothek
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setMetalCalcInserat(item)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: "#ddd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Metallbau
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => openReviewPopup(item.id)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: "#ddd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <MessageSquarePlus size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                Bewerten
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => openExposePrintWindow(item)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: "#ddd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Exposé
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleDownloadExposePdf(item)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#222",
                                                    color: "#93c5fd",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <FileDown size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                PDF-Exposé
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => openBookingModal(item)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #e62b2b",
                                                    backgroundColor: "#381414",
                                                    color: "#ff8b8b",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Calendar size={12} style={{ display: "inline", marginRight: "4px"}} />
                                                Termin buchen{itemBookingsCount > 0 ? ` (${itemBookingsCount})` : ""}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => toggleStreetView(item.id)}
                                                style={{
                                                    padding: "5px 9px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #383838",
                                                    backgroundColor: "#dc940c",
                                                    color: "#ec9d0a",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                <Compass size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                Karte
                                            </button>
                                        </div>

                                        {gallery.length > 1 && (
                                            <div style={{ display: "flex", gap: "6px", marginTop: "10px", flexWrap: "wrap" }}>
                                                {gallery.map((gSrc, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() =>
                                                            setActiveGalleryIdxById((prev) => ({ ...prev, [item.id]: idx }))
                                                        }
                                                        style={{
                                                            padding: 0,
                                                            border: idx === activeImgIdx ? "2px solid #e62b2b" : "1px solid #333",
                                                            borderRadius: "4px",
                                                            overflow: "hidden",
                                                            cursor: "pointer",
                                                            background: "none"
                                                        }}
                                                    >
                                                        <img
                                                            src={gSrc}
                                                            alt={`${item.title} ${idx + 1}`}
                                                            style={{ width: "42px", height: "28px", objectFit: "cover", display: "block" }}
                                                        />
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {itemDocs.length > 0 && (
                                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "10px" }}>
                                                {itemDocs.map((doc) => (
                                                    <a
                                                        key={doc.id}
                                                        href={doc.dataUrl}
                                                        download={doc.name}
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "4px",
                                                            padding: "3px 8px",
                                                            borderRadius: "999px",
                                                            backgroundColor: "#222",
                                                            border: "1px solid #383838",
                                                            color: "#93c5fd",
                                                            fontSize: "11px",
                                                            textDecoration: "none"
                                                        }}
                                                    >
                                                        <FileText size={11} />
                                                        {doc.category}: {doc.name}
                                                    </a>
                                                ))}
                                            </div>
                                        )}

                                        {isMapOpen && (
                                            <div style={{ marginTop: "10px" }}>
                                                <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setMapMode(item.id, "street")}
                                                        style={{ fontSize: "11px", padding: "3px 7px", cursor: "pointer" }}
                                                    >
                                                        Satellit / Street
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setMapMode(item.id, "place")}
                                                        style={{ fontSize: "11px", padding: "3px 7px", cursor: "pointer" }}
                                                    >
                                                        Karte
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openInGoogleMaps(item.ort)}
                                                        style={{ fontSize: "11px", padding: "3px 7px", cursor: "pointer" }}
                                                    >
                                                        Maps <ArrowUpRight size={11} style={{ display: "inline" }} />
                                                    </button>
                                                </div>
                                                <iframe
                                                    title={`Karte ${item.title}`}
                                                    src={mapMode === "street" ? mapUrls.streetViewSrc : mapUrls.placeSrc}
                                                    width="100%"
                                                    height="180"
                                                    style={{ border: 0, borderRadius: "8px" }}
                                                    loading="lazy"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Objekt-Vergleich */}
                    {comparedIds.length > 0 && showCompareView && (
                        <div ref={compareSectionRef} style={{ marginTop: "24px" }}>
                            <KundenObjektVergleich
                                comparedItems={comparedItems}
                                items={comparedItems}
                                onRemove={handleRemoveCompare}
                                onClear={handleClearCompare}
                                onBookAppointment={openBookingModal}
                                lang={lang}
                            />
                        </div>
                    )}

                    {/* Sticky Objekt-Vergleichsleiste */}
                    {comparedIds.length > 0 && (
                        <div
                            aria-label="Sticky Objekt-Vergleichsleiste"
                            style={{
                                position: "sticky",
                                bottom: "16px",
                                zIndex: 40,
                                marginTop: "24px",
                                padding: "14px",
                                backgroundColor: "#1b1b1b",
                                border: "1px solid #333",
                                borderRadius: "10px",
                                color: "#fff",
                                boxShadow: "0 12px 30px rgba(0,0,0,0.45)"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                                <strong>Vergleich ({comparedIds.length}/3)</strong>
                                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        onClick={handleOpenAndScrollToCompare}
                                        style={{ padding: "6px 12px", borderRadius: "6px", border: "none", backgroundColor: "#e62b2b", color: "#fff", fontWeight: "bold", cursor: "pointer" }}
                                    >
                                        Jetzt vergleichen
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleCopyCompareLink}
                                        style={{ padding: "6px 12px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "#262626", color: "#fff", cursor: "pointer" }}
                                    >
                                        Vergleichslink kopieren
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleClearCompare}
                                        style={{ padding: "6px 12px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "#262626", color: "#ccc", cursor: "pointer" }}
                                    >
                                        Leeren
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Bewertungs-Modal */}
            {activeReviewInserat && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 999
                    }}
                >
                    <div style={{ backgroundColor: "#1a1a1a", padding: "20px", borderRadius: "10px", width: "100%", maxWidth: "460px", color: "#fff" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ margin: 0 }}>{activeReviewInserat.title}</h3>
                            <button type="button" onClick={closeReviewPopup} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleAddReview} style={{ marginTop: "12px", display: "grid", gap: "10px" }}>
                            <div>
                                {stars.map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => handleSelectRating(s)}
                                        style={{ background: "none", border: "none", color: reviewRating >= s ? "#fbbf24" : "#555", cursor: "pointer" }}
                                    >
                                        <Star size={18} fill="currentColor" />
                                    </button>
                                ))}
                            </div>
                            <input
                                type="text"
                                value={reviewAuthor}
                                onChange={(e) => setReviewAuthor(e.target.value)}
                                placeholder="Ihr Name"
                                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #333", backgroundColor: "#262626", color: "#fff" }}
                            />
                            <textarea
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder="Kommentar zum Objekt..."
                                rows={3}
                                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #333", backgroundColor: "#262626", color: "#fff" }}
                            />
                            <button type="submit" style={{ padding: "8px 14px", borderRadius: "6px", border: "none", backgroundColor: "#e62b2b", color: "#fff", fontWeight: "bold", cursor: "pointer" }}>
                                Bewertung speichern
                            </button>
                        </form>

                        <div style={{ marginTop: "14px", maxHeight: "160px", overflowY: "auto" }}>
                            {activeReviewList.map((r) => (
                                <div key={r.id} style={{ borderTop: "1px solid #2c2c2c", paddingTop: "8px", marginTop: "8px", fontSize: "12px" }}>
                                    <strong>{r.author}</strong> • ★ {r.rating}/5 ({r.createdAt})
                                    <div>{r.comment}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Hypotheken-Rechner Modal */}
            {financeInserat && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 999
                    }}
                >
                    <div style={{ backgroundColor: "#1a1a1a", padding: "20px", borderRadius: "10px", width: "100%", maxWidth: "440px", color: "#fff" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ margin: 0 }}>Tragbarkeit – {financeInserat.title}</h3>
                            <button type="button" onClick={() => setFinanceInserat(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{ marginTop: "12px", fontSize: "13px", display: "grid", gap: "8px" }}>
                            <div>Kaufpreis: <strong>{formatChf(financePrice)}</strong></div>
                            <label>
                                Eigenmittel ({eigenmittelProzent}%): {formatChf(eigenmittelBetrag)}
                                <input
                                    type="range"
                                    min={20}
                                    max={80}
                                    step={5}
                                    value={eigenmittelProzent}
                                    onChange={(e) => setEigenmittelProzent(Number(e.target.value))}
                                    style={{ width: "100%" }}
                                />
                            </label>
                            <div>Hypothek: <strong>{formatChf(hypothekBetrag)}</strong></div>
                            <label>
                                Bruttoeinkommen / Jahr (CHF):
                                <input
                                    type="number"
                                    value={bruttoEinkommen}
                                    onChange={(e) => setBruttoEinkommen(Number(e.target.value) || 0)}
                                    style={{ width: "100%", padding: "6px", marginTop: "4px", backgroundColor: "#262626", color: "#fff", border: "1px solid #333", borderRadius: "6px" }}
                                />
                            </label>
                            <div>Kalk. Kosten / Jahr: <strong>{formatChf(kalkulatorischeKostenJahr)}</strong></div>
                            <div>
                                Tragbarkeit (Richtwert maximal 33.3%):{" "}
                                <strong style={{ color: tragbarkeitProzent <= 33.3 ? "#4ade80" : "#f87171" }}>
                                    {tragbarkeitProzent.toFixed(1)}%
                                </strong>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Metallbau-Richtofferte Modal inkl. Bauplan-/Ausschreibungs-OCR */}
            {metalCalcInserat && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 999
                    }}
                >
                    <div style={{ backgroundColor: "#1a1a1a", padding: "20px", borderRadius: "10px", width: "100%", maxWidth: "460px", color: "#fff" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ margin: 0 }}>Metallbau – {metalCalcInserat.title}</h3>
                            <button type="button" onClick={() => setMetalCalcInserat(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
                        </div>

                        <div
                            style={{
                                marginTop: "12px",
                                padding: "10px",
                                borderRadius: "8px",
                                border: "1px dashed #6366f1",
                                backgroundColor: "#1e1b2e",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: "8px",
                                flexWrap: "wrap"
                            }}
                        >
                            <span style={{ fontSize: "12px", color: "#c7d2fe" }}>
                                <Sparkles size={13} style={{ display: "inline", marginRight: "4px" }} />
                                Bauplan / Ausschreibung per OCR auslesen
                            </span>
                            <label
                                style={{
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    backgroundColor: "#4f46e5",
                                    color: "#fff",
                                    fontSize: "11px",
                                    fontWeight: "bold",
                                    cursor: "pointer"
                                }}
                            >
                                {metalOcrLoading ? "Analysiere..." : "PDF / Plan laden"}
                                <input
                                    type="file"
                                    accept=".pdf,.txt,.png,.jpg,.jpeg"
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleMetalPlanOcrUpload(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                />
                            </label>
                            {metalOcrStatus && (
                                <div style={{ width: "100%", fontSize: "11px", color: "#4ade80" }}>
                                    {metalOcrStatus}
                                </div>
                            )}
                        </div>

                        <form onSubmit={handleSubmitMetalOfferLead} style={{ marginTop: "12px", display: "grid", gap: "10px", fontSize: "13px" }}>
                            <label>
                                Leistung
                                <select value={metalService} onChange={(e) => setMetalService(e.target.value)} style={{ width: "100%", padding: "6px", marginTop: "4px", backgroundColor: "#262626", color: "#fff", border: "1px solid #333", borderRadius: "6px" }}>
                                    <option value="Balkongeländer SIA 358">Balkongeländer SIA 358</option>
                                    <option value="Aussentreppe / Podest">Aussentreppe / Podest</option>
                                    <option value="Einfahrtstor & Sichtschutz">Einfahrtstor & Sichtschutz</option>
                                </select>
                            </label>
                            <label>
                                Material
                                <select value={metalMaterial} onChange={(e) => setMetalMaterial(e.target.value)} style={{ width: "100%", padding: "6px", marginTop: "4px", backgroundColor: "#262626", color: "#fff", border: "1px solid #333", borderRadius: "6px" }}>
                                    <option value="Stahl feuerverzinkt">Stahl feuerverzinkt</option>
                                    <option value="Chromstahl / Inox">Chromstahl / Inox</option>
                                    <option value="Stahl + Verbundglas">Stahl + Verbundglas</option>
                                </select>
                            </label>
                            <label>
                                Laufmeter (lfm)
                                <input
                                    type="number"
                                    min={1}
                                    value={metalLfm}
                                    onChange={(e) => setMetalLfm(Number(e.target.value) || 0)}
                                    style={{ width: "100%", padding: "6px", marginTop: "4px", backgroundColor: "#262626", color: "#fff", border: "1px solid #333", borderRadius: "6px" }}
                                />
                            </label>
                            <label>
                                Montage
                                <select value={metalMontage} onChange={(e) => setMetalMontage(e.target.value)} style={{ width: "100%", padding: "6px", marginTop: "4px", backgroundColor: "#262626", color: "#fff", border: "1px solid #333", borderRadius: "6px" }}>
                                    <option value="Inkl. Montage vor Ort">Inkl. Montage vor Ort</option>
                                    <option value="Nur Lieferung ab Werk">Nur Lieferung ab Werk</option>
                                </select>
                            </label>
                            <div>Richtpreis: <strong>{formatChf(calculateMetalOfferPrice())}</strong></div>
                            <button type="submit" style={{ padding: "8px 14px", borderRadius: "6px", border: "none", backgroundColor: "#e62b2b", color: "#fff", fontWeight: "bold", cursor: "pointer" }}>
                                Als Lead speichern
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Buchungs-Modal */}
            {bookingInserat && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-card">
                        <div className="modal-header">
                            <div>
                                <h3>Termin buchen</h3>
                                <p>
                                    {bookingInserat.title} ({bookingInserat.ort})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeBookingModal}
                                aria-label="Modal schliessen"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateBooking} className="booking-form">
                            <label>
                                Buchungsart
                                <select
                                    value={bookingForm.bookingType}
                                    onChange={(e) =>
                                        setBookingForm((prev) => ({
                                            ...prev,
                                            bookingType: e.target.value
                                        }))
                                    }
                                >
                                    <option value="Besichtigung">Besichtigung vor Ort</option>
                                    <option value="Beratung">Immobilien- &amp; Finanzierungsberatung</option>
                                    <option value="Metallbau-Termin">Metallbau / SIA-358-Termin</option>
                                </select>
                            </label>

                            <div className="form-row-2">
                                <label>
                                    Name / Firma *
                                    <input
                                        type="text"
                                        required
                                        value={bookingForm.customerName}
                                        onChange={(e) =>
                                            setBookingForm((prev) => ({
                                                ...prev,
                                                customerName: e.target.value
                                            }))
                                        }
                                        placeholder="z. B. Marco Conti"
                                    />
                                </label>

                                <label>
                                    E-Mail *
                                    <input
                                        type="email"
                                        required
                                        value={bookingForm.email}
                                        onFocus={handleOnFocus}
                                        onBlur={handleBlur}
                                        onChange={(e) =>
                                            setBookingForm((prev) => ({
                                                ...prev,
                                                email: e.target.value
                                            }))
                                        }
                                        placeholder="name@beispiel.ch"
                                    />
                                </label>
                            </div>

                            <div className="form-row-3">
                                <label>
                                    Telefon
                                    <input
                                        type="tel"
                                        value={bookingForm.phone}
                                        onFocus={handleOnFocus}
                                        onBlur={handleBlur}
                                        onChange={(e) =>
                                            setBookingForm((prev) => ({
                                                ...prev,
                                                phone: e.target.value
                                            }))
                                        }
                                        placeholder="+41 79 000 00 00"
                                    />
                                </label>

                                <label>
                                    Wunschdatum *
                                    <input
                                        type="date"
                                        required
                                        value={bookingForm.date}
                                        onChange={(e) =>
                                            setBookingForm((prev) => ({
                                                ...prev,
                                                date: e.target.value
                                            }))
                                        }
                                    />
                                </label>

                                <label>
                                    Uhrzeit
                                    <input
                                        type="time"
                                        value={bookingForm.time}
                                        onChange={(e) =>
                                            setBookingForm((prev) => ({
                                                ...prev,
                                                time: e.target.value
                                            }))
                                        }
                                    />
                                </label>
                            </div>

                            <label>
                                Notiz / Fragen
                                <textarea
                                    rows={3}
                                    value={bookingForm.notes}
                                    onChange={(e) =>
                                        setBookingForm((prev) => ({
                                            ...prev,
                                            notes: e.target.value
                                        }))
                                    }
                                    placeholder="Wünsche zur Besichtigung, Geländer oder Unterlagen..."
                                />
                            </label>

                            <label className="checkbox-inline">
                                <input
                                    type="checkbox"
                                    checked={bookingForm.createLead}
                                    onChange={(e) =>
                                        setBookingForm((prev) => ({
                                            ...prev,
                                            createLead: e.target.checked
                                        }))
                                    }
                                />
                                Buchung gleichzeitig als Lead im Makler-System erfassen
                            </label>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={closeBookingModal}
                                >
                                    Abbrechen
                                </button>
                                <button type="submit" className="btn-primary">
                                    Buchung verbindlich eintragen
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Benachrichtigungs-Modal */}
            {isInfoPopupOpen && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 999
                    }}
                >
                    <div style={{ backgroundColor: "#1a1a1a", padding: "20px", borderRadius: "10px", width: "100%", maxWidth: "460px", color: "#fff" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ margin: 0 }}>Meldungen ({notifications.length})</h3>
                            <button type="button" onClick={closeInfoPopup} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
                        </div>
                        <div style={{ marginTop: "12px", maxHeight: "280px", overflowY: "auto", display: "grid", gap: "8px" }}>
                            {notifications.map((n) => (
                                <div key={n.id} style={{ padding: "10px", backgroundColor: "#222", borderRadius: "6px", fontSize: "12px" }}>
                                    <strong>{n.title}</strong> ({n.createdAt})
                                    <div>{n.text}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
