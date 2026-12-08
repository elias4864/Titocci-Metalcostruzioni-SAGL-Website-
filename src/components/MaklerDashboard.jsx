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
    AlertCircle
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
    const [formImages, setFormImages] = useState([]);
    const [formDocuments, setFormDocuments] = useState([]);
    const [docCategory, setDocCategory] = useState(DOC_CATEGORIES[0]);
    const [ocrLoading, setOcrLoading] = useState(false);
    const [ocrSummary, setOcrSummary] = useState("");

    // Inline-/Modal-Bearbeitung eines bestehenden Inserats
    const [editingInserat, setEditingInserat] = useState(null);
    const [editDocCategory, setEditDocCategory] = useState(DOC_CATEGORIES[0]);

    // Formular für neuen Lead + OCR
    const [leadName, setLeadName] = useState("");
    const [leadEmail, setLeadEmail] = useState("");
    const [leadPhone, setLeadPhone] = useState("");
    const [leadObjekt, setLeadObjekt] = useState("");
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

            return {
                ...item,
                priceNum,
                areaNum,
                pricePerSqm,
                avgRating,
                totalVotes,
                localVotes,
                userStars: local?.stars ?? null,
                rankingScore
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
    const openLeadsCount = leads.filter((l) => l.status === "Neu" || l.status === "In Prüfung").length;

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
            image: formImages[0] || null,
            gallery: formImages,
            documents: formDocuments
        };

        onCreateInserat?.(newItem);

        setFormTitle("");
        setFormPreis("");
        setFormFlaeche("");
        setFormMetallbauNote("");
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
        const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|jfif)$/i.test(f.name));
        if (files.length === 0) return;
        try {
            const compressed = await Promise.all(files.map((f) => compressImageFileToDataUrl(f)));
            if (isEditMode) {
                setEditingInserat((prev) => {
                    if (!prev) return prev;
                    const existing = Array.isArray(prev.gallery) && prev.gallery.length > 0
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
        onUpdateInserat?.(editingInserat.id, editingInserat);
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
                CREATE TABLE inserate (id INTEGER PRIMARY KEY, title TEXT, ort TEXT, preis TEXT, zimmer TEXT, flaeche TEXT, status TEXT, verantwortlich TEXT, metallbau_note TEXT);
                CREATE TABLE leads (id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT, objekt_title TEXT, status TEXT, verantwortlich TEXT, note TEXT);
            `);
            inserate.forEach((item) => {
                db.run(
                    "INSERT INTO inserate VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        item.id,
                        item.title || "",
                        item.ort || "",
                        item.preis || "",
                        item.zimmer || "",
                        item.flaeche || "",
                        item.status || "Aktiv",
                        item.verantwortlich || "Leitung / Admin",
                        item.metallbauNote || ""
                    ]
                );
            });
            leads.forEach((lead) => {
                db.run(
                    "INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        lead.id,
                        lead.name || "",
                        lead.email || "",
                        lead.phone || "",
                        lead.objektTitle || "",
                        lead.status || "Neu",
                        lead.verantwortlich || "Leitung / Admin",
                        lead.note || ""
                    ]
                );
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
            date: new Date().toLocaleDateString("de-CH"),
            note: leadNote.trim() || "Direkte Anfrage über Portal"
        };

        onAddLead?.(newLead);
        setLeadName("");
        setLeadEmail("");
        setLeadPhone("");
        setLeadNote("");
        setEmailError("");
        showFeedback("success", isIt ? "Lead aggiunto con successo" : "Interessent erfolgreich erfasst");
    };

    const handleExportCsv = () => {
        const headers = ["Titel", "Ort", "Preis", "Zimmer", "Flaeche", "Status", "Metallbau-Notiz"];
        const rows = filteredInserate.map((item) => [
            item.title,
            item.ort,
            item.preis,
            item.zimmer,
            item.flaeche,
            item.status || "Aktiv",
            item.metallbauNote || "Geländer SIA 358"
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

    const filteredInserate = inserate.filter((item) => {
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
        if (leadStatusFilter === "alle") return true;
        return (lead.status || "Neu") === leadStatusFilter;
    });

    const tabBtnStyle = (tabKey) => ({
        padding: "9px 15px",
        borderRadius: "6px",
        border: activeTab === tabKey ? "1px solid #e62b2b" : "1px solid #383838",
        backgroundColor: activeTab === tabKey ? "#381414" : "#222",
        color: activeTab === tabKey ? "#ff7b7b" : "#ccc",
        fontWeight: "bold",
        fontSize: "13px",
        cursor: "pointer"
    });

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
                        <Building2 size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "I Miei Annunci" : "Inserate-Manager"} ({inserate.length})
                    </button>

                    <button type="button" onClick={scrollToCompareTable} style={tabBtnStyle("vergleich")}>
                        <Trophy size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Confronto & Ranking" : "Vergleich & Ranking"}
                    </button>

                    <button type="button" onClick={() => setActiveTab("neu")} style={tabBtnStyle("neu")}>
                        <PlusCircle size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Nuovo Annuncio" : "Neues Inserat erfassen"}
                    </button>

                    <button type="button" onClick={() => setActiveTab("leads")} style={tabBtnStyle("leads")}>
                        <Users size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                        {isIt ? "Richieste & Lead" : "Interessenten & Leads"} ({leads.length})
                    </button>
                </div>
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "14px",
                    margin: "20px 0 24px"
                }}
            >
                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Totale Immobili" : "Gesamte Inserate"}</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: "bold", color: "#fff", marginTop: "4px" }}>{totalCount}</div>
                    <div style={{ fontSize: "11px", color: "#4ade80", marginTop: "2px" }}>
                        {activeCount} {isIt ? "attivi online" : "aktiv online"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Top Ranking" : "Top-Ranking (#1)"}</div>
                    <div
                        style={{
                            fontSize: "1.05rem",
                            fontWeight: "bold",
                            color: "#fbbf24",
                            marginTop: "6px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis"
                        }}
                    >
                        {topRankedItem ? topRankedItem.title : "–"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                        {topRankedItem
                            ? `Score ${topRankedItem.rankingScore} • ★ ${topRankedItem.avgRating} (${topRankedItem.totalVotes} Stimmen)`
                            : "Keine Daten"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Lead / Richieste aperte" : "Offene Kundenanfragen"}</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: "bold", color: "#f59e0b", marginTop: "4px" }}>{openLeadsCount}</div>
                    <div style={{ fontSize: "11px", color: "#fbbf24", marginTop: "2px" }}>
                        {isIt ? "Necessitano contatto" : "Rückruf / Termin nötig"}
                    </div>
                </div>

                <div style={{ backgroundColor: "#202020", border: "1px solid #303030", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "12px", color: "#888" }}>{isIt ? "Volume Portafoglio" : "Portfoliovolumen (CHF)"}</div>
                    <div style={{ fontSize: "1.4rem", fontWeight: "bold", color: "#e62b2b", marginTop: "4px" }}>
                        {totalVolume > 0 ? `${(totalVolume / 1000000).toFixed(2)} Mio.` : "–"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#888", marginTop: "2px" }}>
                        {reservedCount} {isIt ? "riservati" : "reserviert"}, {soldCount} {isIt ? "venduti" : "verkauft"}
                    </div>
                </div>
            </div>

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
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            {["alle", "Aktiv", "Entwurf", "Reserviert", "Verkauft"].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatusFilter(s)}
                                    style={{
                                        padding: "6px 12px",
                                        borderRadius: "5px",
                                        border: statusFilter === s ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: statusFilter === s ? "#381414" : "#222",
                                        color: statusFilter === s ? "#ff7b7b" : "#aaa",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {s === "alle" ? (isIt ? "Tutti" : "Alle Status") : s}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <div style={{ position: "relative" }}>
                                <Search
                                    size={14}
                                    color="#777"
                                    style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
                                />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={isIt ? "Cerca oggetto o luogo..." : "Objekt, Ort oder SIA-Notiz suchen..."}
                                    style={{ ...inputStyle, paddingLeft: "30px", width: "220px", paddingTop: "6px", paddingBottom: "6px" }}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={handleExportCsv}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#ccc",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Download size={13} /> CSV
                            </button>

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
                            <button
                                type="button"
                                onClick={() => bulkImportInputRef.current?.click()}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#93c5fd",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Upload size={13} /> Excel/CSV Import
                            </button>

                            <button
                                type="button"
                                onClick={handleExportJsonBackup}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#ccc",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Download size={13} /> JSON
                            </button>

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
                            <button
                                type="button"
                                onClick={() => backupImportInputRef.current?.click()}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#ccc",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Upload size={13} /> Restore
                            </button>

                            <button
                                type="button"
                                onClick={handleExportSqliteBackup}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#4ade80",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Database size={13} /> SQLite
                            </button>

                            <span style={{ fontSize: "12px", color: "#777" }}>
                                {filteredInserate.length} {isIt ? "annunci mostrati" : "Objekte gelistet"}
                            </span>
                        </div>
                    </div>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px 12px", borderRadius: "6px 0 0 6px" }}>Objekt</th>
                                <th style={{ padding: "10px 12px" }}>Ort</th>
                                <th style={{ padding: "10px 12px" }}>Preis</th>
                                <th style={{ padding: "10px 12px" }}>Zimmer &amp; Fläche</th>
                                <th style={{ padding: "10px 12px" }}>Zuständig</th>
                                <th style={{ padding: "10px 12px" }}>Status-Workflow</th>
                                <th style={{ padding: "10px 12px", borderRadius: "0 6px 6px 0" }}>Aktionen</th>
                            </tr>
                            </thead>
                            <tbody>
                            {filteredInserate.map((item) => {
                                const currentStatus = item.status || "Aktiv";
                                const docCount = Array.isArray(item.documents) ? item.documents.length : 0;
                                const galleryCount = Array.isArray(item.gallery) ? item.gallery.length : item.image ? 1 : 0;
                                return (
                                    <tr key={item.id} style={{ borderBottom: "1px solid #282828" }}>
                                        <td style={{ padding: "12px", fontWeight: "bold", color: "#fff" }}>
                                            <div>{item.title}</div>
                                            <div style={{ fontSize: "11px", color: "#777", fontWeight: "normal" }}>
                                                {item.metallbauNote || "Geländer SIA 358"}
                                            </div>
                                            {(docCount > 0 || galleryCount > 0) && (
                                                <div style={{ fontSize: "11px", color: "#93c5fd", fontWeight: "normal", marginTop: "3px" }}>
                                                    {galleryCount} Foto(s) • {docCount} Dokument(e)
                                                </div>
                                            )}
                                        </td>
                                        <td style={{ padding: "12px", color: "#bbb" }}>{item.ort}</td>
                                        <td style={{ padding: "12px", color: "#e62b2b", fontWeight: "bold" }}>{item.preis}</td>
                                        <td style={{ padding: "12px", color: "#aaa" }}>
                                            {item.zimmer} • {item.flaeche}
                                        </td>
                                        <td style={{ padding: "12px" }}>
                                            <select
                                                aria-label={`Zuständig für ${item.title}`}
                                                value={item.verantwortlich || "Leitung / Admin"}
                                                onChange={(e) => onAssignOwner?.(item.id, e.target.value)}
                                                style={{
                                                    backgroundColor: "#141414",
                                                    color: "#ddd",
                                                    border: "1px solid #3d3d3d",
                                                    borderRadius: "6px",
                                                    padding: "5px 8px",
                                                    fontSize: "12px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                {OWNER_OPTIONS.map((owner) => (
                                                    <option key={owner} value={owner}>
                                                        {owner}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td style={{ padding: "12px" }}>
                                            <select
                                                value={currentStatus}
                                                onChange={(e) => onUpdateStatus?.(item.id, e.target.value)}
                                                style={{
                                                    backgroundColor:
                                                        currentStatus === "Aktiv"
                                                            ? "#14331e"
                                                            : currentStatus === "Reserviert"
                                                                ? "#382914"
                                                                : currentStatus === "Verkauft"
                                                                    ? "#1e293b"
                                                                    : "#2a2a2a",
                                                    color:
                                                        currentStatus === "Aktiv"
                                                            ? "#4ade80"
                                                            : currentStatus === "Reserviert"
                                                                ? "#f59e0b"
                                                                : currentStatus === "Verkauft"
                                                                    ? "#93c5fd"
                                                                    : "#aaa",
                                                    border: "1px solid #444",
                                                    borderRadius: "6px",
                                                    padding: "5px 8px",
                                                    fontSize: "12px",
                                                    fontWeight: "bold",
                                                    cursor: "pointer",
                                                    outline: "none"
                                                }}
                                            >
                                                <option value="Aktiv">🟢 Aktiv</option>
                                                <option value="Entwurf">⚪ Entwurf</option>
                                                <option value="Reserviert">🟡 Reserviert</option>
                                                <option value="Verkauft">🔵 Verkauft</option>
                                            </select>
                                        </td>
                                        <td style={{ padding: "12px" }}>
                                            <div style={{ display: "flex", gap: "6px" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingInserat({ ...item })}
                                                    title="Inserat bearbeiten"
                                                    style={{
                                                        backgroundColor: "#1f2937",
                                                        border: "1px solid #374151",
                                                        color: "#93c5fd",
                                                        borderRadius: "6px",
                                                        padding: "6px 8px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteInserat?.(item.id)}
                                                    title="Inserat löschen"
                                                    style={{
                                                        backgroundColor: "#2e1515",
                                                        border: "1px solid #552222",
                                                        color: "#ff8b8b",
                                                        borderRadius: "6px",
                                                        padding: "6px 8px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === "vergleich" && (
                <div ref={compareTableRef}>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "12px",
                            marginBottom: "16px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <ArrowUpDown size={15} color="#fbbf24" />
                            <span style={{ fontSize: "12px", color: "#aaa", fontWeight: "bold" }}>Sortieren nach:</span>
                            {[
                                { key: "ranking", label: "Ranking-Score" },
                                { key: "rating", label: "★ Bewertung" },
                                { key: "votes", label: "Stimmen" },
                                { key: "pricePerSqm", label: "CHF / m² (günstig)" }
                            ].map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setSortBy(opt.key)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "6px",
                                        border: sortBy === opt.key ? "1px solid #fbbf24" : "1px solid #333",
                                        backgroundColor: sortBy === opt.key ? "#332910" : "#222",
                                        color: sortBy === opt.key ? "#fbbf24" : "#bbb",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        {selectedCompareIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSelectedCompareIds([])}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #444",
                                    backgroundColor: "#222",
                                    color: "#ddd",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <RotateCcw size={13} /> Auswahl zurücksetzen ({selectedCompareIds.length})
                            </button>
                        )}
                    </div>

                    <div style={{ overflowX: "auto", marginBottom: "24px" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                            <tr style={{ backgroundColor: "#202020", color: "#999", textAlign: "left" }}>
                                <th style={{ padding: "10px" }}>Vergleich</th>
                                <th style={{ padding: "10px" }}>Rang</th>
                                <th style={{ padding: "10px" }}>Objekt</th>
                                <th style={{ padding: "10px" }}>Preis / m²</th>
                                <th style={{ padding: "10px" }}>Score</th>
                                <th style={{ padding: "10px" }}>User-Bewertung</th>
                            </tr>
                            </thead>
                            <tbody>
                            {evaluatedInserate.map((item) => {
                                const checked = selectedCompareIds.includes(item.id);
                                return (
                                    <tr key={item.id} style={{ borderBottom: "1px solid #282828" }}>
                                        <td style={{ padding: "10px" }}>
                                            <button
                                                type="button"
                                                onClick={() => toggleCompareSelection(item.id)}
                                                style={{ background: "none", border: "none", color: "#fbbf24", cursor: "pointer" }}
                                            >
                                                {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                                            </button>
                                        </td>
                                        <td style={{ padding: "10px", fontWeight: "bold", color: "#fbbf24" }}>#{item.rank}</td>
                                        <td style={{ padding: "10px", fontWeight: "bold", color: "#fff" }}>
                                            {item.title} <span style={{ color: "#888", fontWeight: "normal" }}>({item.ort})</span>
                                        </td>
                                        <td style={{ padding: "10px", color: "#ccc" }}>
                                            {item.preis}
                                            {item.pricePerSqm ? ` (${item.pricePerSqm.toLocaleString("de-CH")} CHF/m²)` : ""}
                                        </td>
                                        <td style={{ padding: "10px", color: "#4ade80", fontWeight: "bold" }}>{item.rankingScore}</td>
                                        <td style={{ padding: "10px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                                {[1, 2, 3, 4, 5].map((starVal) => (
                                                    <button
                                                        key={starVal}
                                                        type="button"
                                                        onClick={() => handleUserScore(item.id, starVal, 0)}
                                                        style={{
                                                            background: "none",
                                                            border: "none",
                                                            color: (item.userStars ?? Math.round(item.avgRating)) >= starVal ? "#fbbf24" : "#555",
                                                            cursor: "pointer",
                                                            padding: 0
                                                        }}
                                                    >
                                                        <Star size={14} fill="currentColor" />
                                                    </button>
                                                ))}
                                                <span style={{ fontSize: "12px", color: "#bbb" }}>
                                                        {item.avgRating} ({item.totalVotes})
                                                    </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUserScore(item.id, null, 1)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "3px",
                                                        padding: "3px 7px",
                                                        borderRadius: "5px",
                                                        border: "1px solid #333",
                                                        backgroundColor: "#222",
                                                        color: "#ddd",
                                                        fontSize: "11px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <ThumbsUp size={11} /> +1
                                                </button>
                                                {userRatings[item.id] && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleResetRating(item.id)}
                                                        style={{
                                                            background: "none",
                                                            border: "none",
                                                            color: "#888",
                                                            fontSize: "11px",
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        Reset
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>

                    {comparePool.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                            {comparePool.map((c) => (
                                <div
                                    key={c.id}
                                    style={{
                                        backgroundColor: "#202020",
                                        border: "1px solid #333",
                                        borderRadius: "8px",
                                        padding: "12px",
                                        fontSize: "12px"
                                    }}
                                >
                                    <div style={{ fontWeight: "bold", color: "#fff", fontSize: "14px" }}>{c.title}</div>
                                    <div style={{ color: "#999", marginTop: "2px" }}>{c.ort} • Rang #{c.rank}</div>
                                    <div style={{ color: "#e62b2b", fontWeight: "bold", marginTop: "6px" }}>{c.preis}</div>
                                    <div style={{ color: "#bbb", marginTop: "4px" }}>
                                        {c.zimmer} • {c.flaeche} • Score {c.rankingScore}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "neu" && (
                <form onSubmit={handleCreateSubmit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                    {/* Exposé-PDF-OCR Auto-Fill */}
                    <div
                        style={{
                            gridColumn: "1 / -1",
                            backgroundColor: "#1d1a26",
                            border: "1px dashed #6366f1",
                            borderRadius: "10px",
                            padding: "14px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "12px"
                        }}
                    >
                        <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#c7d2fe", fontWeight: "bold", fontSize: "13px" }}>
                                <Sparkles size={15} /> Exposé-PDF-OCR &amp; Auto-Fill
                            </div>
                            <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "3px" }}>
                                PDF-Exposé, Textdatei oder Scan hochladen – Titel, Ort, Preis, Zimmer, Fläche &amp; SIA-Hinweise werden automatisch erkannt.
                            </div>
                            {ocrSummary && (
                                <div style={{ fontSize: "11px", color: "#4ade80", marginTop: "4px" }}>{ocrSummary}</div>
                            )}
                        </div>
                        <label
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                borderRadius: "8px",
                                backgroundColor: "#4f46e5",
                                color: "#fff",
                                fontSize: "12px",
                                fontWeight: "bold",
                                cursor: "pointer"
                            }}
                        >
                            <FileText size={14} />
                            {ocrLoading ? "Analysiere..." : "Exposé-PDF / Scan auslesen"}
                            <input
                                type="file"
                                accept=".pdf,.txt,.md,.png,.jpg,.jpeg"
                                style={{ display: "none" }}
                                onChange={(e) => {
                                    handleExposeOcrUpload(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />
                        </label>
                    </div>

                    <div>
                        <label style={labelStyle}>Objekttitel *</label>
                        <input
                            type="text"
                            value={formTitle}
                            onChange={(e) => setFormTitle(e.target.value)}
                            placeholder="z. B. Attico vista lago"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Ort</label>
                        <input
                            type="text"
                            value={formOrt}
                            onChange={(e) => setFormOrt(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Kaufpreis (CHF)</label>
                        <input
                            type="text"
                            value={formPreis}
                            onChange={(e) => setFormPreis(e.target.value)}
                            placeholder="z. B. 950'000 CHF"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Zimmer</label>
                        <input
                            type="text"
                            value={formZimmer}
                            onChange={(e) => setFormZimmer(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Wohnfläche</label>
                        <input
                            type="text"
                            value={formFlaeche}
                            onChange={(e) => setFormFlaeche(e.target.value)}
                            placeholder="z. B. 125 m²"
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Personen</label>
                        <input
                            type="text"
                            value={formPersonen}
                            onChange={(e) => setFormPersonen(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Badge / Tag</label>
                        <input
                            type="text"
                            value={formTag}
                            onChange={(e) => setFormTag(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Status</label>
                        <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)} style={inputStyle}>
                            <option value="Aktiv">Aktiv</option>
                            <option value="Entwurf">Entwurf</option>
                            <option value="Reserviert">Reserviert</option>
                            <option value="Verkauft">Verkauft</option>
                        </select>
                    </div>
                    <div>
                        <label style={labelStyle}>Zuständig</label>
                        <select value={formVerantwortlich} onChange={(e) => setFormVerantwortlich(e.target.value)} style={inputStyle}>
                            {OWNER_OPTIONS.map((owner) => (
                                <option key={owner} value={owner}>
                                    {owner}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                        <label style={labelStyle}>Titocci Metallbau-Notiz (SIA / BKP)</label>
                        <input
                            type="text"
                            value={formMetallbauNote}
                            onChange={(e) => setFormMetallbauNote(e.target.value)}
                            placeholder="z. B. Geländer nach SIA 358 kalkuliert"
                            style={inputStyle}
                        />
                    </div>

                    {/* Multi-Bild & Titelbild-Upload */}
                    <div
                        style={{
                            gridColumn: "1 / -1",
                            backgroundColor: "#202020",
                            border: "1px solid #303030",
                            borderRadius: "8px",
                            padding: "12px"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                            <span style={{ fontSize: "12px", fontWeight: "bold", color: "#ddd" }}>
                                <ImagePlus size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                                Objektfotos &amp; Titelbild ({formImages.length})
                            </span>
                            <label
                                style={{
                                    padding: "6px 12px",
                                    borderRadius: "6px",
                                    border: "1px solid #444",
                                    backgroundColor: "#262626",
                                    color: "#fff",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                Fotos hochladen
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
                        {formImages.length > 0 && (
                            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
                                {formImages.map((src, idx) => (
                                    <div key={idx} style={{ position: "relative", width: "92px" }}>
                                        <img
                                            src={src}
                                            alt={`Upload ${idx + 1}`}
                                            style={{
                                                width: "92px",
                                                height: "64px",
                                                objectFit: "cover",
                                                borderRadius: "6px",
                                                border: idx === 0 ? "2px solid #e62b2b" : "1px solid #444"
                                            }}
                                        />
                                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "10px" }}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setFormImages((prev) => [src, ...prev.filter((_, i) => i !== idx)])
                                                }
                                                style={{ background: "none", border: "none", color: idx === 0 ? "#4ade80" : "#93c5fd", cursor: "pointer", padding: 0 }}
                                            >
                                                {idx === 0 ? "Titelbild" : "Als Titel"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setFormImages((prev) => prev.filter((_, i) => i !== idx))}
                                                style={{ background: "none", border: "none", color: "#ff8b8b", cursor: "pointer", padding: 0 }}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Dokumenten- & Bauplan-Vault */}
                    <div
                        style={{
                            gridColumn: "1 / -1",
                            backgroundColor: "#202020",
                            border: "1px solid #303030",
                            borderRadius: "8px",
                            padding: "12px"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                            <span style={{ fontSize: "12px", fontWeight: "bold", color: "#ddd" }}>
                                <FileText size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
                                Dokumenten- &amp; Bauplan-Vault ({formDocuments.length})
                            </span>
                            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                                <select
                                    value={docCategory}
                                    onChange={(e) => setDocCategory(e.target.value)}
                                    style={{ ...inputStyle, width: "auto", padding: "5px 8px", fontSize: "12px" }}
                                >
                                    {DOC_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                                <label
                                    style={{
                                        padding: "6px 12px",
                                        borderRadius: "6px",
                                        border: "1px solid #444",
                                        backgroundColor: "#262626",
                                        color: "#fff",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    Dokument hinzufügen
                                    <input
                                        type="file"
                                        accept=".pdf,.png,.jpg,.jpeg,.txt,.dwg"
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
                        {formDocuments.length > 0 && (
                            <div style={{ display: "grid", gap: "6px", marginTop: "10px" }}>
                                {formDocuments.map((doc) => (
                                    <div
                                        key={doc.id}
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            padding: "6px 10px",
                                            backgroundColor: "#161616",
                                            borderRadius: "6px",
                                            fontSize: "12px"
                                        }}
                                    >
                                        <span>
                                            <strong style={{ color: "#fbbf24" }}>[{doc.category}]</strong> {doc.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setFormDocuments((prev) => prev.filter((d) => d.id !== doc.id))}
                                            style={{ background: "none", border: "none", color: "#ff8b8b", cursor: "pointer" }}
                                        >
                                            Entfernen
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                        <button
                            type="submit"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "10px 18px",
                                borderRadius: "8px",
                                border: "none",
                                backgroundColor: "#e62b2b",
                                color: "#fff",
                                fontWeight: "bold",
                                cursor: "pointer"
                            }}
                        >
                            <Save size={15} /> Inserat speichern
                        </button>
                    </div>
                </form>
            )}

            {activeTab === "leads" && (
                <div>
                    <form
                        onSubmit={handleAddLeadSubmit}
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                            gap: "12px",
                            marginBottom: "20px",
                            backgroundColor: "#202020",
                            padding: "14px",
                            borderRadius: "8px",
                            border: "1px solid #303030"
                        }}
                    >
                        <div
                            style={{
                                gridColumn: "1 / -1",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                gap: "8px",
                                paddingBottom: "8px",
                                borderBottom: "1px solid #2e2e2e"
                            }}
                        >
                            <span style={{ fontSize: "12px", color: "#c7d2fe", fontWeight: "bold" }}>
                                <Sparkles size={13} style={{ display: "inline", marginRight: "5px" }} />
                                Anfrage-PDF / Visitenkarte per OCR auslesen
                            </span>
                            <label
                                style={{
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    backgroundColor: "#312e81",
                                    color: "#e0e7ff",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                {leadOcrLoading ? "Lese Dokument..." : "Kontakt-PDF / Text importieren"}
                                <input
                                    type="file"
                                    accept=".pdf,.txt,.png,.jpg,.jpeg"
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                        handleLeadOcrUpload(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                />
                            </label>
                        </div>

                        <div>
                            <label style={labelStyle}>Name / Firma *</label>
                            <input
                                type="text"
                                value={leadName}
                                onChange={(e) => setLeadName(e.target.value)}
                                placeholder="Name des Interessenten"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>E-Mail *</label>
                            <input
                                ref={emailInputRef}
                                type="email"
                                value={leadEmail}
                                onChange={handleEmailChange}
                                placeholder="name@beispiel.ch"
                                style={inputStyle}
                            />
                            {emailError && <div style={{ color: "#ff7b7b", fontSize: "11px", marginTop: "4px" }}>{emailError}</div>}
                        </div>
                        <div>
                            <label style={labelStyle}>Telefon</label>
                            <input
                                type="text"
                                value={leadPhone}
                                onChange={(e) => setLeadPhone(e.target.value)}
                                placeholder="+41 91 000 00 00"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Objekt</label>
                            <select
                                value={leadObjekt}
                                onChange={(e) => setLeadObjekt(e.target.value)}
                                style={inputStyle}
                            >
                                <option value="">Allgemeine Anfrage</option>
                                {inserate.map((ins) => (
                                    <option key={ins.id} value={ins.title}>
                                        {ins.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div style={{ gridColumn: "1 / -1" }}>
                            <label style={labelStyle}>Notiz</label>
                            <input
                                type="text"
                                value={leadNote}
                                onChange={(e) => setLeadNote(e.target.value)}
                                placeholder="Besichtigungstermin, Metallbau-Offerte..."
                                style={inputStyle}
                            />
                        </div>
                        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                            <button
                                type="submit"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "8px 16px",
                                    borderRadius: "6px",
                                    border: "none",
                                    backgroundColor: "#e62b2b",
                                    color: "#fff",
                                    fontWeight: "bold",
                                    cursor: "pointer",
                                    fontSize: "13px"
                                }}
                            >
                                <ShieldCheck size={14} /> Lead erfassen
                            </button>
                        </div>
                    </form>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            {["alle", "Neu", "In Prüfung", "Besichtigung", "Abgeschlossen"].map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setLeadStatusFilter(st)}
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "5px",
                                        border: leadStatusFilter === st ? "1px solid #e62b2b" : "1px solid #333",
                                        backgroundColor: leadStatusFilter === st ? "#381414" : "#222",
                                        color: leadStatusFilter === st ? "#ff7b7b" : "#aaa",
                                        fontSize: "12px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {st === "alle" ? "Alle Leads" : st}
                                </button>
                            ))}
                        </div>

                        <div>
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
                            <button
                                type="button"
                                onClick={() => leadImportInputRef.current?.click()}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid #383838",
                                    backgroundColor: "#222",
                                    color: "#93c5fd",
                                    fontSize: "12px",
                                    cursor: "pointer"
                                }}
                            >
                                <Upload size={13} /> Leads Excel/CSV Import
                            </button>
                        </div>
                    </div>

                    <div style={{ display: "grid", gap: "10px" }}>
                        {filteredLeads.map((lead) => (
                            <div
                                key={lead.id}
                                style={{
                                    backgroundColor: "#202020",
                                    border: "1px solid #303030",
                                    borderRadius: "8px",
                                    padding: "12px 14px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "10px",
                                    fontSize: "13px"
                                }}
                            >
                                <div>
                                    <strong style={{ color: "#fff" }}>{lead.name}</strong> •{" "}
                                    <span style={{ color: "#bbb" }}>{lead.email}</span> •{" "}
                                    <span style={{ color: "#999" }}>{lead.phone}</span>
                                    <div style={{ fontSize: "12px", color: "#fbbf24", marginTop: "3px" }}>
                                        Objekt: {lead.objektTitle} ({lead.date})
                                    </div>
                                    {lead.note && <div style={{ fontSize: "12px", color: "#ccc", marginTop: "2px" }}>{lead.note}</div>}
                                </div>

                                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                                    <select
                                        aria-label={`Lead-Zuständigkeit für ${lead.name}`}
                                        value={lead.verantwortlich || "Leitung / Admin"}
                                        onChange={(e) => onAssignLeadOwner?.(lead.id, e.target.value)}
                                        style={{
                                            backgroundColor: "#141414",
                                            color: "#ddd",
                                            border: "1px solid #444",
                                            borderRadius: "6px",
                                            padding: "5px 8px",
                                            fontSize: "12px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        {OWNER_OPTIONS.map((owner) => (
                                            <option key={owner} value={owner}>
                                                {owner}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={lead.status || "Neu"}
                                        onChange={(e) => onUpdateLeadStatus?.(lead.id, e.target.value)}
                                        style={{
                                            backgroundColor: "#141414",
                                            color: "#fff",
                                            border: "1px solid #444",
                                            borderRadius: "6px",
                                            padding: "5px 8px",
                                            fontSize: "12px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <option value="Neu">Neu</option>
                                        <option value="In Prüfung">In Prüfung</option>
                                        <option value="Besichtigung">Besichtigung</option>
                                        <option value="Abgeschlossen">Abgeschlossen</option>
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Bearbeitungs-Modal für bestehendes Inserat */}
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
                    <div
                        style={{
                            backgroundColor: "#1a1a1a",
                            border: "1px solid #333",
                            borderRadius: "12px",
                            padding: "20px",
                            width: "100%",
                            maxWidth: "640px",
                            maxHeight: "90vh",
                            overflowY: "auto",
                            color: "#fff"
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                            <h3 style={{ margin: 0 }}>Inserat bearbeiten</h3>
                            <button
                                type="button"
                                onClick={() => setEditingInserat(null)}
                                style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEditInserat} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                            <div>
                                <label style={labelStyle}>Objekttitel *</label>
                                <input
                                    type="text"
                                    value={editingInserat.title || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, title: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Ort</label>
                                <input
                                    type="text"
                                    value={editingInserat.ort || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, ort: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Preis</label>
                                <input
                                    type="text"
                                    value={editingInserat.preis || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, preis: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Zimmer</label>
                                <input
                                    type="text"
                                    value={editingInserat.zimmer || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, zimmer: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Wohnfläche</label>
                                <input
                                    type="text"
                                    value={editingInserat.flaeche || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, flaeche: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Tag</label>
                                <input
                                    type="text"
                                    value={editingInserat.tag || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, tag: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Metallbau-Notiz</label>
                                <input
                                    type="text"
                                    value={editingInserat.metallbauNote || ""}
                                    onChange={(e) => setEditingInserat((p) => ({ ...p, metallbauNote: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1", borderTop: "1px solid #2b2b2b", paddingTop: "10px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>Fotos aktualisieren</span>
                                    <label style={{ fontSize: "12px", color: "#93c5fd", cursor: "pointer" }}>
                                        + Fotos hinzufügen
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
                                </div>
                            </div>

                            <div style={{ gridColumn: "1 / -1", borderTop: "1px solid #2b2b2b", paddingTop: "10px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>
                                        Dokumente ({(editingInserat.documents || []).length})
                                    </span>
                                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                        <select
                                            value={editDocCategory}
                                            onChange={(e) => setEditDocCategory(e.target.value)}
                                            style={{ ...inputStyle, width: "auto", padding: "4px 8px", fontSize: "12px" }}
                                        >
                                            {DOC_CATEGORIES.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                        </select>
                                        <label style={{ fontSize: "12px", color: "#93c5fd", cursor: "pointer" }}>
                                            + Dokument
                                            <input
                                                type="file"
                                                accept=".pdf,.png,.jpg,.jpeg,.txt,.dwg"
                                                multiple
                                                style={{ display: "none" }}
                                                onChange={(e) => {
                                                    handleFormDocumentUpload(e.target.files, editDocCategory, true);
                                                    e.target.value = "";
                                                }}
                                            />
                                        </label>
                                    </div>
                                </div>
                                {(editingInserat.documents || []).map((doc) => (
                                    <div key={doc.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginTop: "6px", color: "#ccc" }}>
                                        <span>[{doc.category}] {doc.name}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEditingInserat((p) => ({
                                                    ...p,
                                                    documents: (p.documents || []).filter((d) => d.id !== doc.id)
                                                }))
                                            }
                                            style={{ background: "none", border: "none", color: "#ff8b8b", cursor: "pointer" }}
                                        >
                                            Entfernen
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                                <button
                                    type="button"
                                    onClick={() => setEditingInserat(null)}
                                    style={{ padding: "8px 14px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "#262626", color: "#fff", cursor: "pointer" }}
                                >
                                    Abbrechen
                                </button>
                                <button
                                    type="submit"
                                    style={{ padding: "8px 16px", borderRadius: "6px", border: "none", backgroundColor: "#e62b2b", color: "#fff", fontWeight: "bold", cursor: "pointer" }}
                                >
                                    Änderungen speichern
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}