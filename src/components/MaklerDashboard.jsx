import React, { useMemo, useRef, useState } from "react";
import validator from "validator";
import * as XLSX from "xlsx";
import initSqlJs from "sql.js";
import {
    Building2,
    PlusCircle,
    Users,
    Trash2,
    ShieldCheck,
    Save,
    Trophy,
    Star,
    ArrowUpDown,
    ThumbsUp,
    CheckSquare,
    Square,
    RotateCcw,
    Search,
    Download,
    Upload,
    FileText,
    ImagePlus,
    Sparkles,
    Pencil,
    Database,
    X,
    CheckCircle2,
    AlertCircle,
    Mail,
    CalendarClock,
    Wrench,
    Printer
} from "lucide-react";
import {
    analyzeUploadedDocument,
    compressImageFileToDataUrl,
    readFileAsDataUrl
} from "../utils/documentOcr.js";

const parseNumber = (val) => {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val)
        .replace(/'/g, "")
        .replace(/,/g, ".")
        .replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isNaN(num) ? 0 : num;
};

const formatChf = (num) =>
    new Intl.NumberFormat("de-CH", {
        style: "currency",
        currency: "CHF",
        maximumFractionDigits: 0
    }).format(num || 0);

const OWNER_OPTIONS = ["Leitung / Admin", "Makler Tessin", "Metallbau-Offerte"];
const STATUS_OPTIONS = ["Aktiv", "Reserviert", "Verkauft", "Entwurf"];
const LEAD_STATUS_OPTIONS = ["Neu", "In Prüfung", "Besichtigung", "Abgeschlossen", "Abgesagt"];
const ZIMMER_OPTIONS = ["2.5 Zimmer", "3.5 Zimmer", "4.5 Zimmer", "5.5 Zimmer", "6.5+ Zimmer", "Gewerbe / Halle"];
const TAG_OPTIONS = ["Neu", "Exklusiv", "SIA-358 Fokus", "Renditeobjekt", "Seesicht", "Sanierung"];
const DOC_CATEGORIES = [
    "Exposé-PDF",
    "Grundriss / Bauplan",
    "SIA-358-Prüfbericht",
    "Grundbuchauszug"
];

export default function MaklerDashboard({
                                            inserate = [],
                                            onUpdateStatus,
                                            onCreateInserat,
                                            onUpdateInserat,
                                            onDeleteInserat,
                                            onRateInserat,
                                            onAssignOwner,
                                            onOpenMetallbauOfferte,
                                            leads = [],
                                            onUpdateLeadStatus,
                                            onAddLead,
                                            onAssignLeadOwner,
                                            onImportBackup,
                                            lang = "de"
                                        }) {
    const isIt = lang === "it";
    const [activeTab, setActiveTab] = useState("inserate");
    const [statusFilter, setStatusFilter] = useState("alle");
    const [searchQuery, setSearchQuery] = useState("");
    const [leadStatusFilter, setLeadStatusFilter] = useState("alle");
    const [sortBy, setSortBy] = useState("ranking");

    const [feedback, setFeedback] = useState(null);
    const [userRatings, setUserRatings] = useState(() => ({}));
    const [selectedCompareIds, setSelectedCompareIds] = useState(() => []);

    // Formular für neues Inserat + Uploads & OCR
    const [formTitle, setFormTitle] = useState("");
    const [formOrt, setFormOrt] = useState("Locarno TI");
    const [formPreis, setFormPreis] = useState("");
    const [formZimmer, setFormZimmer] = useState("4.5 Zimmer");
    const [formFlaeche, setFormFlaeche] = useState("");
    const [formPersonen, setFormPersonen] = useState("4");
    const [formTag, setFormTag] = useState("Neu");
    const [formStatus, setFormStatus] = useState("Aktiv");
    const [formVerantwortlich, setFormVerantwortlich] = useState("Leitung / Admin");
    const [formMetallbauNote, setFormMetallbauNote] = useState("");
    const [formMetallbauBudget, setFormMetallbauBudget] = useState("");
    const [formImages, setFormImages] = useState([]);
    const [formDocuments, setFormDocuments] = useState([]);
    const [docCategory, setDocCategory] = useState(DOC_CATEGORIES[0]);
    const [ocrLoading, setOcrLoading] = useState(false);
    const [ocrSummary, setOcrSummary] = useState("");

    // Modal-Bearbeitung eines bestehenden Inserats
    const [editingInserat, setEditingInserat] = useState(null);
    const [editDocCategory, setEditDocCategory] = useState(DOC_CATEGORIES[0]);

    // Formular für neuen Lead + OCR
    const [leadName, setLeadName] = useState("");
    const [leadEmail, setLeadEmail] = useState("");
    const [leadPhone, setLeadPhone] = useState("");
    const [leadObjekt, setLeadObjekt] = useState("");
    const [leadFollowUp, setLeadFollowUp] = useState("");
    const [leadNote, setLeadNote] = useState("");
    const [emailError, setEmailError] = useState("");
    const [leadOcrLoading, setLeadOcrLoading] = useState(false);

    const emailInputRef = useRef(null);
    const compareTableRef = useRef(null);
    const bulkImportInputRef = useRef(null);
    const leadImportInputRef = useRef(null);
    const backupImportInputRef = useRef(null);
    const exposeOcrInputRef = useRef(null);
    const formImageInputRef = useRef(null);
    const formDocInputRef = useRef(null);
    const leadOcrInputRef = useRef(null);
    const editImageInputRef = useRef(null);
    const editDocInputRef = useRef(null);

    const scrollToCompareTable = () => {
        setActiveTab("vergleich");
        setTimeout(() => {
            compareTableRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }, 50);
    };

    const showFeedback = (type, text) => {
        setFeedback({ type, text });
        setTimeout(() => {
            setFeedback((curr) => (curr?.text === text ? null : curr));
        }, 4000);
    };

    const checkEmailValid = (value) => {
        const trimmed = value.trim();
        if (!trimmed) {
            setEmailError(isIt ? "Inserisci un indirizzo e-mail" : "Bitte eine E-Mail-Adresse eingeben");
            return false;
        }
        if (!validator.isEmail(trimmed)) {
            setEmailError(isIt ? "Indirizzo e-mail non valido" : "Bitte geben Sie eine gültige E-Mail-Adresse ein");
            return false;
        }
        setEmailError("");
        return true;
    };

    const handleEmailChange = (e) => {
        const value = e.target.value;
        setLeadEmail(value);
        if (!value.trim()) {
            setEmailError("");
        } else {
            checkEmailValid(value);
        }
    };

    const handleUserScore = (id, stars, deltaVote = 0) => {
        setUserRatings((prev) => {
            const existing = prev[id] || { stars: 4, votes: 0 };
            const nextStars = stars !== null ? stars : existing.stars;
            const autoVote = stars !== null && existing.votes === 0 ? 1 : 0;
            const nextVotes = Math.max(0, existing.votes + deltaVote + autoVote);
            const updated = {
                ...prev,
                [id]: {
                    stars: nextStars,
                    votes: nextVotes,
                    updatedAt: new Date().toISOString()
                }
            };
            if (typeof onRateInserat === "function") {
                onRateInserat(id, updated[id]);
            }
            return updated;
        });
    };

    const handleResetRating = (id) => {
        setUserRatings((prev) => {
            const copy = { ...prev };
            delete copy[id];
            if (typeof onRateInserat === "function") {
                onRateInserat(id, null);
            }
            return copy;
        });
    };

    const toggleCompareSelection = (id) => {
        setSelectedCompareIds((prev) => {
            if (prev.includes(id)) return prev.filter((item) => item !== id);
            if (prev.length >= 4) return [...prev.slice(1), id];
            return [...prev, id];
        });
    };

    const evaluatedInserate = useMemo(() => {
        const enriched = inserate.map((item) => {
            const priceNum = parseNumber(item.preis);
            const areaNum = parseNumber(item.flaeche);
            const pricePerSqm = priceNum > 0 && areaNum > 0 ? Math.round(priceNum / areaNum) : null;

            const baseRating = typeof item.rating === "number" ? item.rating : 3.8;
            const baseVotes = typeof item.votes === "number" ? item.votes : 1;
            const local = userRatings[item.id];

            const localVotes = local ? local.votes : 0;
            const totalVotes = baseVotes + localVotes;

            const avgRating =
                local && local.stars
                    ? Number(
                        (
                            (baseRating * baseVotes + local.stars * Math.max(1, localVotes)) /
                            (baseVotes + Math.max(1, localVotes))
                        ).toFixed(2)
                    )
                    : Number(baseRating.toFixed(2));

            const ratingScore = (avgRating / 5) * 65;
            const voteScore = Math.min(20, Math.log10(totalVotes + 1) * 12);
            const sqmScore =
                pricePerSqm !== null
                    ? Math.max(0, Math.min(15, 15 - ((pricePerSqm - 4500) / 10000) * 15))
                    : 7.5;

            const rankingScore = Number((ratingScore + voteScore + sqmScore).toFixed(1));
            const hasSiaReport = Array.isArray(item.documents)
                ? item.documents.some((doc) => doc.category === "SIA-358-Prüfbericht")
                : false;

            return {
                ...item,
                priceNum,
                areaNum,
                pricePerSqm,
                avgRating,
                totalVotes,
                localVotes,
                userStars: local?.stars ?? null,
                rankingScore,
                hasSiaReport
            };
        });

        const sorted = [...enriched].sort((a, b) => {
            if (sortBy === "rating") return b.avgRating - a.avgRating || b.totalVotes - a.totalVotes;
            if (sortBy === "votes") return b.totalVotes - a.totalVotes || b.avgRating - a.avgRating;
            if (sortBy === "pricePerSqm") {
                if (a.pricePerSqm === null) return 1;
                if (b.pricePerSqm === null) return -1;
                return a.pricePerSqm - b.pricePerSqm;
            }
            return b.rankingScore - a.rankingScore;
        });

        return sorted.map((item, idx) => ({
            ...item,
            rank: idx + 1
        }));
    }, [inserate, userRatings, sortBy]);

    const totalCount = inserate.length;
    const activeCount = inserate.filter((item) => (item.status || "Aktiv") === "Aktiv").length;
    const reservedCount = inserate.filter((item) => item.status === "Reserviert").length;
    const soldCount = inserate.filter((item) => item.status === "Verkauft").length;
    const totalVolume = inserate.reduce((acc, curr) => acc + parseNumber(curr.preis), 0);
    const totalMetallbauPotential = inserate.reduce(
        (acc, curr) => acc + parseNumber(curr.metallbauBudget),
        0
    );

    const todayIso = new Date().toISOString().slice(0, 10);
    const openLeadsCount = leads.filter((l) => l.status === "Neu" || l.status === "In Prüfung").length;
    const dueLeadsCount = leads.filter(
        (l) =>
            l.followUpDate &&
            l.followUpDate <= todayIso &&
            l.status !== "Abgeschlossen" &&
            l.status !== "Abgesagt"
    ).length;

    const topRankedItem = evaluatedInserate[0] || null;

    const comparePool = useMemo(() => {
        if (selectedCompareIds.length > 0) {
            return evaluatedInserate.filter((item) => selectedCompareIds.includes(item.id));
        }
        return evaluatedInserate.slice(0, 3);
    }, [evaluatedInserate, selectedCompareIds]);

    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (!formTitle.trim()) {
            showFeedback("error", isIt ? "Inserisci un titolo valido" : "Bitte geben Sie einen Objekttitel ein");
            return;
        }

        const newItem = {
            id: Date.now(),
            title: formTitle.trim(),
            ort: formOrt.trim() || "Locarno TI",
            preis: formPreis.includes("CHF") ? formPreis : `${formPreis || "Auf Anfrage"} CHF`,
            zimmer: formZimmer,
            flaeche: formFlaeche.includes("m²") ? formFlaeche : `${formFlaeche || "100"} m²`,
            personen: `${formPersonen || "4"} Personen`,
            tag: formTag,
            status: formStatus,
            verantwortlich: formVerantwortlich,
            rating: 4.0,
            votes: 1,
            metallbauNote: formMetallbauNote.trim() || "Geländer nach SIA 358 & Korrosionsschutz inklusive",
            metallbauBudget: parseNumber(formMetallbauBudget) || 0,
            image: formImages[0] || null,
            gallery: formImages,
            documents: formDocuments
        };

        onCreateInserat?.(newItem);

        setFormTitle("");
        setFormPreis("");
        setFormFlaeche("");
        setFormMetallbauNote("");
        setFormMetallbauBudget("");
        setFormImages([]);
        setFormDocuments([]);
        setOcrSummary("");
        setActiveTab("inserate");
        showFeedback("success", isIt ? "Annuncio creato con successo" : "Neues Inserat erfolgreich erfasst");
    };

    const handleExposeOcrUpload = async (file) => {
        if (!file) return;
        setOcrLoading(true);
        setOcrSummary("");
        try {
            const result = await analyzeUploadedDocument(file, "inserat");
            const d = result.data || {};
            if (d.title) setFormTitle(d.title);
            if (d.ort) setFormOrt(d.ort);
            if (d.preis) setFormPreis(d.preis);
            if (d.zimmer) setFormZimmer(d.zimmer);
            if (d.flaeche) setFormFlaeche(d.flaeche);
            if (d.personen) setFormPersonen(String(d.personen).replace(/[^0-9]/g, "") || "4");
            if (d.tag) setFormTag(d.tag);
            if (d.metallbauNote) setFormMetallbauNote(d.metallbauNote);

            if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
                const dataUrl = await readFileAsDataUrl(file);
                setFormDocuments((prev) => [
                    ...prev,
                    {
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        name: file.name,
                        category: "Exposé-PDF",
                        size: file.size || 0,
                        mimeType: file.type || "application/pdf",
                        dataUrl,
                        uploadedAt: new Date().toLocaleDateString("de-CH")
                    }
                ]);
            }

            setOcrSummary(`Erkannt via ${result.source} (${file.name})`);
            showFeedback("success", `Exposé "${file.name}" per OCR ausgelesen & Felder vorausgefüllt`);
        } catch (err) {
            showFeedback("error", err?.message || "OCR-Analyse fehlgeschlagen");
        } finally {
            setOcrLoading(false);
        }
    };

    const handleFormImageUpload = async (fileList, isEditMode = false) => {
        const files = Array.from(fileList || []).filter(
            (f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|jfif)$/i.test(f.name)
        );
        if (files.length === 0) return;
        try {
            const compressed = await Promise.all(files.map((f) => compressImageFileToDataUrl(f)));
            if (isEditMode) {
                setEditingInserat((prev) => {
                    if (!prev) return prev;
                    const existing =
                        Array.isArray(prev.gallery) && prev.gallery.length > 0
                            ? prev.gallery
                            : prev.image
                                ? [prev.image]
                                : [];
                    const nextGallery = [...existing, ...compressed];
                    return {
                        ...prev,
                        image: nextGallery[0] || prev.image,
                        gallery: nextGallery
                    };
                });
            } else {
                setFormImages((prev) => [...prev, ...compressed]);
            }
            showFeedback("success", `${compressed.length} Bild(er) hinzugefügt`);
        } catch {
            showFeedback("error", "Bild-Upload fehlgeschlagen");
        }
    };

    const handleFormDocumentUpload = async (fileList, category, isEditMode = false) => {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;
        try {
            const docs = await Promise.all(
                files.map(async (f) => ({
                    id: Date.now() + Math.floor(Math.random() * 10000),
                    name: f.name,
                    category: category || DOC_CATEGORIES[0],
                    size: f.size || 0,
                    mimeType: f.type || "application/octet-stream",
                    dataUrl: await readFileAsDataUrl(f),
                    uploadedAt: new Date().toLocaleDateString("de-CH")
                }))
            );
            if (isEditMode) {
                setEditingInserat((prev) =>
                    prev ? { ...prev, documents: [...(prev.documents || []), ...docs] } : prev
                );
            } else {
                setFormDocuments((prev) => [...prev, ...docs]);
            }
            showFeedback("success", `${docs.length} Dokument(e) im Objekt-Vault gespeichert`);
        } catch {
            showFeedback("error", "Dokument-Upload fehlgeschlagen");
        }
    };

    const handleSaveEditInserat = (e) => {
        e.preventDefault();
        if (!editingInserat) return;
        if (!String(editingInserat.title || "").trim()) {
            showFeedback("error", "Objekttitel darf nicht leer sein");
            return;
        }
        onUpdateInserat?.(editingInserat.id, {
            ...editingInserat,
            metallbauBudget: parseNumber(editingInserat.metallbauBudget)
        });
        showFeedback("success", `Inserat "${editingInserat.title}" aktualisiert`);
        setEditingInserat(null);
    };

    const handleLeadOcrUpload = async (file) => {
        if (!file) return;
        setLeadOcrLoading(true);
        try {
            const result = await analyzeUploadedDocument(file, "lead");
            const d = result.data || {};
            if (d.name) setLeadName(d.name);
            if (d.email) {
                setLeadEmail(d.email);
                checkEmailValid(d.email);
            }
            if (d.phone) setLeadPhone(d.phone);
            if (d.objektTitle) setLeadObjekt(d.objektTitle);
            if (d.note) setLeadNote(d.note);
            showFeedback("success", `Kontaktdaten aus "${file.name}" (${result.source}) übernommen`);
        } catch (err) {
            showFeedback("error", err?.message || "Lead-OCR fehlgeschlagen");
        } finally {
            setLeadOcrLoading(false);
        }
    };

    const handleBulkImportInserate = async (file) => {
        if (!file) return;
        try {
            const buffer = await file.arrayBuffer();
            const wb = XLSX.read(buffer, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
            let imported = 0;
            rows.forEach((row, idx) => {
                const title = row.Titel || row.title || row.Objekt || row.Objekttitel || "";
                if (!String(title).trim()) return;
                const rawPreis = String(row.Preis || row.preis || row.Kaufpreis || "Auf Anfrage");
                const rawArea = String(row.Flaeche || row["Fläche"] || row.flaeche || "110 m²");
                onCreateInserat?.({
                    id: Date.now() + idx + Math.floor(Math.random() * 1000),
                    title: String(title).trim(),
                    ort: String(row.Ort || row.ort || "Locarno TI").trim(),
                    preis: rawPreis.includes("CHF") ? rawPreis : `${rawPreis} CHF`,
                    zimmer: String(row.Zimmer || row.zimmer || "4.5 Zimmer"),
                    flaeche: rawArea.includes("m²") ? rawArea : `${rawArea} m²`,
                    personen: String(row.Personen || row.personen || "4 Personen"),
                    tag: String(row.Tag || row.tag || "Import"),
                    status: String(row.Status || row.status || "Entwurf"),
                    verantwortlich: String(row.Verantwortlich || row.verantwortlich || "Leitung / Admin"),
                    metallbauNote: String(row["Metallbau-Notiz"] || row.metallbauNote || "Geländer SIA 358 zu prüfen"),
                    metallbauBudget: parseNumber(row["Metallbau-Budget"] || row.metallbauBudget || 0),
                    rating: 4.0,
                    votes: 1
                });
                imported += 1;
            });
            if (imported > 0) {
                showFeedback("success", `${imported} Inserat(e) aus "${file.name}" importiert`);
            } else {
                showFeedback("error", "Keine gültigen Inserat-Zeilen (Spalte 'Titel') gefunden");
            }
        } catch (err) {
            showFeedback("error", err?.message || "Excel/CSV-Import fehlgeschlagen");
        }
    };

    const handleBulkImportLeads = async (file) => {
        if (!file) return;
        try {
            const buffer = await file.arrayBuffer();
            const wb = XLSX.read(buffer, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
            let imported = 0;
            rows.forEach((row, idx) => {
                const name = String(row.Name || row.name || row.Firma || "").trim();
                const email = String(row.Email || row["E-Mail"] || row.email || "").trim();
                if (!name || !validator.isEmail(email)) return;
                onAddLead?.({
                    id: Date.now() + idx + Math.floor(Math.random() * 1000),
                    name,
                    email,
                    phone: String(row.Telefon || row.phone || "+41 91 000 00 00"),
                    objektTitle: String(row.Objekt || row.objektTitle || "Importierte Anfrage"),
                    status: String(row.Status || row.status || "Neu"),
                    verantwortlich: String(row.Verantwortlich || "Leitung / Admin"),
                    followUpDate: String(row.FollowUp || row.followUpDate || ""),
                    date: new Date().toLocaleDateString("de-CH"),
                    note: String(row.Notiz || row.note || "Excel/CSV-Import")
                });
                imported += 1;
            });
            if (imported > 0) {
                showFeedback("success", `${imported} Lead(s) aus "${file.name}" importiert`);
            } else {
                showFeedback("error", "Keine gültigen Leads (Spalten 'Name' & 'Email') gefunden");
            }
        } catch (err) {
            showFeedback("error", err?.message || "Lead-Import fehlgeschlagen");
        }
    };

    const handleExportJsonBackup = () => {
        const payload = {
            exportedAt: new Date().toISOString(),
            inserate,
            leads
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `titocci-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        showFeedback("success", "JSON-Backup heruntergeladen");
    };

    const handleImportJsonBackup = async (file) => {
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (!Array.isArray(parsed.inserate) && !Array.isArray(parsed.leads)) {
                showFeedback("error", "Ungültiges Backup-Format");
                return;
            }
            if (typeof onImportBackup === "function") {
                onImportBackup(parsed);
            } else {
                (parsed.inserate || []).forEach((item) => onCreateInserat?.(item));
                (parsed.leads || []).forEach((lead) => onAddLead?.(lead));
            }
            showFeedback(
                "success",
                `Backup geladen (${parsed.inserate?.length || 0} Inserate, ${parsed.leads?.length || 0} Leads)`
            );
        } catch {
            showFeedback("error", "JSON-Backup konnte nicht gelesen werden");
        }
    };

    const handleExportSqliteBackup = async () => {
        try {
            const SQL = await initSqlJs({
                locateFile: (file) => `/${file}`
            });
            const db = new SQL.Database();
            db.run(`
                CREATE TABLE inserate (id INTEGER PRIMARY KEY, title TEXT, ort TEXT, preis TEXT, zimmer TEXT, flaeche TEXT, status TEXT, verantwortlich TEXT, metallbau_note TEXT, metallbau_budget REAL);
                CREATE TABLE leads (id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT, objekt_title TEXT, status TEXT, verantwortlich TEXT, follow_up_date TEXT, note TEXT);
            `);
            inserate.forEach((item) => {
                db.run("INSERT INTO inserate VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
                    item.id,
                    item.title || "",
                    item.ort || "",
                    item.preis || "",
                    item.zimmer || "",
                    item.flaeche || "",
                    item.status || "Aktiv",
                    item.verantwortlich || "Leitung / Admin",
                    item.metallbauNote || "",
                    parseNumber(item.metallbauBudget)
                ]);
            });
            leads.forEach((lead) => {
                db.run("INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
                    lead.id,
                    lead.name || "",
                    lead.email || "",
                    lead.phone || "",
                    lead.objektTitle || "",
                    lead.status || "Neu",
                    lead.verantwortlich || "Leitung / Admin",
                    lead.followUpDate || "",
                    lead.note || ""
                ]);
            });
            const binary = db.export();
            const blob = new Blob([binary], { type: "application/x-sqlite3" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `titocci-portfolio-${new Date().toISOString().slice(0, 10)}.sqlite`;
            link.click();
            URL.revokeObjectURL(url);
            db.close?.();
            showFeedback("success", "SQLite-Datenbank (.sqlite) exportiert");
        } catch {
            showFeedback("error", "SQLite-Export im Browser nicht verfügbar");
        }
    };

    const handleAddLeadSubmit = (e) => {
        e.preventDefault();
        const isNameValid = Boolean(leadName.trim());
        const isEmailValid = checkEmailValid(leadEmail);

        if (!isNameValid || !isEmailValid) {
            if (!isNameValid) {
                showFeedback("error", isIt ? "Inserisci un nome valido" : "Bitte geben Sie einen Namen ein");
            } else if (!isEmailValid) {
                emailInputRef.current?.focus();
            }
            return;
        }

        const newLead = {
            id: Date.now(),
            name: leadName.trim(),
            email: leadEmail.trim(),
            phone: leadPhone.trim() || "+41 91 000 00 00",
            objektTitle: leadObjekt || inserate[0]?.title || "Allgemeine Anfrage",
            status: "Neu",
            verantwortlich: "Leitung / Admin",
            followUpDate: leadFollowUp,
            date: new Date().toLocaleDateString("de-CH"),
            note: leadNote.trim() || "Direkte Anfrage über Portal"
        };

        onAddLead?.(newLead);
        setLeadName("");
        setLeadEmail("");
        setLeadPhone("");
        setLeadFollowUp("");
        setLeadNote("");
        setEmailError("");
        showFeedback("success", isIt ? "Lead aggiunto con successo" : "Interessent erfolgreich erfasst");
    };

    const buildLeadMailtoHref = (lead) => {
        const subject = isIt
            ? `Titocci Metalcostruzioni & Immobiliare – ${lead.objektTitle || "Richiesta"}`
            : `Titocci Metalcostruzioni & Immobilien – ${lead.objektTitle || "Ihre Anfrage"}`;
        const body = isIt
            ? `Gentile ${lead.name},\n\ngrazie per il vostro interesse per "${lead.objektTitle}". Restiamo a disposizione per una visita o una consulenza sulle opere in metallo (SIA 358).\n\nCordiali saluti,\nTitocci Metalcostruzioni SAGL`
            : `Guten Tag ${lead.name},\n\nvielen Dank für Ihr Interesse am Objekt "${lead.objektTitle}". Gerne senden wir Ihnen das detaillierte Exposé inklusive Metallbau-Einschätzung (SIA 358) zu.\n\nFreundliche Grüsse\nTitocci Metalcostruzioni SAGL`;
        return `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    const handlePrintCompareSheet = () => {
        if (comparePool.length === 0) return;
        const win = window.open("", "_blank", "width=960,height=720");
        if (!win) {
            showFeedback("error", "Pop-up-Blocker verhindert die Druckansicht");
            return;
        }
        const rowsHtml = comparePool
            .map(
                (item) => `
                <tr>
                    <td><strong>#${item.rank} ${item.title}</strong><br/><small>${item.ort}</small></td>
                    <td>${item.preis}</td>
                    <td>${item.pricePerSqm ? `CHF ${item.pricePerSqm.toLocaleString("de-CH")}/m²` : "–"}</td>
                    <td>${item.zimmer} / ${item.flaeche}</td>
                    <td>${item.avgRating} ★ (${item.totalVotes})</td>
                    <td>${item.hasSiaReport ? "SIA-358 OK" : "Prüfung offen"}<br/><small>${item.metallbauNote || ""}</small></td>
                </tr>`
            )
            .join("");

        win.document.write(`
            <!doctype html>
            <html lang="${lang}">
            <head>
                <meta charset="utf-8" />
                <title>Titocci Objektvergleich</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #111; padding: 28px; }
                    h1 { margin: 0 0 4px; color: #1d4ed8; font-size: 20px; }
                    p { margin: 0 0 18px; color: #555; font-size: 12px; }
                    table { width: 100%; border-collapse: collapse; font-size: 12px; }
                    th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; vertical-align: top; }
                    th { background: #eff6ff; }
                </style>
            </head>
            <body>
                <h1>Titocci Metalcostruzioni SAGL – Objekt- & Metallbau-Vergleich</h1>
                <p>Erstellt am ${new Date().toLocaleDateString("de-CH")} • ${comparePool.length} Objekte</p>
                <table>
                    <thead>
                        <tr>
                            <th>Objekt</th>
                            <th>Kaufpreis</th>
                            <th>Preis / m²</th>
                            <th>Fläche</th>
                            <th>Bewertung</th>
                            <th>SIA 358 & Metallbau</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
                <script>window.onload = function() { window.print(); };</script>
            </body>
            </html>
        `);
        win.document.close();
    };

    const filteredInserate = evaluatedInserate.filter((item) => {
        const itemStatus = item.status || "Aktiv";
        const matchesStatus = statusFilter === "alle" || itemStatus === statusFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesQuery =
            !q ||
            String(item.title || "").toLowerCase().includes(q) ||
            String(item.ort || "").toLowerCase().includes(q) ||
            String(item.metallbauNote || "").toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
    });

    const filteredLeads = leads.filter((lead) => {
        const st = lead.status || "Neu";
        return leadStatusFilter === "alle" || st === leadStatusFilter;
    });

    const statusBadgeClass = (status) => {
        switch (status) {
            case "Aktiv":
                return "bg-emerald-50 text-emerald-700 border-emerald-200";
            case "Reserviert":
                return "bg-amber-50 text-amber-700 border-amber-200";
            case "Verkauft":
                return "bg-slate-100 text-slate-700 border-slate-300";
            default:
                return "bg-blue-50 text-blue-700 border-blue-200";
        }
    };

    return (
        <div className="space-y-6 text-slate-900">
            {/* Hidden File Inputs für Imports / OCR */}
            <input
                ref={bulkImportInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                    handleBulkImportInserate(e.target.files?.[0]);
                    e.target.value = "";
                }}
            />
            <input
                ref={leadImportInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                    handleBulkImportLeads(e.target.files?.[0]);
                    e.target.value = "";
                }}
            />
            <input
                ref={backupImportInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                    handleImportJsonBackup(e.target.files?.[0]);
                    e.target.value = "";
                }}
            />

            {/* Feedback-Toast */}
            {feedback && (
                <div
                    role="status"
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
                        feedback.type === "error"
                            ? "border-blue-300 bg-blue-50 text-blue-900"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {feedback.type === "error" ? (
                            <AlertCircle className="h-4 w-4 shrink-0 text-blue-700" />
                        ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                        )}
                        <span>{feedback.text}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="rounded p-1 hover:bg-black/5"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Header & Backup-Toolbar */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
                <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
                        <Building2 className="h-4 w-4" />
                        <span>Titocci Metalcostruzioni SAGL • Makler- & SIA-358-Cockpit</span>
                    </div>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900">
                        {isIt ? "Gestione Immobiliare & Clienti" : "Immobilien-, Lead- & Metallbau-Verwaltung"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        {isIt
                            ? "Gestisci annunci, valutazioni, documenti SIA 358 e richieste."
                            : "Objekte bewerten, Exposés per OCR erfassen, SIA-358-Prüfberichte verwalten und Leads nachverfolgen."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => bulkImportInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Excel/CSV Import</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleExportJsonBackup}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Download className="h-3.5 w-3.5" />
                        <span>JSON Backup</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => backupImportInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Upload className="h-3.5 w-3.5" />
                        <span>JSON Laden</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleExportSqliteBackup}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                        <Database className="h-3.5 w-3.5" />
                        <span>SQLite Export</span>
                    </button>
                </div>
            </div>

            {/* KPI-Leiste */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-medium text-slate-500">Portfolio-Volumen ({totalCount} Objekte)</div>
                    <div className="mt-1 text-xl font-bold text-slate-900">{formatChf(totalVolume)}</div>
                    <div className="mt-1 text-xs text-slate-500">
                        {activeCount} Aktiv • {reservedCount} Reserviert • {soldCount} Verkauft
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-medium text-slate-500">Metallbau-Potenzial (SIA 358)</div>
                    <div className="mt-1 text-xl font-bold text-blue-700">{formatChf(totalMetallbauPotential)}</div>
                    <div className="mt-1 text-xs text-slate-500">Geschätztes Auftragsvolumen</div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-medium text-slate-500">Offene Interessenten / Leads</div>
                    <div className="mt-1 text-xl font-bold text-slate-900">
                        {openLeadsCount} <span className="text-sm font-normal text-slate-500">von {leads.length}</span>
                    </div>
                    <div className="mt-1 text-xs text-amber-700">
                        {dueLeadsCount > 0 ? `${dueLeadsCount} Follow-up(s) fällig` : "Keine überfälligen Follow-ups"}
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">Top-Objekt im Ranking</span>
                        <Trophy className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-1 truncate text-base font-bold text-slate-900">
                        {topRankedItem ? topRankedItem.title : "–"}
                    </div>
                    <button
                        type="button"
                        onClick={scrollToCompareTable}
                        className="mt-1 text-xs font-semibold text-blue-700 hover:underline"
                    >
                        {topRankedItem
                            ? `Score ${topRankedItem.rankingScore} • Vergleich öffnen →`
                            : "Objekte vergleichen →"}
                    </button>
                </div>
            </div>

            {/* Haupt-Navigation (Tabs) */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                {[
                    { id: "inserate", label: `Objekte & Bewertungen (${totalCount})`, icon: Building2 },
                    { id: "neu", label: "Neues Inserat + OCR", icon: PlusCircle },
                    { id: "vergleich", label: `Vergleich (${comparePool.length})`, icon: Trophy },
                    { id: "leads", label: `Interessenten / Leads (${leads.length})`, icon: Users }
                ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                                active
                                    ? "bg-blue-700 text-white shadow-sm"
                                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: INSERATE & BEWERTUNGEN */}
            {activeTab === "inserate" && (
                <div className="space-y-4">
                    {/* Filter-, Such- und Sortier-Leiste */}
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Objekt, Ort oder SIA-358-Notiz suchen..."
                                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                aria-label="Status filtern"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
                            >
                                <option value="alle">Alle Status ({totalCount})</option>
                                {STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>

                            <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2">
                                <ArrowUpDown className="h-4 w-4 text-slate-500" />
                                <select
                                    aria-label="Sortierung wählen"
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="bg-transparent text-sm text-slate-700 focus:outline-none"
                                >
                                    <option value="ranking">Ranking-Score</option>
                                    <option value="rating">Beste Bewertung (★)</option>
                                    <option value="votes">Meiste Stimmen</option>
                                    <option value="pricePerSqm">Preis / m² (aufsteigend)</option>
                                </select>
                            </div>

                            {selectedCompareIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={scrollToCompareTable}
                                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                    Auswahl vergleichen ({selectedCompareIds.length}/4)
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Objekt-Karten */}
                    {filteredInserate.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                            Keine Inserate für diese Filterauswahl gefunden.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            {filteredInserate.map((item) => {
                                const isSelectedCompare = selectedCompareIds.includes(item.id);
                                return (
                                    <div
                                        key={item.id}
                                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                                    >
                                        <div>
                                            {/* Kopfzeile mit Rang, Titel, Vergleich-Checkbox */}
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-start gap-3">
                                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                                                        #{item.rank}
                                                    </span>
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <h3 className="text-base font-bold text-slate-900">
                                                                {item.title}
                                                            </h3>
                                                            {item.tag && (
                                                                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                                                                    {item.tag}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-500">
                                                            {item.ort} • {item.zimmer} • {item.flaeche}
                                                        </p>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleCompareSelection(item.id)}
                                                    title="Für Vergleich vormerken (max. 4)"
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                                >
                                                    {isSelectedCompare ? (
                                                        <CheckSquare className="h-4 w-4 text-blue-700" />
                                                    ) : (
                                                        <Square className="h-4 w-4 text-slate-400" />
                                                    )}
                                                    <span>Vergleich</span>
                                                </button>
                                            </div>

                                            {/* Preis & Kennzahlen */}
                                            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                                                <div>
                                                    <span className="text-slate-500">Kaufpreis</span>
                                                    <div className="mt-0.5 font-bold text-slate-900">{item.preis}</div>
                                                </div>
                                                <div>
                                                    <span className="text-slate-500">Preis / m²</span>
                                                    <div className="mt-0.5 font-bold text-slate-900">
                                                        {item.pricePerSqm
                                                            ? `CHF ${item.pricePerSqm.toLocaleString("de-CH")}`
                                                            : "–"}
                                                    </div>
                                                </div>
                                                <div>
                                                    <span className="text-slate-500">Score</span>
                                                    <div className="mt-0.5 font-bold text-blue-700">
                                                        {item.rankingScore} / 100
                                                    </div>
                                                </div>
                                            </div>

                                            {/* SIA 358 & Metallbau-Hinweis */}
                                            <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                                                <div className="flex items-start gap-2">
                                                    <ShieldCheck
                                                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                                                            item.hasSiaReport ? "text-emerald-600" : "text-amber-600"
                                                        }`}
                                                    />
                                                    <div>
                                                        <div className="font-semibold text-slate-800">
                                                            {item.hasSiaReport
                                                                ? "SIA-358-Prüfbericht hinterlegt"
                                                                : "SIA-358-Prüfung ausstehend"}
                                                            {item.metallbauBudget > 0 &&
                                                                ` • Budget: ${formatChf(item.metallbauBudget)}`}
                                                        </div>
                                                        <div className="mt-0.5 text-slate-600">
                                                            {item.metallbauNote || "Keine Metallbau-Notiz"}
                                                        </div>
                                                    </div>
                                                </div>
                                                {typeof onOpenMetallbauOfferte === "function" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenMetallbauOfferte(item)}
                                                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                                    >
                                                        <Wrench className="h-3.5 w-3.5" />
                                                        <span>Offerte</span>
                                                    </button>
                                                )}
                                            </div>

                                            {/* Bewertung & Votes */}
                                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                                <div className="flex items-center gap-1">
                                                    {[1, 2, 3, 4, 5].map((starVal) => {
                                                        const filled =
                                                            (item.userStars ?? Math.round(item.avgRating)) >= starVal;
                                                        return (
                                                            <button
                                                                key={starVal}
                                                                type="button"
                                                                onClick={() => handleUserScore(item.id, starVal, 0)}
                                                                title={`${starVal} Sterne vergeben`}
                                                                className="rounded p-0.5 hover:scale-110"
                                                            >
                                                                <Star
                                                                    className={`h-4 w-4 ${
                                                                        filled
                                                                            ? "fill-amber-400 text-amber-400"
                                                                            : "text-slate-300"
                                                                    }`}
                                                                />
                                                            </button>
                                                        );
                                                    })}
                                                    <span className="ml-1 text-xs font-semibold text-slate-700">
                                                        {item.avgRating} ({item.totalVotes})
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, null, 1)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                                                    >
                                                        <ThumbsUp className="h-3.5 w-3.5" />
                                                        <span>+1 Stimme</span>
                                                    </button>
                                                    {userRatings[item.id] && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetRating(item.id)}
                                                            title="Eigene Bewertung zurücksetzen"
                                                            className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50"
                                                        >
                                                            <RotateCcw className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Dropdowns (Status & Zuständigkeit) + Aktions-Buttons */}
                                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <select
                                                    aria-label="Objektstatus ändern"
                                                    value={item.status || "Aktiv"}
                                                    onChange={(e) => {
                                                        const nextStatus = e.target.value;
                                                        onUpdateStatus?.(item.id, nextStatus);
                                                        onUpdateInserat?.(item.id, { ...item, status: nextStatus });
                                                        showFeedback("success", `Status auf "${nextStatus}" geändert`);
                                                    }}
                                                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${statusBadgeClass(
                                                        item.status || "Aktiv"
                                                    )}`}
                                                >
                                                    {STATUS_OPTIONS.map((st) => (
                                                        <option key={st} value={st}>
                                                            {st}
                                                        </option>
                                                    ))}
                                                </select>

                                                <select
                                                    aria-label="Zuständigkeit zuweisen"
                                                    value={item.verantwortlich || OWNER_OPTIONS[0]}
                                                    onChange={(e) => {
                                                        const nextOwner = e.target.value;
                                                        onAssignOwner?.(item.id, nextOwner);
                                                        onUpdateInserat?.(item.id, {
                                                            ...item,
                                                            verantwortlich: nextOwner
                                                        });
                                                        showFeedback("success", `Zugewiesen an: ${nextOwner}`);
                                                    }}
                                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                                                >
                                                    {OWNER_OPTIONS.map((owner) => (
                                                        <option key={owner} value={owner}>
                                                            {owner}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingInserat({ ...item })}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                    <span>Bearbeiten</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onDeleteInserat?.(item.id);
                                                        showFeedback("success", `Inserat "${item.title}" gelöscht`);
                                                    }}
                                                    title="Inserat löschen"
                                                    className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: NEUES INSERAT + OCR & DOKUMENT-VAULT */}
            {activeTab === "neu" && (
                <form
                    onSubmit={handleCreateSubmit}
                    className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                    <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900">Neues Immobilien-Inserat erfassen</h3>
                            <p className="text-xs text-slate-500">
                                Optional PDF-Exposé hochladen – die Felder werden automatisch per OCR ausgefüllt.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <input
                                ref={exposeOcrInputRef}
                                type="file"
                                accept=".pdf,image/*"
                                className="hidden"
                                onChange={(e) => {
                                    handleExposeOcrUpload(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                            <button
                                type="button"
                                disabled={ocrLoading}
                                onClick={() => exposeOcrInputRef.current?.click()}
                                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                                <Sparkles className="h-4 w-4 text-amber-400" />
                                <span>{ocrLoading ? "OCR analysiert..." : "Exposé per OCR auslesen"}</span>
                            </button>
                        </div>
                    </div>

                    {ocrSummary && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                            {ocrSummary}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Objekttitel *</label>
                            <input
                                type="text"
                                required
                                value={formTitle}
                                onChange={(e) => setFormTitle(e.target.value)}
                                placeholder="z. B. Moderne Attikawohnung mit Panoramaterrasse"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Ort / Region</label>
                            <input
                                type="text"
                                value={formOrt}
                                onChange={(e) => setFormOrt(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Kaufpreis (CHF)</label>
                            <input
                                type="text"
                                value={formPreis}
                                onChange={(e) => setFormPreis(e.target.value)}
                                placeholder="1'250'000"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Zimmer</label>
                            <select
                                value={formZimmer}
                                onChange={(e) => setFormZimmer(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            >
                                {ZIMMER_OPTIONS.map((z) => (
                                    <option key={z} value={z}>
                                        {z}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Wohnfläche (m²)</label>
                            <input
                                type="text"
                                value={formFlaeche}
                                onChange={(e) => setFormFlaeche(e.target.value)}
                                placeholder="135"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Personen / Belegung</label>
                            <input
                                type="number"
                                min="1"
                                max="20"
                                value={formPersonen}
                                onChange={(e) => setFormPersonen(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Highlight-Tag</label>
                            <select
                                value={formTag}
                                onChange={(e) => setFormTag(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            >
                                {TAG_OPTIONS.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                            <select
                                value={formStatus}
                                onChange={(e) => setFormStatus(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            >
                                {STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Verantwortlich</label>
                            <select
                                value={formVerantwortlich}
                                onChange={(e) => setFormVerantwortlich(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            >
                                {OWNER_OPTIONS.map((o) => (
                                    <option key={o} value={o}>
                                        {o}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Metallbau-Budget (CHF)
                            </label>
                            <input
                                type="text"
                                value={formMetallbauBudget}
                                onChange={(e) => setFormMetallbauBudget(e.target.value)}
                                placeholder="28'000"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div className="md:col-span-2 lg:col-span-3">
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Metallbau- & SIA-358-Spezifikation
                            </label>
                            <input
                                type="text"
                                value={formMetallbauNote}
                                onChange={(e) => setFormMetallbauNote(e.target.value)}
                                placeholder="z. B. Glasgeländer Terrasse nach SIA 358, CNS V4A Handlauf"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Bilder & Dokumente Upload */}
                    <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-800">
                                    Objektbilder ({formImages.length})
                                </span>
                                <input
                                    ref={formImageInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => {
                                        handleFormImageUpload(e.target.files, false);
                                        e.target.value = "";
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={() => formImageInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    <ImagePlus className="h-3.5 w-3.5" />
                                    <span>Fotos wählen</span>
                                </button>
                            </div>
                            {formImages.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {formImages.map((img, idx) => (
                                        <div key={idx} className="relative h-14 w-14 overflow-hidden rounded-lg border">
                                            <img src={img} alt="" className="h-full w-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setFormImages((prev) => prev.filter((_, i) => i !== idx))
                                                }
                                                className="absolute right-0.5 top-0.5 rounded bg-black/70 p-0.5 text-white"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                    Objekt-Vault ({formDocuments.length})
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <select
                                        value={docCategory}
                                        onChange={(e) => setDocCategory(e.target.value)}
                                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                    >
                                        {DOC_CATEGORIES.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        ref={formDocInputRef}
                                        type="file"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            handleFormDocumentUpload(e.target.files, docCategory, false);
                                            e.target.value = "";
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => formDocInputRef.current?.click()}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        <FileText className="h-3.5 w-3.5" />
                                        <span>Datei</span>
                                    </button>
                                </div>
                            </div>
                            {formDocuments.length > 0 && (
                                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                                    {formDocuments.map((doc) => (
                                        <li key={doc.id} className="flex items-center justify-between">
                                            <span className="truncate">
                                                [{doc.category}] {doc.name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setFormDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                                                }
                                                className="text-blue-700 hover:underline"
                                            >
                                                Entfernen
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab("inserate")}
                            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Abbrechen
                        </button>
                        <button
                            type="submit"
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                        >
                            <Save className="h-4 w-4" />
                            <span>Inserat speichern</span>
                        </button>
                    </div>
                </form>
            )}

            {/* TAB 3: OBJEKT-VERGLEICH */}
            {activeTab === "vergleich" && (
                <div
                    ref={compareTableRef}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900">
                                Objekt- & Metallbau-Vergleich ({comparePool.length} Objekte)
                            </h3>
                            <p className="text-xs text-slate-500">
                                {selectedCompareIds.length > 0
                                    ? "Zeigt Ihre manuell ausgewählten Vergleichsobjekte."
                                    : "Zeigt automatisch die Top 3 Objekte nach Ranking-Score."}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            {selectedCompareIds.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedCompareIds([])}
                                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Auswahl zurücksetzen
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handlePrintCompareSheet}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                                <Printer className="h-4 w-4" />
                                <span>Vergleich drucken / PDF</span>
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                                <th className="p-3">Kriterium</th>
                                {comparePool.map((item) => (
                                    <th key={item.id} className="p-3 font-bold text-slate-900">
                                        #{item.rank} {item.title}
                                    </th>
                                ))}
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">Standort</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3">
                                        {item.ort}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">Kaufpreis</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3 font-bold text-slate-900">
                                        {item.preis}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">Preis / m²</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3">
                                        {item.pricePerSqm
                                            ? `CHF ${item.pricePerSqm.toLocaleString("de-CH")}/m²`
                                            : "–"}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">Zimmer / Fläche</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3">
                                        {item.zimmer} • {item.flaeche}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">Bewertung & Score</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3">
                                        {item.avgRating} ★ ({item.totalVotes} Stimmen) • Score {item.rankingScore}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="p-3 font-semibold text-slate-600">SIA 358 & Metallbau</td>
                                {comparePool.map((item) => (
                                    <td key={item.id} className="p-3">
                                            <span
                                                className={`inline-block rounded px-2 py-0.5 font-semibold ${
                                                    item.hasSiaReport
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-amber-50 text-amber-700"
                                                }`}
                                            >
                                                {item.hasSiaReport ? "SIA-358 OK" : "Prüfung offen"}
                                            </span>
                                        <div className="mt-1 text-slate-600">{item.metallbauNote}</div>
                                    </td>
                                ))}
                            </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 4: INTERESSENTEN / LEADS */}
            {activeTab === "leads" && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {/* Linke Spalte: Neuer Lead + OCR */}
                    <form
                        onSubmit={handleAddLeadSubmit}
                        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">Neuen Lead erfassen</h3>
                            <input
                                ref={leadOcrInputRef}
                                type="file"
                                accept=".pdf,image/*"
                                className="hidden"
                                onChange={(e) => {
                                    handleLeadOcrUpload(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                            <button
                                type="button"
                                disabled={leadOcrLoading}
                                onClick={() => leadOcrInputRef.current?.click()}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                                <span>{leadOcrLoading ? "Liest..." : "Visitenkarte OCR"}</span>
                            </button>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Name / Firma *</label>
                            <input
                                type="text"
                                required
                                value={leadName}
                                onChange={(e) => setLeadName(e.target.value)}
                                placeholder="Marco Bernasconi"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">E-Mail *</label>
                            <input
                                ref={emailInputRef}
                                type="email"
                                required
                                value={leadEmail}
                                onChange={handleEmailChange}
                                placeholder="kunde@beispiel.ch"
                                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                                    emailError ? "border-blue-600 bg-blue-50/40" : "border-slate-300 focus:border-blue-600"
                                }`}
                            />
                            {emailError && <p className="mt-1 text-xs text-blue-700">{emailError}</p>}
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Telefon</label>
                            <input
                                type="text"
                                value={leadPhone}
                                onChange={(e) => setLeadPhone(e.target.value)}
                                placeholder="+41 79 000 00 00"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Interessiertes Objekt</label>
                            <select
                                value={leadObjekt}
                                onChange={(e) => setLeadObjekt(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            >
                                <option value="">-- Objekt wählen --</option>
                                {inserate.map((ins) => (
                                    <option key={ins.id} value={ins.title}>
                                        {ins.title} ({ins.ort})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Follow-up Datum</label>
                            <input
                                type="date"
                                value={leadFollowUp}
                                onChange={(e) => setLeadFollowUp(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">Notiz</label>
                            <textarea
                                rows={2}
                                value={leadNote}
                                onChange={(e) => setLeadNote(e.target.value)}
                                placeholder="Wünsche zu Besichtigung oder Metallbau..."
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <button
                            type="submit"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                        >
                            <PlusCircle className="h-4 w-4" />
                            <span>Interessent speichern</span>
                        </button>
                    </form>

                    {/* Rechte Spalte: Lead-Liste */}
                    <div className="space-y-4 lg:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <select
                                aria-label="Lead-Status filtern"
                                value={leadStatusFilter}
                                onChange={(e) => setLeadStatusFilter(e.target.value)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
                            >
                                <option value="alle">Alle Lead-Status ({leads.length})</option>
                                {LEAD_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                onClick={() => leadImportInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                                <Upload className="h-3.5 w-3.5" />
                                <span>Leads Excel/CSV Import</span>
                            </button>
                        </div>

                        {filteredLeads.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                                Keine Interessenten in dieser Ansicht vorhanden.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filteredLeads.map((lead) => {
                                    const isOverdue =
                                        lead.followUpDate &&
                                        lead.followUpDate <= todayIso &&
                                        lead.status !== "Abgeschlossen" &&
                                        lead.status !== "Abgesagt";
                                    return (
                                        <div
                                            key={lead.id}
                                            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-bold text-slate-900">{lead.name}</h4>
                                                        {isOverdue && (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                                                <CalendarClock className="h-3 w-3" />
                                                                Follow-up fällig ({lead.followUpDate})
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500">
                                                        {lead.email} • {lead.phone} • Objekt:{" "}
                                                        <strong className="text-slate-700">{lead.objektTitle}</strong>
                                                    </p>
                                                    {lead.note && (
                                                        <p className="mt-1.5 text-xs text-slate-600">{lead.note}</p>
                                                    )}
                                                </div>

                                                <a
                                                    href={buildLeadMailtoHref(lead)}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                >
                                                    <Mail className="h-3.5 w-3.5 text-blue-700" />
                                                    <span>Antworten</span>
                                                </a>
                                            </div>

                                            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                                                <select
                                                    aria-label="Lead-Status ändern"
                                                    value={lead.status || "Neu"}
                                                    onChange={(e) => {
                                                        onUpdateLeadStatus?.(lead.id, e.target.value);
                                                        showFeedback("success", `Lead-Status auf "${e.target.value}" gesetzt`);
                                                    }}
                                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                                                >
                                                    {LEAD_STATUS_OPTIONS.map((st) => (
                                                        <option key={st} value={st}>
                                                            {st}
                                                        </option>
                                                    ))}
                                                </select>

                                                <select
                                                    aria-label="Lead-Verantwortlichen zuweisen"
                                                    value={lead.verantwortlich || OWNER_OPTIONS[0]}
                                                    onChange={(e) => {
                                                        onAssignLeadOwner?.(lead.id, e.target.value);
                                                        showFeedback("success", `Lead zugewiesen an: ${e.target.value}`);
                                                    }}
                                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                                                >
                                                    {OWNER_OPTIONS.map((owner) => (
                                                        <option key={owner} value={owner}>
                                                            {owner}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL: INSERAT BEARBEITEN */}
            {editingInserat && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <form
                        onSubmit={handleSaveEditInserat}
                        className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-lg font-bold text-slate-900">Inserat bearbeiten</h3>
                            <button
                                type="button"
                                onClick={() => setEditingInserat(null)}
                                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Objekttitel *</label>
                                <input
                                    type="text"
                                    required
                                    value={editingInserat.title || ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, title: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Ort</label>
                                <input
                                    type="text"
                                    value={editingInserat.ort || ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, ort: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Kaufpreis</label>
                                <input
                                    type="text"
                                    value={editingInserat.preis || ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, preis: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Zimmer</label>
                                <select
                                    value={editingInserat.zimmer || ZIMMER_OPTIONS[2]}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, zimmer: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {ZIMMER_OPTIONS.map((z) => (
                                        <option key={z} value={z}>
                                            {z}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Fläche</label>
                                <input
                                    type="text"
                                    value={editingInserat.flaeche || ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, flaeche: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                                <select
                                    value={editingInserat.status || "Aktiv"}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, status: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {STATUS_OPTIONS.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Verantwortlich</label>
                                <select
                                    value={editingInserat.verantwortlich || OWNER_OPTIONS[0]}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, verantwortlich: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {OWNER_OPTIONS.map((o) => (
                                        <option key={o} value={o}>
                                            {o}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Metallbau-Budget (CHF)
                                </label>
                                <input
                                    type="text"
                                    value={editingInserat.metallbauBudget ?? ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({
                                            ...prev,
                                            metallbauBudget: e.target.value
                                        }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Metallbau- & SIA-358-Notiz
                                </label>
                                <input
                                    type="text"
                                    value={editingInserat.metallbauNote || ""}
                                    onChange={(e) =>
                                        setEditingInserat((prev) => ({ ...prev, metallbauNote: e.target.value }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        {/* Fotos & Dokumente im Edit-Modal */}
                        <div className="space-y-3 border-t border-slate-100 pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                    Fotos & Dokumente ({(editingInserat.documents || []).length} Dateien)
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        ref={editImageInputRef}
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            handleFormImageUpload(e.target.files, true);
                                            e.target.value = "";
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => editImageInputRef.current?.click()}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                                    >
                                        <ImagePlus className="h-3.5 w-3.5" />
                                        <span>+ Foto</span>
                                    </button>

                                    <select
                                        value={editDocCategory}
                                        onChange={(e) => setEditDocCategory(e.target.value)}
                                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                    >
                                        {DOC_CATEGORIES.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        ref={editDocInputRef}
                                        type="file"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            handleFormDocumentUpload(e.target.files, editDocCategory, true);
                                            e.target.value = "";
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => editDocInputRef.current?.click()}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                                    >
                                        <FileText className="h-3.5 w-3.5" />
                                        <span>+ Dokument</span>
                                    </button>
                                </div>
                            </div>

                            {Array.isArray(editingInserat.documents) && editingInserat.documents.length > 0 && (
                                <ul className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs">
                                    {editingInserat.documents.map((doc) => (
                                        <li key={doc.id} className="flex items-center justify-between">
                                            <span>
                                                <strong>[{doc.category}]</strong> {doc.name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditingInserat((prev) => ({
                                                        ...prev,
                                                        documents: prev.documents.filter((d) => d.id !== doc.id)
                                                    }))
                                                }
                                                className="text-blue-700 hover:underline"
                                            >
                                                Löschen
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                            <button
                                type="button"
                                onClick={() => setEditingInserat(null)}
                                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Abbrechen
                            </button>
                            <button
                                type="submit"
                                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                            >
                                <Save className="h-4 w-4" />
                                <span>Änderungen speichern</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}