import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as XLSX from "xlsx";
import MaklerDashboard from "../components/MaklerDashboard.jsx";
import ImmobilienInseratePage from "../pages/ImobilieninseratePage.jsx";
import {
    extractReadableTextFromBuffer,
    parseInseratFromText,
    parseMetallbauFromText,
    parseLeadFromText,
    analyzeUploadedDocument
} from "../utils/documentOcr.js";

const mockPdfSave = vi.fn();

vi.mock("jspdf", () => ({
    jsPDF: vi.fn().mockImplementation(() => ({
        setFontSize: vi.fn(),
        setTextColor: vi.fn(),
        text: vi.fn(),
        splitTextToSize: vi.fn((txt) => [txt]),
        save: mockPdfSave
    }))
}));

vi.mock("html2pdf.js", () => ({
    default: () => ({
        from: () => ({
            set: () => ({
                save: vi.fn().mockResolvedValue(undefined)
            })
        })
    })
}));

vi.mock("sql.js", () => ({
    default: vi.fn().mockRejectedValue(new Error("Mocked sql.js"))
}));

function makeMockFile(name, content, type = "text/plain") {
    const bytes = new TextEncoder().encode(content);
    return {
        name,
        type,
        size: bytes.byteLength,
        arrayBuffer: vi.fn().mockResolvedValue(bytes.buffer),
        text: vi.fn().mockResolvedValue(content)
    };
}

describe("documentOcr Hilfsfunktionen", () => {
    it("extrahiert Text aus unkomprimierten PDF-Text-Operatoren", () => {
        const fakePdf = "%PDF-1.4\nBT (Attico Vista Lago Locarno) Tj (Kaufpreis: 1'250'000 CHF) Tj ET";
        const buf = new TextEncoder().encode(fakePdf).buffer;
        const text = extractReadableTextFromBuffer(buf, "expose.pdf");
        expect(text).toContain("Attico Vista Lago Locarno");
        expect(text).toContain("1'250'000 CHF");
    });

    it("parst Inserat-Felder aus Exposé-Text", () => {
        const parsed = parseInseratFromText(
            "Objekttitel: Villa Panoramica Ascona\nOrt: Ascona TI\nKaufpreis: CHF 1'450'000\nZimmer: 5.5 Zimmer\nWohnfläche: 185 m²\nFür 6 Personen\nBalkongeländer nach SIA 358 in Chromstahl"
        );
        expect(parsed.title).toBe("Villa Panoramica Ascona");
        expect(parsed.ort).toBe("Ascona TI");
        expect(parsed.preis).toMatch(/1[’']450[’']000 CHF/);
        expect(parsed.zimmer).toBe("5.5 Zimmer");
        expect(parsed.flaeche).toBe("185 m²");
        expect(parsed.personen).toBe("6");
        expect(parsed.metallbauNote).toContain("SIA 358");
    });

    it("parst Metallbau-Masse (Laufmeter, Gewerk, Material) aus Bauplan-Text", () => {
        const parsed = parseMetallbauFromText(
            "Ausschreibung BKP 272.1: 18 lfm Balkongeländer + 6 lfm Handlauf in Chromstahl V4A, ab Werk"
        );
        expect(parsed.metalLfm).toBe(24);
        expect(parsed.metalMaterial).toBe("Chromstahl / Inox");
        expect(parsed.metalMontage).toBe("Nur Lieferung ab Werk");
    });

    it("parst Kontaktdaten für Leads aus Anfragetext", () => {
        const parsed = parseLeadFromText(
            "Name: Studio Architettura Ticino\nE-Mail: info@arch-ticino.ch\nTelefon: +41 91 755 22 33\nObjekt: Attico con terrazza panoramica"
        );
        expect(parsed.name).toBe("Studio Architettura Ticino");
        expect(parsed.email).toBe("info@arch-ticino.ch");
        expect(parsed.phone).toBe("+41 91 755 22 33");
        expect(parsed.objektTitle).toBe("Attico con terrazza panoramica");
    });

    it("nutzt lokalen Fallback wenn /api/ocr-extract nicht verfügbar ist", async () => {
        const file = makeMockFile(
            "expose-test.txt",
            "Titel: Casa Bellavista\nOrt: Minusio TI\nKaufpreis: 980'000 CHF\n4.5 Zimmer\n130 m²"
        );
        const result = await analyzeUploadedDocument(file, "inserat", { useRemoteOcr: false });
        expect(result.source).toBe("lokaler PDF/Text-Parser");
        expect(result.data.title).toBe("Casa Bellavista");
        expect(result.data.ort).toBe("Minusio TI");
    });
});

describe("MaklerDashboard Uploads, OCR, Editing & Zuständigkeit", () => {
    const sampleInserate = [
        {
            id: 1,
            title: "Attico Locarno",
            ort: "Locarno TI",
            preis: "1'100'000 CHF",
            zimmer: "4.5 Zimmer",
            flaeche: "130 m²",
            status: "Aktiv",
            verantwortlich: "Leitung / Admin",
            metallbauNote: "SIA 358 Geländer"
        }
    ];

    const sampleLeads = [
        {
            id: 10,
            name: "Luca Bernasconi",
            email: "luca@mock.ch",
            phone: "+41 79 111 22 33",
            objektTitle: "Attico Locarno",
            status: "Neu",
            verantwortlich: "Leitung / Admin",
            date: "08.12.2026"
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline in test")));
    });

    it("ermöglicht Inline-Bearbeitung und Zuständigkeits-Zuweisung für Inserate & Leads", () => {
        const onUpdateInserat = vi.fn();
        const onAssignOwner = vi.fn();
        const onAssignLeadOwner = vi.fn();

        render(
            <MaklerDashboard
                inserate={sampleInserate}
                leads={sampleLeads}
                onUpdateInserat={onUpdateInserat}
                onAssignOwner={onAssignOwner}
                onAssignLeadOwner={onAssignLeadOwner}
            />
        );

        const ownerSelect = screen.getByLabelText("Zuständig für Attico Locarno");
        fireEvent.change(ownerSelect, { target: { value: "Metallbau-Offerte" } });
        expect(onAssignOwner).toHaveBeenCalledWith(1, "Metallbau-Offerte");

        fireEvent.click(screen.getByTitle("Inserat bearbeiten"));
        const titleInput = screen.getByDisplayValue("Attico Locarno");
        fireEvent.change(titleInput, { target: { value: "Attico Locarno Renoviert" } });
        fireEvent.click(screen.getByRole("button", { name: /Änderungen speichern/i }));

        expect(onUpdateInserat).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ title: "Attico Locarno Renoviert" })
        );

        fireEvent.click(screen.getByRole("button", { name: /Interessenten & Leads/i }));
        const leadOwnerSelect = screen.getByLabelText("Lead-Zuständigkeit für Luca Bernasconi");
        fireEvent.change(leadOwnerSelect, { target: { value: "Makler Tessin" } });
        expect(onAssignLeadOwner).toHaveBeenCalledWith(10, "Makler Tessin");
    });

    it("liest ein Exposé-Dokument per OCR im Tab 'Neues Inserat erfassen' aus und speichert es", async () => {
        const onCreateInserat = vi.fn();
        const { container } = render(
            <MaklerDashboard inserate={sampleInserate} leads={sampleLeads} onCreateInserat={onCreateInserat} />
        );

        fireEvent.click(screen.getByRole("button", { name: /Neues Inserat erfassen/i }));

        const ocrFile = new File(
            ["Objekttitel: Residenza Brissago\nOrt: Brissago TI\nKaufpreis: 1'320'000 CHF\nZimmer: 5.5 Zimmer\n160 m²\nSIA 358 Balkongeländer"],
            "brissago-expose.txt",
            { type: "text/plain" }
        );
        if (!ocrFile.arrayBuffer) {
            ocrFile.arrayBuffer = async () => new TextEncoder().encode(
                "Objekttitel: Residenza Brissago\nOrt: Brissago TI\nKaufpreis: 1'320'000 CHF\nZimmer: 5.5 Zimmer\n160 m²\nSIA 358 Balkongeländer"
            ).buffer;
        }

        const ocrInput = container.querySelector('input[accept=".pdf,.txt,.md,.png,.jpg,.jpeg"]');
        fireEvent.change(ocrInput, { target: { files: [ocrFile] } });

        await waitFor(() => {
            expect(screen.getByDisplayValue("Residenza Brissago")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: /Inserat speichern/i }));
        expect(onCreateInserat).toHaveBeenCalledWith(
            expect.objectContaining({
                title: "Residenza Brissago",
                ort: "Brissago TI"
            })
        );
    });

    it("importiert Inserate aus einer Excel-Datei (.xlsx)", async () => {
        const onCreateInserat = vi.fn();
        const { container } = render(
            <MaklerDashboard inserate={sampleInserate} leads={sampleLeads} onCreateInserat={onCreateInserat} />
        );

        const ws = XLSX.utils.json_to_sheet([
            {
                Titel: "Casa Gordola Import",
                Ort: "Gordola TI",
                Preis: "880000",
                Zimmer: "4.5 Zimmer",
                Flaeche: "120"
            }
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Inserate");
        const xlsxOut = XLSX.write(wb, { type: "array", bookType: "xlsx" });

        const excelFile = {
            name: "import.xlsx",
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            arrayBuffer: vi.fn().mockResolvedValue(xlsxOut)
        };

        const importInput = container.querySelector('input[accept=".xlsx,.xls,.csv"]');
        fireEvent.change(importInput, { target: { files: [excelFile] } });

        await waitFor(() => {
            expect(onCreateInserat).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "Casa Gordola Import",
                    ort: "Gordola TI",
                    preis: "880000 CHF"
                })
            );
        });
    });
});

describe("ImobilieninseratePage PDF-Exposé, Metallbau-OCR & Buchungen", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    });

    it("lädt ein PDF-Exposé via jsPDF herunter und erstellt eine Terminbuchung", async () => {
        render(
            <MemoryRouter>
                <ImmobilienInseratePage lang="de" />
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("Attico con terrazza panoramica")).toBeInTheDocument();
        });

        const pdfButtons = screen.getAllByRole("button", { name: /PDF-Exposé/i });
        fireEvent.click(pdfButtons[0]);
        expect(mockPdfSave).toHaveBeenCalledTimes(1);

        const bookingButtons = screen.getAllByRole("button", { name: /Termin buchen/i });
        fireEvent.click(bookingButtons[0]);

        fireEvent.change(screen.getByPlaceholderText(/Marco Conti/i), {
            target: { value: "Giulia Rossi" }
        });
        fireEvent.change(screen.getByPlaceholderText(/name@beispiel\.ch/i), {
            target: { value: "giulia@ticino.ch" }
        });
        fireEvent.click(screen.getByRole("button", { name: /Buchung verbindlich eintragen/i }));

        expect(screen.getByText(/Buchung erfasst!/i)).toBeInTheDocument();
    });
});
