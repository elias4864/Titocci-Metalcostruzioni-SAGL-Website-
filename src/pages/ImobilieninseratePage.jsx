import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import initSqlJs from "sql.js";
import "../Styles/ImobiliaInserate.css";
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
import KundenObjektVergleich from "../components/KundenObjektVergleich.jsx";
import MaklerDashboard from "../components/MaklerDashboard.jsx";
import ImmobilienFilterBar2 from "../components/ImmobilienFilterBar.jsx";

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

const parseChfPrice = (priceStr) =>
    parseInt(String(priceStr || "").replace(/[^0-9]/g, ""), 10) || 0;

const parseAreaSqm = (areaStr) =>
    parseFloat(String(areaStr || "").replace(/[^0-9.]/g, "")) || 0;

const formatChf = (amount) =>
    `${Math.round(amount).toLocaleString("de-CH")} CHF`;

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
    const stars = [1, 2, 3, 4, 5];

    const handleSelectRating = (value) => {
        setReviewRating(value);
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

    const [financeInserat, setFinanceInserat] = useState(null);
    const [eigenmittelProzent, setEigenmittelProzent] = useState(20);
    const [bruttoEinkommen, setBruttoEinkommen] = useState(180000);

    const [metalCalcInserat, setMetalCalcInserat] = useState(null);
    const [metalService, setMetalService] = useState("Balkongeländer SIA 358");
    const [metalMaterial, setMetalMaterial] = useState("Stahl feuerverzinkt");
    const [metalMontage, setMetalMontage] = useState("Inkl. Montage vor Ort");
    const [metalLfm, setMetalLfm] = useState(12);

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
    }, [inserate]);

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

    const openExposePrintWindow = (item) => {
        const win = window.open("", "_blank", "width=820,height=900");
        if (!win) {
            pushNotification({
                title: "Pop-up blockiert",
                text: "Bitte Pop-ups erlauben, um das Exposé / PDF zu öffnen."
            });
            return;
        }

        const safeImage = item.image
            ? `<img id="expose-img" src="${item.image}" alt="${item.title}" style="width:100%;max-height:340px;object-fit:cover;border-radius:10px;margin-bottom:20px;" />`
            : "";

        win.document.write(`
            <!DOCTYPE html>
            <html lang="${lang || "de"}">
            <head>
                <meta charset="UTF-8" />
                <title>Exposé – ${item.title}</title>
                <style>
                    body { font-family: system-ui, sans-serif; color: #1a1a1a; padding: 36px; line-height: 1.5; }
                    .brand { color: #e62b2b; font-weight: 800; letter-spacing: 1px; font-size: 14px; }
                    h1 { margin: 8px 0 4px; font-size: 26px; }
                    .meta { color: #555; margin-bottom: 20px; }
                    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
                    .box { border: 1px solid #ddd; border-radius: 8px; padding: 12px; }
                    .box small { display: block; color: #666; font-size: 11px; text-transform: uppercase; }
                    .box strong { font-size: 16px; }
                    .metal { background: #fdf3f3; border-left: 4px solid #e62b2b; padding: 14px; border-radius: 6px; }
                    .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
                </style>
            </head>
            <body>
                <div class="brand">TITOCCI METALCOSTRUZIONI SAGL • IMMOBILIEN EXPOSÉ</div>
                <h1>${item.title}</h1>
                <div class="meta">${item.ort} • Status: ${item.status}</div>
                ${safeImage}
                <div class="grid">
                    <div class="box"><small>Kaufpreis</small><strong>${item.preis}</strong></div>
                    <div class="box"><small>Zimmer</small><strong>${item.zimmer}</strong></div>
                    <div class="box"><small>Wohnfläche</small><strong>${item.flaeche}</strong></div>
                    <div class="box"><small>Belegung</small><strong>${item.personen}</strong></div>
                </div>
                <div class="metal">
                    <strong>Metallbau & BKP-Spezifikation:</strong><br/>
                    ${item.metallbauNote || "Standardausführung gemäss SIA-Normen"}
                </div>
                <div class="footer">
                    Titocci Metalcostruzioni SAGL • Avegno / Locarno TI • Erstellt am ${new Date().toLocaleDateString("de-CH")}
                </div>
                <script>
                    (function () {
                        const img = document.getElementById("expose-img");
                        let printed = false;
                        const triggerPrint = () => {
                            if (printed) return;
                            printed = true;
                            setTimeout(() => {
                                window.focus();
                                window.print();
                            }, 150);
                        };
                        if (!img || img.complete) {
                            triggerPrint();
                        } else {
                            img.addEventListener("load", triggerPrint, { once: true });
                            img.addEventListener("error", triggerPrint, { once: true });
                            setTimeout(triggerPrint, 1200);
                        }
                    })();
                </script>
            </body>
            </html>
        `);
        win.document.close();
    };

    const handleCopyCompareLink = async () => {
        if (comparedIds.length === 0) return;
        const url = new URL(window.location.href);
        url.searchParams.set("compare", comparedIds.join(","));

        try {
            await navigator.clipboard.writeText(url.toString());
            pushNotification({
                title: "Vergleichslink kopiert!",
                text: `${comparedIds.length} ausgewählte Objekte sind über den Link direkt aufrufbar.`,
                meta: url.search
            });
        } catch {
            pushNotification({
                title: "Vergleichslink bereit",
                text: url.toString()
            });
        }
    };

    const calculateMetalOfferPrice = () => {
        const basePerLfm =
            metalMaterial === "Chromstahl / Inox"
                ? 680
                : metalMaterial === "Stahl + Verbundglas"
                    ? 820
                    : 520;
        const montageFactor = metalMontage === "Inkl. Montage vor Ort" ? 1.25 : 1.0;
        return Math.round((Number(metalLfm) || 0) * basePerLfm * montageFactor);
    };

    const handleSubmitMetalOfferLead = (e) => {
        e.preventDefault();
        if (!metalCalcInserat) return;
        const estimatedPrice = calculateMetalOfferPrice();

        const newLead = {
            id: Date.now(),
            name: activeMockUser?.firmaOderName || "Metallbau-Offertenanfrage",
            email: activeMockUser?.email || "offerte@kunde.ch",
            phone: "+41 91 000 00 00",
            objektTitle: `${metalCalcInserat.title} (${metalCalcInserat.ort})`,
            status: "Neu",
            verantwortlich: "Metallbau-Offerte",
            date: new Date().toLocaleDateString("de-CH"),
            note: `Metallbau-Richtofferte: ${metalService}, ${metalMaterial}, ${metalLfm} lfm (${metalMontage}) → Richtpreis ${formatChf(estimatedPrice)}`
        };

        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Metallbau-Offerte als Lead erfasst!",
            text: `${metalService} (${metalLfm} lfm) – Richtpreis ${formatChf(estimatedPrice)}`,
            meta: metalCalcInserat.title
        });
        setMetalCalcInserat(null);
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

        const finalRating = Number(reviewRating) || 5;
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

    const handleCreateInserat = (newItem) => {
        const created = {
            ...newItem,
            id: newItem.id || Date.now(),
            image: newItem.image || Locarno,
            status: newItem.status || "Aktiv",
            verantwortlich: newItem.verantwortlich || "Leitung / Admin"
        };
        setInserate((prev) => [created, ...prev]);
        pushNotification({
            title: "Neues Inserat erfasst",
            text: `${created.title} (${created.ort}) – ${created.preis}`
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

    const handleUpdateLeadStatus = (leadId, newStatus) => {
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
        );
    };

    const handleAddLead = (newLead) => {
        setLeads((prev) => [newLead, ...prev]);
        pushNotification({
            title: "Neuer Lead erfasst",
            text: `${newLead.name} (${newLead.objektTitle})`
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

    const financePrice = financeInserat ? parseChfPrice(financeInserat.preis) : 0;
    const eigenmittelBetrag = (financePrice * eigenmittelProzent) / 100;
    const hypothekBetrag = Math.max(0, financePrice - eigenmittelBetrag);
    const kalkulatorischeKostenJahr = hypothekBetrag * 0.05 + financePrice * 0.01;
    const tragbarkeitProzent =
        bruttoEinkommen > 0 ? (kalkulatorischeKostenJahr / bruttoEinkommen) * 100 : 0;

    return (
        <div className="immobilien-page">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "20px" }}>
                <div>
                    <h1 style={{ margin: 0, color: "#fff" }}>
                        {lang === "it" ? "Annunci Immobiliari & Metallbau" : "Immobilien-Inserate & Metallbau"}
                    </h1>
                    <p style={{ margin: "4px 0 0", color: "#999", fontSize: "13px" }}>
                        DB-Quelle: {dbSourceLabel}
                        {activeMockUser ? ` • Aktiv: ${activeMockUser.firmaOderName}` : ""}
                    </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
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
                        onClick={() => setActiveMainTab(activeMainTab === "kunden" ? "makler" : "kunden")}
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
                        {activeMainTab === "kunden" ? "Zum Makler-Cockpit" : "Zur Kundenansicht"}
                    </button>

                    <button
                        type="button"
                        onClick={openInfoPopup}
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
                    style={{
                        backgroundColor: "#202020",
                        border: "1px solid #e62b2b",
                        borderRadius: "8px",
                        padding: "10px 14px",
                        marginBottom: "16px",
                        color: "#fff",
                        fontSize: "13px"
                    }}
                >
                    <strong>{notification.title}:</strong> {notification.text}
                </div>
            )}

            {activeMainTab === "makler" ? (
                <MaklerDashboard
                    inserate={inserate}
                    onUpdateStatus={handleUpdateStatus}
                    onCreateInserat={handleCreateInserat}
                    onDeleteInserat={handleDeleteInserat}
                    leads={leads}
                    onUpdateLeadStatus={handleUpdateLeadStatus}
                    onAddLead={handleAddLead}
                    lang={lang}
                />
            ) : (
                <>
                    <ImmobilienFilterBar2
                        filters={filters}
                        setFilters={setFilters}
                        onReset={() => setFilters(INITIAL_FILTERS)}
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
                                    {item.image && (
                                        <img
                                            src={item.image}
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
                                                onClick={() => toggleStreetView(item.id)}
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
                                                <Compass size={12} style={{ display: "inline", marginRight: "4px" }} />
                                                Karte
                                            </button>
                                        </div>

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

                    {comparedIds.length > 0 && (
                        <div
                            ref={compareSectionRef}
                            style={{
                                marginTop: "24px",
                                padding: "14px",
                                backgroundColor: "#1b1b1b",
                                border: "1px solid #333",
                                borderRadius: "10px"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                                <strong>Ausgewählte Objekte zum Vergleich ({comparedIds.length}/3)</strong>
                                <div style={{ display: "flex", gap: "8px" }}>
                                    <button type="button" onClick={handleOpenAndScrollToCompare}>
                                        Vergleich anzeigen
                                    </button>

                                    <button type="button" onClick={handleCopyCompareLink}>
                                        Link kopieren
                                    </button>
                                    <button type="button" onClick={handleClearCompare}>
                                        Leeren
                                    </button>
                                </div>
                            </div>

                            {showCompareView && (
                                <div style={{ marginTop: "12px" }}>
                                    <KundenObjektVergleich
                                        items={comparedItems}
                                        onRemove={handleRemoveCompare}
                                    />
                                </div>
                            )}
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

            {/* Metallbau-Richtofferte Modal */}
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
                    <div style={{ backgroundColor: "#1a1a1a", padding: "20px", borderRadius: "10px", width: "100%", maxWidth: "440px", color: "#fff" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ margin: 0 }}>Metallbau – {metalCalcInserat.title}</h3>
                            <button type="button" onClick={() => setMetalCalcInserat(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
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