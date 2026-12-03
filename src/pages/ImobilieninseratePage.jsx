import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import initSqlJs from "sql.js";
import { jsPDF } from "jspdf";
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
    ArrowUpRight,
    Download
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
    const [downloadingId, setDownloadingId] = useState(null);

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

    function downloadExposePdf(item = {}) {
        const safeItem = item && typeof item === "object" ? item : {};
        const targetId = safeItem.id ?? "objekt";
        setDownloadingId(targetId);

        try {
            const doc = new jsPDF();
            doc.setFontSize(16);
            doc.text("TITOCCI METALCOSTRUZIONI SAGL - EXPOSE", 14, 20);

            doc.setFontSize(13);
            doc.text(String(safeItem.title || "Immobilie"), 14, 32);

            doc.setFontSize(11);
            doc.text(`Ort: ${safeItem.ort || "-"}`, 14, 42);
            doc.text(`Preis: ${safeItem.preis || "-"}`, 14, 50);
            doc.text(
                `Zimmer: ${safeItem.zimmer || "-"} | Flaeche: ${safeItem.flaeche || "-"}`,
                14,
                58
            );

            const metalText = `Metallbau: ${safeItem.metallbauNote || "-"}`;
            const wrappedMetal = doc.splitTextToSize(metalText, 180);
            doc.text(wrappedMetal, 14, 70);

            const safeFileSlug =
                String(safeItem.title || "Objekt")
                    .trim()
                    .replace(/[^a-zA-Z0-9_-]+/g, "-")
                    .replace(/^-+|-+$/g, "") || "Objekt";

            doc.save(`Expose-${safeFileSlug}.pdf`);

            pushNotification({
                title: "PDF-Exposé heruntergeladen",
                text: `Expose-${safeFileSlug}.pdf wurde gespeichert.`,
                meta: safeItem.ort || "Tessin TI"
            });
        } finally {
            setTimeout(() => setDownloadingId(null), 500);
        }
    }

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
                const itemPrice = parseChfPrice(item.preis);
                if (!isNaN(reqMin) && !isNaN(itemPrice) && itemPrice < reqMin) return false;
            }

            if (filters.maxPreis) {
                const reqMax = parseInt(filters.maxPreis, 10);
                const itemPrice = parseChfPrice(item.preis);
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
            const priceA = parseChfPrice(a.preis);
            const priceB = parseChfPrice(b.preis);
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

                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        marginBottom: "20px",
                        paddingBottom: "14px",
                        borderBottom: "1px solid #262626"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <Building2 size={24} color="#e62b2b" />
                        <div>
                            <h1 style={{ margin: 0, fontSize: "22px" }}>
                                Titocci Immobilien & Metallbau ({String(lang || "de").toUpperCase()})
                            </h1>
                            <div style={{ fontSize: "12px", color: "#999" }}>{dbSourceLabel}</div>
                        </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                        <button
                            type="button"
                            onClick={() => setActiveMainTab("kunden")}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "8px",
                                border: "1px solid #333",
                                backgroundColor: activeMainTab === "kunden" ? "#e62b2b" : "#1c1c1c",
                                color: "#fff",
                                cursor: "pointer",
                                fontSize: "13px",
                                fontWeight: "bold"
                            }}
                        >
                            Kundenansicht ({visibleInserate.length})
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveMainTab("makler")}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "8px",
                                border: "1px solid #333",
                                backgroundColor: activeMainTab === "makler" ? "#e62b2b" : "#1c1c1c",
                                color: "#fff",
                                cursor: "pointer",
                                fontSize: "13px",
                                fontWeight: "bold"
                            }}
                        >
                            Makler-Cockpit {draftCount > 0 ? `(${draftCount} Entwurf)` : ""}
                        </button>

                        <button
                            type="button"
                            onClick={handleSimulateIncomingInserat}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 12px",
                                borderRadius: "8px",
                                border: "1px solid #333",
                                backgroundColor: "#1c1c1c",
                                color: "#eee",
                                cursor: "pointer",
                                fontSize: "12px"
                            }}
                        >
                            <Sparkles size={14} color="#f59e0b" />
                            Demo-Inserat
                        </button>

                        <button
                            type="button"
                            onClick={openInfoPopup}
                            style={{
                                position: "relative",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 12px",
                                borderRadius: "8px",
                                border: "1px solid #333",
                                backgroundColor: "#1c1c1c",
                                color: "#fff",
                                cursor: "pointer",
                                fontSize: "13px"
                            }}
                        >
                            <Bell size={15} />
                            Meldungen
                            {unreadCount > 0 && (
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
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        <Link
                            to="/immobilien-rechner"
                            style={{
                                padding: "8px 12px",
                                borderRadius: "8px",
                                border: "1px solid #333",
                                backgroundColor: "#181818",
                                color: "#ddd",
                                textDecoration: "none",
                                fontSize: "12px"
                            }}
                        >
                            Vollrechner
                        </Link>
                    </div>
                </div>

                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        backgroundColor: "#171717",
                        border: "1px solid #282828",
                        borderRadius: "10px",
                        padding: "10px 14px",
                        marginBottom: "18px",
                        fontSize: "12px"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <Users size={15} color="#ff7b7b" />
                        <span style={{ color: "#aaa" }}>Aktives Profil:</span>
                        {mockUsers.map((u) => {
                            const isSelected = activeMockUser?.id === u.id;
                            return (
                                <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => handleSelectMockUser(u)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "6px",
                                        border: isSelected ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: isSelected ? "#2b1616" : "#202020",
                                        color: "#fff",
                                        cursor: "pointer",
                                        fontSize: "12px"
                                    }}
                                >
                                    {u.firmaOderName} ({u.kundenTyp})
                                </button>
                            );
                        })}
                    </div>

                    <div style={{ display: "flex", gap: "8px" }}>
                        <button
                            type="button"
                            onClick={() => setOnlyFavorites((prev) => !prev)}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "5px 10px",
                                borderRadius: "6px",
                                border: onlyFavorites ? "1px solid #e62b2b" : "1px solid #333",
                                backgroundColor: onlyFavorites ? "#2b1616" : "#202020",
                                color: "#fff",
                                cursor: "pointer",
                                fontSize: "12px"
                            }}
                        >
                            <Heart size={13} color="#e62b2b" />
                            Nur Favoriten ({favoriteIds.length})
                        </button>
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
                            totalCount={inserate.filter((i) => i.status !== "Entwurf").length}
                            filteredCount={visibleInserate.length}
                        />

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                                gap: "20px",
                                marginTop: "20px"
                            }}
                        >
                            {visibleInserate.map((item) => {
                                const isFav = favoriteIds.includes(item.id);
                                const isCompared = comparedIds.includes(item.id);
                                const ratingSummary = getRatingSummary(item.id);
                                const isMapOpen = !!openStreetViewIds[item.id];
                                const mapMode = viewModeById[item.id] || "streetview";
                                const mapUrls = buildMapEmbedUrls(item.ort);
                                const buttonKey = item.id ?? "objekt";

                                return (
                                    <article
                                        key={item.id}
                                        style={{
                                            backgroundColor: "#181818",
                                            border: isCompared ? "1px solid #e62b2b" : "1px solid #2b2b2b",
                                            borderRadius: "14px",
                                            overflow: "hidden",
                                            display: "flex",
                                            flexDirection: "column"
                                        }}
                                    >
                                        {item.image && (
                                            <img
                                                src={item.image}
                                                alt={item.title}
                                                style={{
                                                    width: "100%",
                                                    height: "195px",
                                                    objectFit: "cover"
                                                }}
                                            />
                                        )}

                                        <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                                                <div>
                                                    <span
                                                        style={{
                                                            display: "inline-block",
                                                            fontSize: "11px",
                                                            padding: "2px 8px",
                                                            borderRadius: "999px",
                                                            backgroundColor: "#262626",
                                                            color: "#ff7b7b",
                                                            marginBottom: "6px"
                                                        }}
                                                    >
                                                        {item.tag || "Immobilie"}
                                                    </span>
                                                    <h2 style={{ margin: 0, fontSize: "18px" }}>{item.title}</h2>
                                                </div>
                                                <strong style={{ fontSize: "16px", color: "#fff", whiteSpace: "nowrap" }}>
                                                    {item.preis}
                                                </strong>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#bbb", fontSize: "13px" }}>
                                                <MapPin size={14} color="#e62b2b" />
                                                <span>{item.ort}</span>
                                                <span>•</span>
                                                <span>{item.zimmer}</span>
                                                <span>•</span>
                                                <span>{item.flaeche}</span>
                                            </div>

                                            {item.metallbauNote && (
                                                <div
                                                    style={{
                                                        backgroundColor: "#141414",
                                                        borderLeft: "3px solid #e62b2b",
                                                        padding: "8px 10px",
                                                        borderRadius: "6px",
                                                        fontSize: "12px",
                                                        color: "#ddd"
                                                    }}
                                                >
                                                    {item.metallbauNote}
                                                </div>
                                            )}

                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#aaa" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => openReviewPopup(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        background: "none",
                                                        border: "none",
                                                        color: "#fbbf24",
                                                        cursor: "pointer",
                                                        padding: 0,
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <Star size={14} fill="#fbbf24" color="#fbbf24" />
                                                    {ratingSummary.count > 0
                                                        ? `${ratingSummary.avg} (${ratingSummary.count})`
                                                        : "Bewerten"}
                                                </button>

                                                <div style={{ display: "flex", gap: "8px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleStreetView(item.id)}
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "4px",
                                                            background: "none",
                                                            border: "1px solid #333",
                                                            borderRadius: "6px",
                                                            color: "#ddd",
                                                            cursor: "pointer",
                                                            padding: "4px 8px",
                                                            fontSize: "11px"
                                                        }}
                                                    >
                                                        <Compass size={12} />
                                                        {isMapOpen ? "Karte ausblenden" : "Karte / Ansicht"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openInGoogleMaps(item.ort)}
                                                        style={{
                                                            background: "none",
                                                            border: "1px solid #333",
                                                            borderRadius: "6px",
                                                            color: "#93c5fd",
                                                            cursor: "pointer",
                                                            padding: "4px 8px",
                                                            fontSize: "11px"
                                                        }}
                                                    >
                                                        Maps
                                                    </button>
                                                </div>
                                            </div>

                                            {isMapOpen && (
                                                <div style={{ marginTop: "4px" }}>
                                                    <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "streetview")}
                                                            style={{
                                                                padding: "3px 8px",
                                                                borderRadius: "5px",
                                                                border: "1px solid #333",
                                                                backgroundColor: mapMode === "streetview" ? "#e62b2b" : "#222",
                                                                color: "#fff",
                                                                fontSize: "11px",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Satellit / Street
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapMode(item.id, "place")}
                                                            style={{
                                                                padding: "3px 8px",
                                                                borderRadius: "5px",
                                                                border: "1px solid #333",
                                                                backgroundColor: mapMode === "place" ? "#e62b2b" : "#222",
                                                                color: "#fff",
                                                                fontSize: "11px",
                                                                cursor: "pointer"
                                                            }}
                                                        >
                                                            Standort
                                                        </button>
                                                    </div>
                                                    <iframe
                                                        title={`Karte ${item.title}`}
                                                        src={mapMode === "place" ? mapUrls.placeSrc : mapUrls.streetViewSrc}
                                                        style={{ width: "100%", height: "180px", border: 0, borderRadius: "8px" }}
                                                        loading="lazy"
                                                    />
                                                </div>
                                            )}

                                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "auto", paddingTop: "8px" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleFavorite(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 10px",
                                                        borderRadius: "8px",
                                                        border: isFav ? "1px solid #e62b2b" : "1px solid #333",
                                                        backgroundColor: isFav ? "#2b1616" : "#1d1d1d",
                                                        color: "#fff",
                                                        cursor: "pointer",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <Heart size={13} fill={isFav ? "#e62b2b" : "none"} color="#e62b2b" />
                                                    Favorit
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleCompare(item.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 10px",
                                                        borderRadius: "8px",
                                                        border: isCompared ? "1px solid #e62b2b" : "1px solid #333",
                                                        backgroundColor: isCompared ? "#2b1616" : "#1d1d1d",
                                                        color: "#fff",
                                                        cursor: "pointer",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <Scale size={13} />
                                                    {isCompared ? "Im Vergleich" : "Vergleichen"}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setFinanceInserat(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 10px",
                                                        borderRadius: "8px",
                                                        border: "1px solid #333",
                                                        backgroundColor: "#1d1d1d",
                                                        color: "#f5f5f5",
                                                        cursor: "pointer",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <Calculator size={13} color="#e62b2b" />
                                                    Finanzierung
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setMetalCalcInserat(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 10px",
                                                        borderRadius: "8px",
                                                        border: "1px solid #333",
                                                        backgroundColor: "#1d1d1d",
                                                        color: "#f5f5f5",
                                                        cursor: "pointer",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <Sparkles size={13} color="#f59e0b" />
                                                    Metallbau-Offerte
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => openExposePrintWindow(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 10px",
                                                        borderRadius: "8px",
                                                        border: "1px solid #333",
                                                        backgroundColor: "#1d1d1d",
                                                        color: "#f5f5f5",
                                                        cursor: "pointer",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <ArrowUpRight size={13} color="#60a5fa" />
                                                    Exposé
                                                </button>

                                                <div className="btnDiv">
                                                    <button
                                                        type="button"
                                                        id={`downloadBtn-${buttonKey}`}
                                                        disabled={downloadingId === buttonKey}
                                                        onClick={() => downloadExposePdf(item)}
                                                        title={`PDF-Exposé für ${item.title || "Immobilie"} herunterladen`}
                                                        aria-label={`PDF-Exposé für ${item.title || "Immobilie"} herunterladen`}
                                                    >
                                                        <Download size={13} color="#4ade80" />
                                                        {downloadingId === buttonKey ? "PDF wird erstellt..." : "Download PDF"}
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => handleBookAppointment(item)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 12px",
                                                        borderRadius: "8px",
                                                        border: "none",
                                                        backgroundColor: "#e62b2b",
                                                        color: "#fff",
                                                        fontWeight: "bold",
                                                        cursor: "pointer",
                                                        fontSize: "12px",
                                                        marginLeft: "auto"
                                                    }}
                                                >
                                                    <CalendarCheck size={13} />
                                                    Besichtigung anfragen
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        {rankedInserate.length > 0 && (
                            <div
                                style={{
                                    marginTop: "28px",
                                    backgroundColor: "#171717",
                                    border: "1px solid #282828",
                                    borderRadius: "12px",
                                    padding: "16px"
                                }}
                            >
                                <h3 style={{ margin: "0 0 10px", fontSize: "16px" }}>Top bewertete Objekte</h3>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
                                    {rankedInserate.map((rItem, idx) => (
                                        <div
                                            key={rItem.id}
                                            style={{
                                                backgroundColor: "#1f1f1f",
                                                border: "1px solid #333",
                                                borderRadius: "8px",
                                                padding: "10px 14px",
                                                fontSize: "13px"
                                            }}
                                        >
                                            <strong>#{idx + 1} {rItem.title}</strong> ({rItem.ort}) –{" "}
                                            <span style={{ color: "#fbbf24" }}>
                                                ★ {rItem.ranking.avg} ({rItem.ranking.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {showCompareView && comparedItems.length > 0 && (
                            <div ref={compareSectionRef} style={{ marginTop: "28px" }}>
                                <KundenObjektVergleich
                                    items={comparedItems}
                                    onRemove={handleRemoveCompare}
                                    onClear={handleClearCompare}
                                />
                            </div>
                        )}

                        {comparedItems.length > 0 && (
                            <div
                                style={{
                                    position: "fixed",
                                    bottom: "16px",
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    zIndex: 900,
                                    backgroundColor: "#1c1c1c",
                                    border: "1px solid #e62b2b",
                                    borderRadius: "12px",
                                    padding: "10px 16px",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    alignItems: "center",
                                    gap: "10px",
                                    boxShadow: "0 12px 32px rgba(0,0,0,0.75)"
                                }}
                            >
                                <span style={{ fontSize: "13px", fontWeight: "bold" }}>
                                    Vergleich ({comparedItems.length}/3)
                                </span>

                                <button
                                    type="button"
                                    onClick={handleOpenAndScrollToCompare}
                                    style={{
                                        padding: "7px 12px",
                                        borderRadius: "8px",
                                        border: "none",
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        fontWeight: "bold",
                                        cursor: "pointer",
                                        fontSize: "12px"
                                    }}
                                >
                                    Vergleich anzeigen
                                </button>

                                <button
                                    type="button"
                                    onClick={handleCopyCompareLink}
                                    style={{
                                        padding: "7px 12px",
                                        borderRadius: "8px",
                                        border: "1px solid #444",
                                        backgroundColor: "#262626",
                                        color: "#fff",
                                        cursor: "pointer",
                                        fontSize: "12px"
                                    }}
                                >
                                    Vergleichslink kopieren
                                </button>

                                <button
                                    type="button"
                                    onClick={handleClearCompare}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        padding: "7px 10px",
                                        borderRadius: "8px",
                                        border: "1px solid #333",
                                        backgroundColor: "transparent",
                                        color: "#bbb",
                                        cursor: "pointer",
                                        fontSize: "12px"
                                    }}
                                >
                                    <Trash2 size={13} />
                                    Leeren
                                </button>
                            </div>
                        )}
                    </>
                )}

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
                                border: "1px solid #333",
                                borderRadius: "14px",
                                maxWidth: "480px",
                                width: "100%",
                                padding: "20px",
                                maxHeight: "80vh",
                                overflowY: "auto"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                                <h3 style={{ margin: 0, fontSize: "17px" }}>System- & Aktivitätsmeldungen</h3>
                                <button
                                    type="button"
                                    onClick={closeInfoPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ display: "grid", gap: "10px" }}>
                                {notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        style={{
                                            backgroundColor: "#121212",
                                            border: n.unread ? "1px solid #e62b2b" : "1px solid #262626",
                                            borderRadius: "8px",
                                            padding: "10px 12px"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                                            <strong>{n.title}</strong>
                                            <span style={{ color: "#888" }}>{n.createdAt}</span>
                                        </div>
                                        <div style={{ fontSize: "12px", color: "#ddd", marginTop: "4px" }}>{n.text}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {activeReviewInserat && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            backgroundColor: "rgba(0,0,0,0.78)",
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
                                border: "1px solid #333",
                                borderRadius: "14px",
                                maxWidth: "480px",
                                width: "100%",
                                padding: "22px"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <h3 style={{ margin: 0, fontSize: "17px" }}>
                                    Bewertungen – {activeReviewInserat.title}
                                </h3>
                                <button
                                    type="button"
                                    onClick={closeReviewPopup}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleAddReview} style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
                                <input
                                    type="text"
                                    placeholder="Ihr Name / Firma"
                                    value={reviewAuthor}
                                    onChange={(e) => setReviewAuthor(e.target.value)}
                                    style={{
                                        padding: "8px",
                                        borderRadius: "8px",
                                        border: "1px solid #333",
                                        backgroundColor: "#111",
                                        color: "#fff"
                                    }}
                                />

                                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                    <span style={{ fontSize: "12px", color: "#bbb" }}>Sterne:</span>
                                    {stars.map((val, idx) => {
                                        const score = typeof val === "number" ? val : idx + 1;
                                        return (
                                            <button
                                                key={score}
                                                type="button"
                                                onClick={() => handleSelectRating(score)}
                                                style={{
                                                    padding: "4px 8px",
                                                    borderRadius: "6px",
                                                    border: "1px solid #333",
                                                    backgroundColor: reviewRating >= score ? "#e62b2b" : "#222",
                                                    color: "#fff",
                                                    cursor: "pointer",
                                                    fontSize: "12px"
                                                }}
                                            >
                                                {score} ★
                                            </button>
                                        );
                                    })}
                                </div>

                                <textarea
                                    rows={3}
                                    placeholder="Kommentar zum Objekt..."
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    required
                                    style={{
                                        padding: "8px",
                                        borderRadius: "8px",
                                        border: "1px solid #333",
                                        backgroundColor: "#111",
                                        color: "#fff"
                                    }}
                                />

                                <button
                                    type="submit"
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "6px",
                                        padding: "9px 14px",
                                        borderRadius: "8px",
                                        border: "none",
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        fontWeight: "bold",
                                        cursor: "pointer"
                                    }}
                                >
                                    <MessageSquarePlus size={15} />
                                    Bewertung speichern
                                </button>
                            </form>

                            <div style={{ marginTop: "16px", display: "grid", gap: "8px", maxHeight: "200px", overflowY: "auto" }}>
                                {activeReviews.map((rev) => (
                                    <div
                                        key={rev.id}
                                        style={{
                                            backgroundColor: "#121212",
                                            border: "1px solid #262626",
                                            borderRadius: "8px",
                                            padding: "8px 10px",
                                            fontSize: "12px"
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                                            <strong>{rev.author}</strong>
                                            <span style={{ color: "#fbbf24" }}>{rev.rating} ★ • {rev.createdAt}</span>
                                        </div>
                                        <div style={{ color: "#ddd", marginTop: "4px" }}>{rev.comment}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {financeInserat && (() => {
                    const kaufpreis = parseChfPrice(financeInserat.preis);
                    const eigenmittel = kaufpreis * (eigenmittelProzent / 100);
                    const hypothek = Math.max(0, kaufpreis - eigenmittel);
                    const jahreskosten = hypothek * 0.05 + hypothek * 0.01 + kaufpreis * 0.01;
                    const belastungProzent = bruttoEinkommen > 0 ? (jahreskosten / bruttoEinkommen) * 100 : 0;
                    const tragbar = eigenmittelProzent >= 20 && belastungProzent <= 33.3;

                    return (
                        <div
                            style={{
                                position: "fixed",
                                inset: 0,
                                backgroundColor: "rgba(0,0,0,0.78)",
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
                                    border: "1px solid #333",
                                    borderRadius: "14px",
                                    maxWidth: "480px",
                                    width: "100%",
                                    padding: "22px"
                                }}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <h3 style={{ margin: 0, fontSize: "18px" }}>Finanzierungs-Check</h3>
                                    <button
                                        type="button"
                                        onClick={() => setFinanceInserat(null)}
                                        style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <p style={{ color: "#bbb", fontSize: "13px", marginTop: "6px" }}>
                                    {financeInserat.title} • <strong>{financeInserat.preis}</strong>
                                </p>

                                <div style={{ display: "grid", gap: "12px", marginTop: "14px" }}>
                                    <label style={{ fontSize: "13px" }}>
                                        Eigenmittel ({eigenmittelProzent}% = {formatChf(eigenmittel)})
                                        <input
                                            type="range"
                                            min="10"
                                            max="60"
                                            value={eigenmittelProzent}
                                            onChange={(e) => setEigenmittelProzent(Number(e.target.value))}
                                            style={{ width: "100%", marginTop: "4px" }}
                                        />
                                    </label>

                                    <label style={{ fontSize: "13px" }}>
                                        Brutto-Haushaltseinkommen / Jahr (CHF)
                                        <input
                                            type="number"
                                            value={bruttoEinkommen}
                                            onChange={(e) => setBruttoEinkommen(Number(e.target.value))}
                                            style={{
                                                width: "100%",
                                                marginTop: "4px",
                                                padding: "8px",
                                                borderRadius: "8px",
                                                border: "1px solid #333",
                                                backgroundColor: "#111",
                                                color: "#fff"
                                            }}
                                        />
                                    </label>

                                    <div
                                        style={{
                                            backgroundColor: "#111",
                                            border: `1px solid ${tragbar ? "#22c55e" : "#e62b2b"}`,
                                            borderRadius: "10px",
                                            padding: "12px",
                                            fontSize: "13px"
                                        }}
                                    >
                                        <div>Hypothek: <strong>{formatChf(hypothek)}</strong></div>
                                        <div>Kalk. Jahreskosten (5%): <strong>{formatChf(jahreskosten)}</strong></div>
                                        <div>Einkommensbelastung: <strong>{belastungProzent.toFixed(1)}%</strong> (Richtwert ≤ 33%)</div>
                                        <div style={{ marginTop: "6px", fontWeight: "bold", color: tragbar ? "#4ade80" : "#ff7b7b" }}>
                                            {tragbar
                                                ? "Tragbarkeit gemäss Schweizer Richtwerten erfüllt"
                                                : "Hinweis: Mehr Eigenmittel oder höheres Einkommen erforderlich"}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {metalCalcInserat && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            backgroundColor: "rgba(0,0,0,0.78)",
                            zIndex: 1100,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "16px"
                        }}
                    >
                        <form
                            onSubmit={handleSubmitMetalOfferLead}
                            style={{
                                backgroundColor: "#181818",
                                border: "1px solid #333",
                                borderRadius: "14px",
                                maxWidth: "480px",
                                width: "100%",
                                padding: "22px"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <h3 style={{ margin: 0, fontSize: "18px" }}>Metallbau-Richtpreis berechnen</h3>
                                <button
                                    type="button"
                                    onClick={() => setMetalCalcInserat(null)}
                                    style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <p style={{ color: "#bbb", fontSize: "13px", marginTop: "6px" }}>
                                Objekt: <strong>{metalCalcInserat.title}</strong> ({metalCalcInserat.ort})
                            </p>

                            <div style={{ display: "grid", gap: "12px", marginTop: "14px" }}>
                                <label style={{ fontSize: "13px" }}>
                                    Leistung / Gewerk
                                    <select
                                        value={metalService}
                                        onChange={(e) => setMetalService(e.target.value)}
                                        style={{
                                            width: "100%",
                                            marginTop: "4px",
                                            padding: "8px",
                                            borderRadius: "8px",
                                            border: "1px solid #333",
                                            backgroundColor: "#111",
                                            color: "#fff"
                                        }}
                                    >
                                        <option value="Balkongeländer SIA 358">Balkongeländer SIA 358</option>
                                        <option value="Aussentreppe & Handlauf">Aussentreppe & Handlauf</option>
                                        <option value="Einfahrts- & Schiebetor">Einfahrts- & Schiebetor</option>
                                        <option value="Sichtschutz & Einfriedung">Sichtschutz & Einfriedung</option>
                                    </select>
                                </label>

                                <label style={{ fontSize: "13px" }}>
                                    Material
                                    <select
                                        value={metalMaterial}
                                        onChange={(e) => setMetalMaterial(e.target.value)}
                                        style={{
                                            width: "100%",
                                            marginTop: "4px",
                                            padding: "8px",
                                            borderRadius: "8px",
                                            border: "1px solid #333",
                                            backgroundColor: "#111",
                                            color: "#fff"
                                        }}
                                    >
                                        <option value="Stahl feuerverzinkt">Stahl feuerverzinkt</option>
                                        <option value="Chromstahl / Inox">Chromstahl / Inox</option>
                                        <option value="Stahl + Verbundglas">Stahl + Verbundglas</option>
                                    </select>
                                </label>

                                <label style={{ fontSize: "13px" }}>
                                    Laufmeter (lfm)
                                    <input
                                        type="number"
                                        min="1"
                                        max="250"
                                        value={metalLfm}
                                        onChange={(e) => setMetalLfm(Number(e.target.value))}
                                        style={{
                                            width: "100%",
                                            marginTop: "4px",
                                            padding: "8px",
                                            borderRadius: "8px",
                                            border: "1px solid #333",
                                            backgroundColor: "#111",
                                            color: "#fff"
                                        }}
                                    />
                                </label>

                                <label style={{ fontSize: "13px" }}>
                                    Montage
                                    <select
                                        value={metalMontage}
                                        onChange={(e) => setMetalMontage(e.target.value)}
                                        style={{
                                            width: "100%",
                                            marginTop: "4px",
                                            padding: "8px",
                                            borderRadius: "8px",
                                            border: "1px solid #333",
                                            backgroundColor: "#111",
                                            color: "#fff"
                                        }}
                                    >
                                        <option value="Inkl. Montage vor Ort">Inkl. Montage vor Ort</option>
                                        <option value="Nur Fertigung / Lieferung">Nur Fertigung / Lieferung</option>
                                    </select>
                                </label>

                                <div
                                    style={{
                                        backgroundColor: "#111",
                                        border: "1px solid #e62b2b",
                                        borderRadius: "10px",
                                        padding: "12px",
                                        fontSize: "14px"
                                    }}
                                >
                                    Unverbindlicher Richtpreis:{" "}
                                    <strong style={{ color: "#ff7b7b" }}>{formatChf(calculateMetalOfferPrice())}</strong>
                                </div>

                                <button
                                    type="submit"
                                    style={{
                                        padding: "10px 14px",
                                        borderRadius: "8px",
                                        border: "none",
                                        backgroundColor: "#e62b2b",
                                        color: "#fff",
                                        fontWeight: "bold",
                                        cursor: "pointer"
                                    }}
                                >
                                    Offerte als Lead ins Makler-Cockpit senden
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    );
}