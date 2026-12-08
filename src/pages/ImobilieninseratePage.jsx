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
    ArrowUpRight,
    CheckCircle2,
    XCircle,
    Clock,
    Calendar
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

// ... (SQL_SCHEMA, SQL_SEED_DATA, FALLBACK_INIT_SQL, getFallbackMockUsers,
// queryRows, extractMockUsersFromSqlJs, INITIAL_INSERATE, INITIAL_REVIEWS,
// INITIAL_NOTIFICATIONS, DEMO_NEUE_INSERATE, parseChfPrice, parseAreaSqm,
// formatChf, buildMapEmbedUrls, buildGoogleMapsLink bleiben wie in deinem Code)

const formatChf = (amount) =>
    `${Math.round(amount).toLocaleString("de-CH")} CHF`;

const buildGoogleMapsLink = (ort) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ort || "Tessin, Schweiz")}`;

export default function ImmobilienInseratePage({ lang = "de" }) {
    const [reviewRating, setReviewRating] = useState(5);
    const handleSelectRating = (value) => setReviewRating(value);

    const [openStreetViewIds, setOpenStreetViewIds] = useState({});
    const [viewModeById, setViewModeById] = useState({});

    const [mockUsers, setMockUsers] = useState([]);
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
        return [];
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
            return JSON.parse(localStorage.getItem(STORAGE_KEY_REVIEWS) || "{}");
        } catch {
            return {};
        }
    });

    const [notifications, setNotifications] = useState([]);
    const [isInfoPopupOpen, setIsInfoPopupOpen] = useState(false);
    const [activeReviewInseratId, setActiveReviewInseratId] = useState(null);
    const [reviewAuthor, setReviewAuthor] = useState("");
    const [reviewComment, setReviewComment] = useState("");

    const [onlyFavorites, setOnlyFavorites] = useState(false);
    const [notification, setNotification] = useState(null);
    const [demoIndex, setDemoIndex] = useState(0);

    // Tabs: "kunden" | "buchungen" | "makler"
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

    // --- NEU: Buchungs-State & Formular-State ---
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
        return [];
    });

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

    const handleAddLead = (newLead) => {
        const leadWithId = {
            id: Date.now(),
            status: "Neu",
            verantwortlich: "Leitung / Admin",
            date: new Date().toLocaleDateString("de-CH"),
            ...newLead
        };
        setLeads((prev) => [leadWithId, ...prev]);
        pushNotification({
            title: "Neuer Lead erfasst",
            text: `${leadWithId.name} – ${leadWithId.objektTitle || "Anfrage"}`,
            meta: leadWithId.email || ""
        });
    };

    // --- NEU: Buchung öffnen, absenden & verwalten ---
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

    const pendingBookingsCount = bookings.filter((b) => b.status === "Ausstehend").length;
    const filteredBookings =
        bookingStatusFilter === "Alle"
            ? bookings
            : bookings.filter((b) => b.status === bookingStatusFilter);

    return (
        <div className="inserate-page">
            {/* Toast-Benachrichtigung */}
            {notification && (
                <div className="toast-banner" role="status">
                    <div>
                        <strong>{notification.title}</strong>
                        <p>{notification.text}</p>
                    </div>
                    <button type="button" onClick={() => setNotification(null)} aria-label="Schliessen">
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Haupt-Navigationstabs inkl. Buchungen */}
            <div className="main-tabs-bar">
                <button
                    type="button"
                    className={activeMainTab === "kunden" ? "tab-btn active" : "tab-btn"}
                    onClick={() => setActiveMainTab("kunden")}
                >
                    Kundenansicht & Inserate
                </button>

                <button
                    type="button"
                    className={activeMainTab === "buchungen" ? "tab-btn active" : "tab-btn"}
                    onClick={() => setActiveMainTab("buchungen")}
                >
                    <CalendarCheck size={16} />
                    Buchungen verwalten ({bookings.length})
                    {pendingBookingsCount > 0 && (
                        <span className="badge-count">{pendingBookingsCount} offen</span>
                    )}
                </button>

                <button
                    type="button"
                    className={activeMainTab === "makler" ? "tab-btn active" : "tab-btn"}
                    onClick={() => setActiveMainTab("makler")}
                >
                    Makler-Dashboard
                </button>
            </div>

            {/* TAB 1: KUNDENANSICHT & INSERATE */}
            {activeMainTab === "kunden" && (
                <section className="inserate-grid">
                    {inserate.map((item) => {
                        const itemBookingsCount = bookings.filter(
                            (b) => b.inseratId === item.id && b.status !== "Storniert"
                        ).length;

                        return (
                            <article key={item.id} className="inserat-card">
                                {item.image && (
                                    <img src={item.image} alt={item.title} className="inserat-image" />
                                )}
                                <div className="inserat-body">
                                    <div className="inserat-header">
                                        <h3>{item.title}</h3>
                                        <span className="inserat-preis">{item.preis}</span>
                                    </div>
                                    <p className="inserat-ort">
                                        <MapPin size={15} /> {item.ort} • {item.zimmer} • {item.flaeche}
                                    </p>

                                    <div className="inserat-actions">
                                        <button
                                            type="button"
                                            className="btn-primary"
                                            onClick={() => openBookingModal(item)}
                                        >
                                            <Calendar size={16} />
                                            Termin buchen
                                            {itemBookingsCount > 0 && ` (${itemBookingsCount})`}
                                        </button>

                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={() => setActiveMainTab("buchungen")}
                                        >
                                            Buchungen verwalten
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </section>
            )}

            {/* TAB 2: BUCHUNGSVERWALTUNG */}
            {activeMainTab === "buchungen" && (
                <section className="bookings-manager-panel">
                    <div className="bookings-toolbar">
                        <div>
                            <h2>Buchungsverwaltung</h2>
                            <p>
                                Termine bestätigen, stornieren oder entfernen ({filteredBookings.length} Einträge)
                            </p>
                        </div>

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
                                    <th>Datum & Zeit</th>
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
            )}

            {/* BUCHUNGS-MODAL */}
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
                                    <option value="Beratung">Immobilien- & Finanzierungsberatung</option>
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
        </div>
    );
}