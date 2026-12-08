import React, { useState, useEffect, useRef } from "react";
import initSqlJs from "sql.js";
import sqlWasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { jsPDF } from "jspdf";
import { createEvents } from "ics";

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
    const handleOnFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);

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

    useEffect(() => {
        let cancelled = false;

        async function loadSqlMockUsers() {
            try {
                const SQL = await initSqlJs({
                    locateFile: () => sqlWasmUrl
                });

                let db;
                let source = "init.db (Bundled WASM)";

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
            if (prev.includes(id)) return prev.filter((x) => x !== id);
            if (prev.length >= 3) return [...prev.slice(1), id];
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
            pushNotification({ title: "Vergleichslink kopiert!", text: shareUrl });
        } catch {
            pushNotification({ title: "Vergleichslink", text: shareUrl });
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

    const handleAddLead = (leadData) => {
        const newLead = {
            id: Date.now(),
            name: leadData.name || "Interessent",
            email: leadData.email || "",
            phone: leadData.phone || "",
            objektTitle: leadData.objektTitle || "Allgemein",
            status: leadData.status || "Neu",
            verantwortlich: leadData.verantwortlich || "Makler Tessin",
            date: new Date().toLocaleDateString("de-CH"),
            note: leadData.note || ""
        };
        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Neue Anfrage erfasst",
            text: `${newLead.name} – ${newLead.objektTitle}`
        });
    };

    const handleCreateBookingSubmit = (e) => {
        e.preventDefault();
        if (!bookingForm.date) {
            pushNotification({
                title: "Datum fehlt",
                text: "Bitte ein Wunschdatum für den Termin wählen."
            });
            return;
        }

        const newBooking = {
            id: Date.now(),
            inseratId: bookingInserat?.id || null,
            objektTitle: bookingInserat?.title || "Allgemeine Anfrage",
            ort: bookingInserat?.ort || "Tessin TI",
            bookingType: bookingForm.bookingType,
            customerName: bookingForm.customerName.trim() || activeMockUser?.firmaOderName || "Kunde",
            email: bookingForm.email.trim() || activeMockUser?.email || "",
            phone: bookingForm.phone.trim() || "",
            date: bookingForm.date,
            time: bookingForm.time || "10:00",
            notes: bookingForm.notes.trim() || "",
            status: "Ausstehend",
            createdAt: new Date().toISOString().slice(0, 10)
        };

        setBookings((prev) => [newBooking, ...prev]);

        if (bookingForm.createLead) {
            handleAddLead({
                name: newBooking.customerName,
                email: newBooking.email,
                phone: newBooking.phone,
                objektTitle: `${newBooking.objektTitle} (${newBooking.ort})`,
                status: "Neu",
                verantwortlich: "Makler Tessin",
                note: `${newBooking.bookingType} am ${newBooking.date} um ${newBooking.time}${newBooking.notes ? ` – ${newBooking.notes}` : ""}`
            });
        }

        pushNotification({
            title: "Termin gespeichert",
            text: `${newBooking.bookingType} am ${newBooking.date} (${newBooking.time}) für ${newBooking.objektTitle}.`
        });

        setBookingInserat(null);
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
            return { ...prev, [activeReviewInseratId]: nextList };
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
        return { avg: (sum / list.length).toFixed(1), count: list.length };
    };

    const handleRateInserat = (id, ratingData) => {
        setInserate((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                if (!ratingData) return { ...item, rating: 3.8, votes: 1 };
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

    const handleDownload = (eventsList = []) => {
        if (!Array.isArray(eventsList) || eventsList.length === 0) {
            pushNotification({
                title: "Kalender-Export",
                text: "Keine Termine für den .ics-Export vorhanden."
            });
            return;
        }

        createEvents(eventsList, (error, value) => {
            if (error || !value) {
                console.error("Fehler beim Erstellen der ICS-Datei:", error);
                pushNotification({
                    title: "ICS-Export fehlgeschlagen",
                    text: "Der Kalender-Eintrag konnte nicht erzeugt werden."
                });
                return;
            }

            const blob = new Blob([value], { type: "text/calendar;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "kalender-export.ics");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        });
    };

    const buildIcsEventFromBooking = (booking) => {
        const [year = 2026, month = 12, day = 14] = String(booking.date || "2026-12-14")
            .split("-")
            .map(Number);
        const [hour = 10, minute = 0] = String(booking.time || "10:00")
            .split(":")
            .map(Number);

        return {
            start: [year, month, day, hour, minute],
            duration: { hours: 1 },
            title: `${booking.bookingType || "Termin"} – ${booking.objektTitle || "Immobilie"}`,
            location: booking.ort || "Tessin, Schweiz",
            description: [
                booking.notes ? `Notizen: ${booking.notes}` : "",
                booking.customerName ? `Kunde: ${booking.customerName}` : "",
                booking.phone ? `Telefon: ${booking.phone}` : "",
                booking.email ? `E-Mail: ${booking.email}` : ""
            ]
                .filter(Boolean)
                .join(" | ")
        };
    };

    const handleExportBookingIcs = (booking) => {
        if (!booking) return;
        handleDownload([buildIcsEventFromBooking(booking)]);
    };

    const handleExportAllBookingsIcs = (list = bookings) => {
        const validEvents = (Array.isArray(list) ? list : [])
            .filter((b) => b && b.date)
            .map(buildIcsEventFromBooking);
        handleDownload(validEvents);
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
        const gallery =
            Array.isArray(newItem.gallery) && newItem.gallery.length > 0
                ? newItem.gallery
                : [newItem.image || Locarno];
        const created = {
            ...newItem,
            id: newItem.id || Date.now(),
            image: gallery[0],
            gallery,
            documents: Array.isArray(newItem.documents) ? newItem.documents : []
        };
        setInserate((prev) => [created, ...prev]);
        pushNotification({
            title: "Neues Inserat erfasst",
            text: `${created.title} (${created.ort})`
        });
    };

    const handleSimulateIncomingInserat = () => {
        const template = DEMO_NEUE_INSERATE[demoIndex % DEMO_NEUE_INSERATE.length];
        setDemoIndex((prev) => prev + 1);
        handleCreateInserat({ ...template, id: Date.now() });
    };

    const visibleInserate = inserate.filter((item) => {
        if (onlyFavorites && !favoriteIds.includes(item.id)) return false;
        if (filters.ortQuery && !String(item.ort || "").toLowerCase().includes(filters.ortQuery.toLowerCase())) {
            return false;
        }
        const price = parseChfPrice(item.preis);
        if (filters.minPreis && price < Number(filters.minPreis)) return false;
        if (filters.maxPreis && price > Number(filters.maxPreis)) return false;
        return true;
    });

    const filteredBookings = bookings.filter((b) =>
        bookingStatusFilter === "Alle" ? true : b.status === bookingStatusFilter
    );

    return (
        <div className="imobilia-page" data-lang={lang}>
            <header className="imobilia-header">
                <div>
                    <h1>Titocci Immobilien & Metalcostruzioni SAGL</h1>
                    <small>{dbSourceLabel}</small>
                </div>
                <div className="imobilia-header-actions">
                    <button type="button" onClick={() => setActiveMainTab("kunden")}>
                        Inserate ({visibleInserate.length})
                    </button>
                    <button type="button" onClick={() => setActiveMainTab("buchungen")}>
                        <CalendarCheck size={16} /> Termine ({bookings.length})
                    </button>
                    <button type="button" onClick={() => setActiveMainTab("makler")}>
                        Makler ({draftCount} Entwürfe)
                    </button>
                    <button type="button" onClick={openInfoPopup} aria-label="Benachrichtigungen">
                        <Bell size={16} /> {unreadCount > 0 ? `(${unreadCount})` : ""}
                    </button>
                </div>
            </header>

            {notification && (
                <div className="imobilia-toast">
                    <strong>{notification.title}</strong> — {notification.text}
                </div>
            )}

            {activeMainTab === "kunden" && (
                <section>
                    <ImmobilienFilterBar2
                        filters={filters}
                        onChange={setFilters}
                        onlyFavorites={onlyFavorites}
                        onToggleFavorites={() => setOnlyFavorites((v) => !v)}
                        onSimulateIncoming={handleSimulateIncomingInserat}
                        mockUsers={mockUsers}
                        activeMockUser={activeMockUser}
                        onSelectMockUser={handleSelectMockUser}
                    />

                    <div className="inserate-grid">
                        {visibleInserate.map((item) => {
                            const isFav = favoriteIds.includes(item.id);
                            const isCompared = comparedIds.includes(item.id);
                            const ratingInfo = getRatingSummary(item.id);
                            const mapUrls = buildMapEmbedUrls(item.ort);
                            const showMap = Boolean(openStreetViewIds[item.id]);
                            const mode = viewModeById[item.id] || "place";

                            return (
                                <article key={item.id} className="inserat-card">
                                    <img src={item.image} alt={item.title} />
                                    <h3>{item.title}</h3>
                                    <p>
                                        <MapPin size={14} /> {item.ort} • <strong>{item.preis}</strong>
                                    </p>
                                    <p>{item.zimmer} • {item.flaeche} • {item.personen}</p>
                                    <p className="metallbau-note">{item.metallbauNote}</p>

                                    <div className="card-actions">
                                        <button type="button" onClick={() => toggleFavorite(item)}>
                                            <Heart size={15} fill={isFav ? "currentColor" : "none"} />
                                            {isFav ? "Favorit" : "Merken"}
                                        </button>
                                        <button type="button" onClick={() => toggleCompare(item.id)}>
                                            <Scale size={15} /> {isCompared ? "Im Vergleich" : "Vergleichen"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setBookingInserat(item);
                                                setBookingForm((prev) => ({
                                                    ...prev,
                                                    customerName: activeMockUser?.firmaOderName || "",
                                                    email: activeMockUser?.email || ""
                                                }));
                                            }}
                                        >
                                            <Calendar size={15} /> Termin
                                        </button>
                                        <button type="button" onClick={() => handleDownloadExposePdf(item)}>
                                            <FileDown size={15} /> PDF
                                        </button>
                                        <button type="button" onClick={() => openReviewPopup(item.id)}>
                                            <Star size={15} />{" "}
                                            {ratingInfo.avg ? `${ratingInfo.avg} (${ratingInfo.count})` : "Bewerten"}
                                        </button>
                                        <button type="button" onClick={() => toggleStreetView(item.id)}>
                                            <Compass size={15} /> Karte
                                        </button>
                                        <button type="button" onClick={() => openInGoogleMaps(item.ort)}>
                                            <ArrowUpRight size={15} /> Maps
                                        </button>
                                    </div>

                                    {showMap && (
                                        <div className="map-panel">
                                            <div>
                                                <button type="button" onClick={() => setMapMode(item.id, "place")}>
                                                    Karte
                                                </button>
                                                <button type="button" onClick={() => setMapMode(item.id, "satellite")}>
                                                    Satellit
                                                </button>
                                            </div>
                                            <iframe
                                                title={`Karte ${item.title}`}
                                                src={mode === "satellite" ? mapUrls.streetViewSrc : mapUrls.placeSrc}
                                                width="100%"
                                                height="220"
                                                loading="lazy"
                                                referrerPolicy="no-referrer-when-downgrade"
                                            />
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>

                    {comparedIds.length > 0 && (
                        <div ref={compareSectionRef}>
                            <KundenObjektVergleich
                                items={inserate.filter((i) => comparedIds.includes(i.id))}
                                showCompareView={showCompareView}
                                onOpenCompare={handleOpenAndScrollToCompare}
                                onRemove={handleRemoveCompare}
                                onClear={handleClearCompare}
                                onCopyLink={handleCopyCompareLink}
                                parsePrice={parseChfPrice}
                                parseArea={parseAreaSqm}
                                formatPrice={formatChf}
                            />
                        </div>
                    )}
                </section>
            )}

            {activeMainTab === "buchungen" && (
                <section className="buchungen-section">
                    <div className="buchungen-toolbar">
                        <h2>Termine & Besichtigungen</h2>
                        <button
                            type="button"
                            onClick={() => handleExportAllBookingsIcs(filteredBookings)}
                        >
                            <CalendarCheck size={16} /> Alle Termine (.ics)
                        </button>
                    </div>

                    <div className="status-filters">
                        {["Alle", "Ausstehend", "Bestätigt"].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setBookingStatusFilter(st)}
                            >
                                {st}
                            </button>
                        ))}
                    </div>

                    <ul className="bookings-list">
                        {filteredBookings.map((b) => (
                            <li key={b.id} className="booking-item">
                                <div>
                                    <strong>{b.bookingType}</strong> – {b.objektTitle} ({b.ort})
                                    <div>
                                        <Calendar size={14} /> {b.date} <Clock size={14} /> {b.time} • {b.customerName}
                                    </div>
                                    {b.notes && <p>{b.notes}</p>}
                                </div>
                                <div>
                                    <span>{b.status}</span>
                                    <button type="button" onClick={() => handleExportBookingIcs(b)}>
                                        <FileText size={15} /> .ics
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {activeMainTab === "makler" && (
                <MaklerDashboard
                    inserate={inserate}
                    leads={leads}
                    bookings={bookings}
                    onUpdateStatus={handleUpdateStatus}
                    onCreateInserat={handleCreateInserat}
                    onAddLead={handleAddLead}
                />
            )}

            {bookingInserat && (
                <div className="modal-backdrop">
                    <form className="modal-card" onSubmit={handleCreateBookingSubmit}>
                        <div className="modal-header">
                            <h3>Termin anfragen – {bookingInserat.title}</h3>
                            <button type="button" onClick={() => setBookingInserat(null)}>
                                <X size={18} />
                            </button>
                        </div>

                        <label>
                            Terminart
                            <select
                                value={bookingForm.bookingType}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, bookingType: e.target.value }))
                                }
                            >
                                <option value="Besichtigung">Besichtigung</option>
                                <option value="Metallbau-Termin">Metallbau-Termin</option>
                                <option value="Beratung">Beratung</option>
                            </select>
                        </label>

                        <label>
                            Name / Firma
                            <input
                                type="text"
                                required
                                value={bookingForm.customerName}
                                onFocus={handleOnFocus}
                                onBlur={handleBlur}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, customerName: e.target.value }))
                                }
                            />
                        </label>

                        <label>
                            E-Mail
                            <input
                                type="email"
                                required
                                value={bookingForm.email}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, email: e.target.value }))
                                }
                            />
                        </label>

                        <label>
                            Datum
                            <input
                                type="date"
                                required
                                value={bookingForm.date}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, date: e.target.value }))
                                }
                            />
                        </label>

                        <label>
                            Uhrzeit
                            <input
                                type="time"
                                value={bookingForm.time}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, time: e.target.value }))
                                }
                            />
                        </label>

                        <label>
                            Notizen
                            <textarea
                                value={bookingForm.notes}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, notes: e.target.value }))
                                }
                            />
                        </label>

                        <label className="checkbox-row">
                            <input
                                type="checkbox"
                                checked={bookingForm.createLead}
                                onChange={(e) =>
                                    setBookingForm((prev) => ({ ...prev, createLead: e.target.checked }))
                                }
                            />
                            Als Lead im Makler-Dashboard erfassen
                        </label>

                        <div className="modal-actions">
                            <button type="submit">
                                <Sparkles size={15} /> Termin speichern
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    handleExportBookingIcs({
                                        ...bookingForm,
                                        objektTitle: bookingInserat.title,
                                        ort: bookingInserat.ort
                                    })
                                }
                            >
                                <Calendar size={15} /> Als .ics laden
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeReviewInseratId && (
                <div className="modal-backdrop">
                    <form className="modal-card" onSubmit={handleAddReview}>
                        <div className="modal-header">
                            <h3>Bewertung abgeben</h3>
                            <button type="button" onClick={closeReviewPopup}>
                                <X size={18} />
                            </button>
                        </div>

                        <label>
                            Name
                            <input
                                type="text"
                                value={reviewAuthor}
                                onChange={(e) => setReviewAuthor(e.target.value)}
                            />
                        </label>

                        <label>
                            Bewertung (1–5)
                            <select
                                value={reviewRating}
                                onChange={(e) => handleSelectRating(Number(e.target.value))}
                            >
                                {[5, 4, 3, 2, 1].map((n) => (
                                    <option key={n} value={n}>
                                        {n} {n === 1 ? "Stern" : "Sterne"}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Kommentar
                            <textarea
                                required
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                            />
                        </label>

                        <button type="submit">Bewertung speichern</button>
                    </form>
                </div>
            )}

            {isInfoPopupOpen && (
                <div className="modal-backdrop">
                    <div className="modal-card">
                        <div className="modal-header">
                            <h3>Mitteilungen</h3>
                            <button type="button" onClick={closeInfoPopup}>
                                <X size={18} />
                            </button>
                        </div>
                        <ul>
                            {notifications.map((n) => (
                                <li key={n.id}>
                                    <strong>{n.title}</strong> ({n.createdAt})
                                    <p>{n.text}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </div>
    );
}