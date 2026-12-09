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
                    h1 { margin: 0 0 4px; color: #b91c1c; font-size: 20px; }
                    p { margin: 0 0 18px; color: #555; font-size: 12px; }
                    table { width: 100%; border-collapse: collapse; font-size: 12px; }
                    th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; vertical-align: top; }
                    th { background: #f3f4f6; }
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

    const handleExportCsv = () => {
        const headers = [
            "Rang",
            "Titel",
            "Ort",
            "Preis",
            "Preis_m2",
            "Zimmer",
            "Flaeche",
            "Status",
            "SIA_358",
            "Metallbau_Notiz",
            "Metallbau_Budget_CHF"
        ];
        const rows = filteredInserate.map((item) => [
            item.rank,
            item.title,
            item.ort,
            item.preis,
            item.pricePerSqm ?? "",
            item.zimmer,
            item.flaeche,
            item.status || "Aktiv",
            item.hasSiaReport ? "Vorhanden" : "Offen",
            item.metallbauNote || "Geländer SIA 358",
            parseNumber(item.metallbauBudget)
        ]);
        const csvContent =
            "\uFEFF" +
            [headers, ...rows]
                .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";"))
                .join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `titocci-inserate-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const filteredLeads = leads.filter((lead) => {
        if (leadStatusFilter === "alle") return true;
        if (leadStatusFilter === "faellig") {
            return (
                lead.followUpDate &&
                lead.followUpDate <= todayIso &&
                lead.status !== "Abgeschlossen" &&
                lead.status !== "Abgesagt"
            );
        }
        return (lead.status || "Neu") === leadStatusFilter;
    });

    const tabBtnStyle = (tabKey) => ({
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "9px 15px",
        borderRadius: "6px",
        border: activeTab === tabKey ? "1px solid #e62b2b" : "1px solid #383838",
        backgroundColor: activeTab === tabKey ? "#381414" : "#222",
        color: activeTab === tabKey ? "#ff7b7b" : "#ccc",
        fontWeight: "bold",
        fontSize: "13px",
        cursor: "pointer"
    });

    const actionBtnStyle = {
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "7px 12px",
        borderRadius: "6px",
        border: "1px solid #383838",
        backgroundColor: "#222",
        color: "#ddd",
        fontSize: "12px",
        fontWeight: "bold",
        cursor: "pointer"
    };

    const inputStyle = {
        width: "100%",
        backgroundColor: "#262626",
        border: "1px solid #3d3d3d",
        borderRadius: "6px",
        padding: "9px 12px",
        color: "#fff",
        fontSize: "13px",
        outline: "none",
        boxSizing: "border-box"
    };

    const labelStyle = {
        display: "block",
        fontSize: "12px",
        color: "#aaa",
        marginBottom: "6px",
        fontWeight: "bold"
    };

    return (
        <div
            style={{
                backgroundColor: "#161616",
                border: "1px solid #2d2d2d",
                borderRadius: "14px",
                padding: "24px",
                marginBottom: "32px",
                boxShadow: "0 12px 36px rgba(0,0,0,0.4)"
            }}
        >
            {feedback && (
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "10px 14px",
                        marginBottom: "16px",
                        borderRadius: "8px",
                        fontSize: "13px",
                        fontWeight: "bold",
                        backgroundColor: feedback.type === "error" ? "#381414" : "#14331e",
                        border: feedback.type === "error" ? "1px solid #e62b2b" : "1px solid #22c55e",
                        color: feedback.type === "error" ? "#ff8b8b" : "#4ade80"
                    }}
                >
                    {feedback.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                    <span>{feedback.text}</span>
                </div>
            )}

            {/* Header */}
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "14px",
                    paddingBottom: "18px",
                    borderBottom: "1px solid #262626"
                }}
            >
                <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span
                            style={{
                                backgroundColor: "#b91c1c",
                                color: "#fff",
                                fontSize: "11px",
                                fontWeight: "bold",
                                padding: "3px 8px",
                                borderRadius: "4px"
                            }}
                        >
                            MAKLER-PORTAL &amp; CRM
                        </span>
                        <h2 style={{ margin: 0, fontSize: "1.4rem", color: "#fff" }}>
                            {isIt ? "Cockpit Agente Immobiliare" : "Makler- & Verwaltungscockpit"}
                        </h2>
                    </div>
                    <p style={{ margin: "4px 0 0", color: "#888", fontSize: "13px" }}>
                        {isIt
                            ? "Gestisci annunci, confronti, ranking utenti, lead e note Titocci."
                            : "Verwalten Sie Objekte, Direktvergleiche, User-Ranking, Leads und Titocci-Metallbaunotizen."}
                    </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setActiveTab("inserate")} style={tabBtnStyle("inserate")}>
                        <Building2 size={15} />
                        {isIt ? `Annunci (${totalCount})` : `Inserate (${totalCount})`}
                    </button>
                    <button type="button" onClick={() => setActiveTab("neu")} style={tabBtnStyle("neu")}>
                        <PlusCircle size={15} />
                        {isIt ? "Nuovo annuncio" : "Neues Inserat"}
                    </button>
                    <button type="button" onClick={scrollToCompareTable} style={tabBtnStyle("vergleich")}>
                        <Trophy size={15} />
                        {isIt
                            ? `Confronto (${selectedCompareIds.length || comparePool.length})`
                            : `Vergleich (${selectedCompareIds.length || comparePool.length})`}
                    </button>
                    <button type="button" onClick={() => setActiveTab("leads")} style={tabBtnStyle("leads")}>
                        <Users size={15} />
                        {isIt ? `Lead (${leads.length})` : `Leads (${leads.length})`}
                        {dueLeadsCount > 0 && (
                            <span
                                style={{
                                    backgroundColor: "#b91c1c",
                                    color: "#fff",
                                    fontSize: "10px",
                                    padding: "1px 6px",
                                    borderRadius: "999px"
                                }}
                            >
                                {dueLeadsCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {/* KPI-Leiste */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "12px",
                    marginTop: "18px",
                    marginBottom: "20px"
                }}
            >
                <div style={{ backgroundColor: "#1e1e1e", border: "1px solid #2c2c2c", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "#888" }}>PORTFOLIO-VOLUMEN</div>
                    <div style={{ fontSize: "1.15rem", fontWeight: "bold", color: "#fff", marginTop: "4px" }}>
                        {formatChf(totalVolume)}
                    </div>
                    <div style={{ fontSize: "11px", color: "#4ade80", marginTop: "2px" }}>
                        {activeCount} Aktiv • {reservedCount} Res. • {soldCount} Verkauft
                    </div>
                </div>

                <div style={{ backgroundColor: "#1e1e1e", border: "1px solid #2c2c2c", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "#888" }}>METALLBAU-POTENZIAL</div>
                    <div style={{ fontSize: "1.15rem", fontWeight: "bold", color: "#fca5a5", marginTop: "4px" }}>
                        {formatChf(totalMetallbauPotential)}
                    </div>
                    <div style={{ fontSize: "11px", color: "#aaa", marginTop: "2px" }}>
                        {inserate.filter((i) => i.documents?.some((d) => d.category === "SIA-358-Prüfbericht")).length}/{totalCount} mit SIA-358-Bericht
                    </div>
                </div>

                <div style={{ backgroundColor: "#1e1e1e", border: "1px solid #2c2c2c", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "#888" }}>TOP-RANKING OBJEKT</div>
                    <div style={{ fontSize: "0.95rem", fontWeight: "bold", color: "#facc15", marginTop: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {topRankedItem ? topRankedItem.title : "–"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#aaa", marginTop: "2px" }}>
                        {topRankedItem ? `Score ${topRankedItem.rankingScore} • ${topRankedItem.avgRating} ★` : "Keine Objekte"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#1e1e1e", border: "1px solid #2c2c2c", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "#888" }}>OFFENE LEADS &amp; FOLLOW-UPS</div>
                    <div style={{ fontSize: "1.15rem", fontWeight: "bold", color: "#fff", marginTop: "4px" }}>
                        {openLeadsCount} offen
                    </div>
                    <div style={{ fontSize: "11px", color: dueLeadsCount > 0 ? "#f87171" : "#aaa", marginTop: "2px" }}>
                        {dueLeadsCount > 0 ? `${dueLeadsCount} Follow-up(s) fällig` : "Keine überfälligen Termine"}
                    </div>
                </div>
            </div>

            {/* TAB 1: INSERATE */}
            {activeTab === "inserate" && (
                <div>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px",
                            marginBottom: "16px"
                        }}
                    >
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", flex: 1, minWidth: "260px" }}>
                            <div style={{ position: "relative", flex: 1, minWidth: "180px" }}>
                                <Search
                                    size={14}
                                    style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#777" }}
                                />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={isIt ? "Cerca titolo, luogo, nota..." : "Titel, Ort oder Metallbau-Notiz suchen..."}
                                    style={{ ...inputStyle, paddingLeft: "30px" }}
                                />
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                style={{ ...inputStyle, width: "auto" }}
                            >
                                <option value="alle">Alle Status</option>
                                <option value="Aktiv">Aktiv</option>
                                <option value="Reserviert">Reserviert</option>
                                <option value="Verkauft">Verkauft</option>
                                <option value="Entwurf">Entwurf</option>
                            </select>

                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                style={{ ...inputStyle, width: "auto" }}
                            >
                                <option value="ranking">Sortieren: Ranking-Score</option>
                                <option value="rating">Sortieren: Bewertung ★</option>
                                <option value="votes">Sortieren: Stimmen</option>
                                <option value="pricePerSqm">Sortieren: Preis / m²</option>
                            </select>
                        </div>

                        {/* Import / Export / Backup */}
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <input
                                ref={bulkImportInputRef}
                                type="file"
                                accept=".xlsx,.xls,.csv"
                                style={{ display: "none" }}
                                onChange={(e) => {
                                    handleBulkImportInserate(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                            <input
                                ref={backupImportInputRef}
                                type="file"
                                accept=".json"
                                style={{ display: "none" }}
                                onChange={(e) => {
                                    handleImportJsonBackup(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                            <button type="button" onClick={() => bulkImportInputRef.current?.click()} style={actionBtnStyle}>
                                <Upload size={14} /> Excel/CSV
                            </button>
                            <button type="button" onClick={handleExportCsv} style={actionBtnStyle}>
                                <Download size={14} /> CSV
                            </button>
                            <button type="button" onClick={handleExportJsonBackup} style={actionBtnStyle}>
                                <Save size={14} /> JSON
                            </button>
                            <button type="button" onClick={() => backupImportInputRef.current?.click()} style={actionBtnStyle}>
                                <Upload size={14} /> Restore
                            </button>
                            <button type="button" onClick={handleExportSqliteBackup} style={actionBtnStyle}>
                                <Database size={14} /> SQLite
                            </button>
                        </div>
                    </div>

                    {filteredInserate.length === 0 ? (
                        <div style={{ padding: "28px", textAlign: "center", color: "#888", backgroundColor: "#1c1c1c", borderRadius: "10px" }}>
                            Keine passenden Inserate gefunden.
                        </div>
                    ) : (
                        <div style={{ display: "grid", gap: "12px" }}>
                            {filteredInserate.map((item) => {
                                const isCompared = selectedCompareIds.includes(item.id);
                                return (
                                    <div
                                        key={item.id}
                                        style={{
                                            backgroundColor: "#1d1d1d",
                                            border: isCompared ? "1px solid #e62b2b" : "1px solid #2e2e2e",
                                            borderRadius: "10px",
                                            padding: "14px 16px",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "flex-start",
                                            flexWrap: "wrap",
                                            gap: "14px"
                                        }}
                                    >
                                        <div style={{ display: "flex", gap: "14px", flex: 1, minWidth: "260px" }}>
                                            {item.image && (
                                                <img
                                                    src={item.image}
                                                    alt={item.title}
                                                    style={{ width: "86px", height: "86px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }}
                                                />
                                            )}
                                            <div style={{ flex: 1 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                    <span style={{ fontSize: "11px", fontWeight: "bold", color: "#facc15", backgroundColor: "#2d2611", padding: "2px 7px", borderRadius: "4px" }}>
                                                        #{item.rank} • Score {item.rankingScore}
                                                    </span>
                                                    <strong style={{ color: "#fff", fontSize: "15px" }}>{item.title}</strong>
                                                    <span style={{ fontSize: "12px", color: "#999" }}>• {item.ort}</span>
                                                    <span
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "4px",
                                                            fontSize: "11px",
                                                            padding: "2px 7px",
                                                            borderRadius: "4px",
                                                            backgroundColor: item.hasSiaReport ? "#14331e" : "#332712",
                                                            color: item.hasSiaReport ? "#4ade80" : "#fbbf24"
                                                        }}
                                                    >
                                                        <ShieldCheck size={12} />
                                                        {item.hasSiaReport ? "SIA-358 OK" : "SIA-358 offen"}
                                                    </span>
                                                </div>

                                                <div style={{ marginTop: "6px", fontSize: "13px", color: "#ddd" }}>
                                                    <strong>{item.preis}</strong>
                                                    {item.pricePerSqm && (
                                                        <span style={{ color: "#999" }}>
                                                            {" "}
                                                            (CHF {item.pricePerSqm.toLocaleString("de-CH")}/m²)
                                                        </span>
                                                    )}{" "}
                                                    • {item.zimmer} • {item.flaeche}
                                                </div>

                                                <div style={{ marginTop: "6px", fontSize: "12px", color: "#fca5a5" }}>
                                                    Metallbau: {item.metallbauNote || "–"}
                                                    {parseNumber(item.metallbauBudget) > 0 && (
                                                        <strong> ({formatChf(parseNumber(item.metallbauBudget))})</strong>
                                                    )}
                                                </div>

                                                {/* Bewertung & Vergleichs-Checkbox */}
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginTop: "8px" }}>
                                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                                                        {[1, 2, 3, 4, 5].map((starVal) => (
                                                            <button
                                                                key={starVal}
                                                                type="button"
                                                                onClick={() => handleUserScore(item.id, starVal, 0)}
                                                                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: starVal <= Math.round(item.avgRating) ? "#facc15" : "#555" }}
                                                                title={`${starVal} Sterne`}
                                                            >
                                                                <Star size={14} fill={starVal <= Math.round(item.avgRating) ? "#facc15" : "none"} />
                                                            </button>
                                                        ))}
                                                        <span style={{ fontSize: "11px", color: "#aaa", marginLeft: "4px" }}>
                                                            {item.avgRating} ({item.totalVotes})
                                                        </span>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, null, 1)}
                                                        style={{ ...actionBtnStyle, padding: "3px 8px", fontSize: "11px" }}
                                                    >
                                                        <ThumbsUp size={12} /> +1
                                                    </button>

                                                    {userRatings[item.id] && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetRating(item.id)}
                                                            style={{ ...actionBtnStyle, padding: "3px 8px", fontSize: "11px" }}
                                                        >
                                                            <RotateCcw size={12} /> Reset
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => toggleCompareSelection(item.id)}
                                                        style={{
                                                            ...actionBtnStyle,
                                                            padding: "3px 8px",
                                                            fontSize: "11px",
                                                            borderColor: isCompared ? "#e62b2b" : "#383838",
                                                            color: isCompared ? "#ff8b8b" : "#ccc"
                                                        }}
                                                    >
                                                        {isCompared ? <CheckSquare size={12} /> : <Square size={12} />}
                                                        Vergleichen
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Rechte Steuerungsleiste */}
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: "175px" }}>
                                            <select
                                                value={item.status || "Aktiv"}
                                                onChange={(e) => onUpdateStatus?.(item.id, e.target.value)}
                                                style={{ ...inputStyle, padding: "6px 8px", fontSize: "12px" }}
                                            >
                                                <option value="Aktiv">Status: Aktiv</option>
                                                <option value="Reserviert">Status: Reserviert</option>
                                                <option value="Verkauft">Status: Verkauft</option>
                                                <option value="Entwurf">Status: Entwurf</option>
                                            </select>

                                            <select
                                                value={item.verantwortlich || OWNER_OPTIONS[0]}
                                                onChange={(e) => onAssignOwner?.(item.id, e.target.value)}
                                                style={{ ...inputStyle, padding: "6px 8px", fontSize: "12px" }}
                                            >
                                                {OWNER_OPTIONS.map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>

                                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                                {typeof onOpenMetallbauOfferte === "function" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenMetallbauOfferte(item)}
                                                        style={{ ...actionBtnStyle, flex: 1, justifyContent: "center", borderColor: "#7f1d1d", color: "#fca5a5" }}
                                                        title="In Metallbau-Kalkulator übernehmen"
                                                    >
                                                        <Wrench size={13} /> Offerte
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingInserat({ ...item })}
                                                    style={{ ...actionBtnStyle, flex: 1, justifyContent: "center" }}
                                                >
                                                    <Pencil size={13} /> Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteInserat?.(item.id)}
                                                    style={{ ...actionBtnStyle, borderColor: "#5c1c1c", color: "#f87171" }}
                                                    title="Inserat löschen"
                                                >
                                                    <Trash2 size={13} />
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

            {/* TAB 2: NEUES INSERAT */}
            {activeTab === "neu" && (
                <form onSubmit={handleCreateSubmit} style={{ display: "grid", gap: "14px" }}>
                    <div
                        style={{
                            backgroundColor: "#1f1f1f",
                            border: "1px dashed #444",
                            borderRadius: "10px",
                            padding: "14px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px"
                        }}
                    >
                        <div>
                            <div style={{ color: "#fff", fontWeight: "bold", fontSize: "13px", display: "flex", alignItems: "center", gap: "6px" }}>
                                <Sparkles size={15} color="#facc15" /> Exposé-OCR Auto-Fill (PDF / Bild)
                            </div>
                            <div style={{ color: "#888", fontSize: "12px" }}>
                                {ocrSummary || "Laden Sie ein Exposé hoch, um Titel, Ort, Preis, Fläche und Metallbau-Hinweise auszulesen."}
                            </div>
                        </div>
                        <label style={{ ...actionBtnStyle, backgroundColor: "#2b1919", borderColor: "#b91c1c", color: "#ff9b9b" }}>
                            <Upload size={14} />
                            {ocrLoading ? "Analysiere..." : "Exposé per OCR einlesen"}
                            <input
                                type="file"
                                accept=".pdf,image/*"
                                disabled={ocrLoading}
                                style={{ display: "none" }}
                                onChange={(e) => {
                                    handleExposeOcrUpload(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                        </label>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
                        <div>
                            <label style={labelStyle}>Objekttitel *</label>
                            <input type="text" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="z. B. Attikawohnung mit Seesicht" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Ort</label>
                            <input type="text" value={formOrt} onChange={(e) => setFormOrt(e.target.value)} style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Kaufpreis (CHF)</label>
                            <input type="text" value={formPreis} onChange={(e) => setFormPreis(e.target.value)} placeholder="1'250'000" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Zimmer</label>
                            <input type="text" value={formZimmer} onChange={(e) => setFormZimmer(e.target.value)} style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Fläche (m²)</label>
                            <input type="text" value={formFlaeche} onChange={(e) => setFormFlaeche(e.target.value)} placeholder="135" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Metallbau-Potenzial (CHF)</label>
                            <input type="text" value={formMetallbauBudget} onChange={(e) => setFormMetallbauBudget(e.target.value)} placeholder="18'500" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Status</label>
                            <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)} style={inputStyle}>
                                <option value="Aktiv">Aktiv</option>
                                <option value="Reserviert">Reserviert</option>
                                <option value="Entwurf">Entwurf</option>
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Verantwortlich</label>
                            <select value={formVerantwortlich} onChange={(e) => setFormVerantwortlich(e.target.value)} style={inputStyle}>
                                {OWNER_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label style={labelStyle}>Titocci Metallbau- &amp; SIA-358-Notiz</label>
                        <input
                            type="text"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            placeholder="z. B. 24 lfm Balkongeländer Glas/Stahl nach SIA 358 + Aussentreppe"
                            style={inputStyle}
                        />
                    </div>

                    {/* Bilder & Dokumenten-Vault */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                        <div style={{ backgroundColor: "#1d1d1d", padding: "12px", borderRadius: "8px", border: "1px solid #2e2e2e" }}>
                            <label style={labelStyle}>Objektbilder ({formImages.length})</label>
                            <label style={actionBtnStyle}>
                                <ImagePlus size={14} /> Bilder hinzufügen
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleFormImageUpload(e.target.files, false);
                                        e.target.value = "";
                                    }}
                                />
                            </label>
                        </div>

                        <div style={{ backgroundColor: "#1d1d1d", padding: "12px", borderRadius: "8px", border: "1px solid #2e2e2e" }}>
                            <label style={labelStyle}>Objekt-Vault Dokumente ({formDocuments.length})</label>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontSize: "12px" }}>
                                    {DOC_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                                <label style={actionBtnStyle}>
                                    <FileText size={14} /> Datei(en)
                                    <input
                                        type="file"
                                        multiple
                                        style={{ display: "none" }}
                                        onChange={(e) => {
                                            handleFormDocumentUpload(e.target.files, docCategory, false);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                            type="submit"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                backgroundColor: "#b91c1c",
                                color: "#fff",
                                border: "none",
                                borderRadius: "8px",
                                padding: "10px 18px",
                                fontWeight: "bold",
                                cursor: "pointer"
                            }}
                        >
                            <Save size={15} /> Inserat speichern
                        </button>
                    </div>
                </form>
            )}

            {/* TAB 3: VERGLEICH & RANKING */}
            {activeTab === "vergleich" && (
                <div ref={compareTableRef}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                        <div style={{ fontSize: "13px", color: "#bbb" }}>
                            Direktvergleich ({comparePool.length} Objekte) – wählen Sie im Tab „Inserate“ bis zu 4 Objekte aus.
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                            {selectedCompareIds.length > 0 && (
                                <button type="button" onClick={() => setSelectedCompareIds([])} style={actionBtnStyle}>
                                    <RotateCcw size={13} /> Auswahl zurücksetzen
                                </button>
                            )}
                            <button type="button" onClick={handlePrintCompareSheet} style={actionBtnStyle}>
                                <Printer size={13} /> Vergleich drucken / PDF
                            </button>
                        </div>
                    </div>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", color: "#ddd" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#222", textAlign: "left" }}>
                                <th style={{ padding: "10px", borderBottom: "1px solid #333" }}>Kriterium</th>
                                {comparePool.map((item) => (
                                    <th key={item.id} style={{ padding: "10px", borderBottom: "1px solid #333", color: "#fff" }}>
                                        #{item.rank} {item.title}
                                    </th>
                                ))}
                            </tr>
                            </thead>
                            <tbody>
                            {[
                                ["Ort", (i) => i.ort],
                                ["Kaufpreis", (i) => i.preis],
                                ["Preis / m²", (i) => (i.pricePerSqm ? `CHF ${i.pricePerSqm.toLocaleString("de-CH")}/m²` : "–")],
                                ["Zimmer / Fläche", (i) => `${i.zimmer} • ${i.flaeche}`],
                                ["Ranking-Score", (i) => `${i.rankingScore} / 100 (${i.avgRating} ★)`],
                                ["SIA-358-Status", (i) => (i.hasSiaReport ? "Prüfbericht vorhanden" : "Noch offen")],
                                ["Metallbau-Notiz", (i) => i.metallbauNote || "–"],
                                ["Metallbau-Budget", (i) => (parseNumber(i.metallbauBudget) > 0 ? formatChf(parseNumber(i.metallbauBudget)) : "–")]
                            ].map(([label, getter]) => (
                                <tr key={label}>
                                    <td style={{ padding: "10px", borderBottom: "1px solid #2a2a2a", fontWeight: "bold", color: "#999" }}>
                                        {label}
                                    </td>
                                    {comparePool.map((item) => (
                                        <td key={item.id} style={{ padding: "10px", borderBottom: "1px solid #2a2a2a" }}>
                                            {getter(item)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 4: LEADS */}
            {activeTab === "leads" && (
                <div style={{ display: "grid", gap: "18px" }}>
                    <form onSubmit={handleAddLeadSubmit} style={{ backgroundColor: "#1d1d1d", border: "1px solid #2e2e2e", borderRadius: "10px", padding: "16px", display: "grid", gap: "12px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                            <strong style={{ color: "#fff", fontSize: "14px" }}>Neuen Interessenten erfassen</strong>
                            <div style={{ display: "flex", gap: "6px" }}>
                                <input
                                    ref={leadImportInputRef}
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleBulkImportLeads(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                />
                                <label style={actionBtnStyle}>
                                    <Sparkles size={13} />
                                    {leadOcrLoading ? "Lese Karte..." : "Visitenkarte OCR"}
                                    <input
                                        type="file"
                                        accept=".pdf,image/*"
                                        disabled={leadOcrLoading}
                                        style={{ display: "none" }}
                                        onChange={(e) => {
                                            handleLeadOcrUpload(e.target.files?.[0]);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                                <button type="button" onClick={() => leadImportInputRef.current?.click()} style={actionBtnStyle}>
                                    <Upload size={13} /> Excel/CSV
                                </button>
                            </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "10px" }}>
                            <div>
                                <label style={labelStyle}>Name / Firma *</label>
                                <input type="text" value={leadName} onChange={(e) => setLeadName(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>E-Mail *</label>
                                <input ref={emailInputRef} type="email" value={leadEmail} onChange={handleEmailChange} style={inputStyle} />
                                {emailError && <div style={{ color: "#f87171", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>}
                            </div>
                            <div>
                                <label style={labelStyle}>Telefon</label>
                                <input type="text" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} placeholder="+41 79 000 00 00" style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Objekt</label>
                                <select value={leadObjekt} onChange={(e) => setLeadObjekt(e.target.value)} style={inputStyle}>
                                    <option value="">Allgemeine Anfrage</option>
                                    {inserate.map((i) => (
                                        <option key={i.id} value={i.title}>
                                            {i.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={labelStyle}>Follow-up Datum</label>
                                <input type="date" value={leadFollowUp} onChange={(e) => setLeadFollowUp(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Notiz</label>
                                <input type="text" value={leadNote} onChange={(e) => setLeadNote(e.target.value)} placeholder="Besichtigung / Offerte" style={inputStyle} />
                            </div>
                        </div>

                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                            <button
                                type="submit"
                                style={{ backgroundColor: "#b91c1c", color: "#fff", border: "none", borderRadius: "6px", padding: "8px 16px", fontWeight: "bold", cursor: "pointer" }}
                            >
                                Lead hinzufügen
                            </button>
                        </div>
                    </form>

                    {/* Lead-Filter & Liste */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                        <select value={leadStatusFilter} onChange={(e) => setLeadStatusFilter(e.target.value)} style={{ ...inputStyle, width: "auto" }}>
                            <option value="alle">Alle Leads ({leads.length})</option>
                            <option value="faellig">Fällige Follow-ups ({dueLeadsCount})</option>
                            <option value="Neu">Neu</option>
                            <option value="In Prüfung">In Prüfung</option>
                            <option value="Besichtigung">Besichtigung</option>
                            <option value="Abgeschlossen">Abgeschlossen</option>
                        </select>
                    </div>

                    <div style={{ display: "grid", gap: "10px" }}>
                        {filteredLeads.map((lead) => {
                            const isDue =
                                lead.followUpDate &&
                                lead.followUpDate <= todayIso &&
                                lead.status !== "Abgeschlossen" &&
                                lead.status !== "Abgesagt";

                            return (
                                <div
                                    key={lead.id}
                                    style={{
                                        backgroundColor: "#1d1d1d",
                                        border: isDue ? "1px solid #dc2626" : "1px solid #2e2e2e",
                                        borderRadius: "10px",
                                        padding: "12px 16px",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        flexWrap: "wrap",
                                        gap: "12px"
                                    }}
                                >
                                    <div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                            <strong style={{ color: "#fff" }}>{lead.name}</strong>
                                            <span style={{ fontSize: "12px", color: "#999" }}>{lead.email} • {lead.phone}</span>
                                            {lead.followUpDate && (
                                                <span
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "4px",
                                                        fontSize: "11px",
                                                        padding: "2px 7px",
                                                        borderRadius: "4px",
                                                        backgroundColor: isDue ? "#381414" : "#262626",
                                                        color: isDue ? "#f87171" : "#bbb"
                                                    }}
                                                >
                                                    <CalendarClock size={12} /> Follow-up: {lead.followUpDate}
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ fontSize: "12px", color: "#ccc", marginTop: "4px" }}>
                                            Objekt: <strong>{lead.objektTitle}</strong> • {lead.note}
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                        <a href={buildLeadMailtoHref(lead)} style={{ ...actionBtnStyle, textDecoration: "none" }}>
                                            <Mail size={13} /> E-Mail
                                        </a>
                                        <select
                                            value={lead.status || "Neu"}
                                            onChange={(e) => onUpdateLeadStatus?.(lead.id, e.target.value)}
                                            style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontSize: "12px" }}
                                        >
                                            <option value="Neu">Neu</option>
                                            <option value="In Prüfung">In Prüfung</option>
                                            <option value="Besichtigung">Besichtigung</option>
                                            <option value="Abgeschlossen">Abgeschlossen</option>
                                            <option value="Abgesagt">Abgesagt</option>
                                        </select>
                                        {typeof onAssignLeadOwner === "function" && (
                                            <select
                                                value={lead.verantwortlich || OWNER_OPTIONS[0]}
                                                onChange={(e) => onAssignLeadOwner(lead.id, e.target.value)}
                                                style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontSize: "12px" }}
                                            >
                                                {OWNER_OPTIONS.map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* EDIT MODAL */}
            {editingInserat && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "16px",
                        zIndex: 1000
                    }}
                >
                    <form
                        onSubmit={handleSaveEditInserat}
                        style={{
                            backgroundColor: "#1a1a1a",
                            border: "1px solid #383838",
                            borderRadius: "12px",
                            padding: "20px",
                            width: "100%",
                            maxWidth: "620px",
                            maxHeight: "90vh",
                            overflowY: "auto",
                            display: "grid",
                            gap: "12px"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <strong style={{ color: "#fff", fontSize: "16px" }}>Inserat bearbeiten</strong>
                            <button type="button" onClick={() => setEditingInserat(null)} style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer" }}>
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                            <div>
                                <label style={labelStyle}>Titel</label>
                                <input
                                    type="text"
                                    value={editingInserat.title || ""}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, title: e.target.value })}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Ort</label>
                                <input
                                    type="text"
                                    value={editingInserat.ort || ""}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, ort: e.target.value })}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Preis</label>
                                <input
                                    type="text"
                                    value={editingInserat.preis || ""}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, preis: e.target.value })}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Fläche</label>
                                <input
                                    type="text"
                                    value={editingInserat.flaeche || ""}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, flaeche: e.target.value })}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Metallbau-Potenzial (CHF)</label>
                                <input
                                    type="text"
                                    value={editingInserat.metallbauBudget ?? ""}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, metallbauBudget: e.target.value })}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Status</label>
                                <select
                                    value={editingInserat.status || "Aktiv"}
                                    onChange={(e) => setEditingInserat({ ...editingInserat, status: e.target.value })}
                                    style={inputStyle}
                                >
                                    <option value="Aktiv">Aktiv</option>
                                    <option value="Reserviert">Reserviert</option>
                                    <option value="Verkauft">Verkauft</option>
                                    <option value="Entwurf">Entwurf</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label style={labelStyle}>Metallbau-Notiz</label>
                            <input
                                type="text"
                                value={editingInserat.metallbauNote || ""}
                                onChange={(e) => setEditingInserat({ ...editingInserat, metallbauNote: e.target.value })}
                                style={inputStyle}
                            />
                        </div>

                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                            <label style={actionBtnStyle}>
                                <ImagePlus size={14} /> + Bilder ({editingInserat.gallery?.length || (editingInserat.image ? 1 : 0)})
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleFormImageUpload(e.target.files, true);
                                        e.target.value = "";
                                    }}
                                />
                            </label>

                            <select value={editDocCategory} onChange={(e) => setEditDocCategory(e.target.value)} style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontSize: "12px" }}>
                                {DOC_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>

                            <label style={actionBtnStyle}>
                                <FileText size={14} /> + Dokument ({editingInserat.documents?.length || 0})
                                <input
                                    type="file"
                                    multiple
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleFormDocumentUpload(e.target.files, editDocCategory, true);
                                        e.target.value = "";
                                    }}
                                />
                            </label>
                        </div>

                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                            <button type="button" onClick={() => setEditingInserat(null)} style={actionBtnStyle}>
                                Abbrechen
                            </button>
                            <button
                                type="submit"
                                style={{ backgroundColor: "#b91c1c", color: "#fff", border: "none", borderRadius: "6px", padding: "8px 16px", fontWeight: "bold", cursor: "pointer" }}
                            >
                                Änderungen speichern
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}