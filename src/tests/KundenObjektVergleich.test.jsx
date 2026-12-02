import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import KundenObjektVergleich from "../components/KundenObjektVergleich.jsx";
import ImmobilienInseratePage from "../pages/ImobilieninseratePage.jsx";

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
    default: vi.fn().mockRejectedValue(new Error("Mocked sql.js in unit test"))
}));

const SAMPLE_ITEMS = [
    {
        id: 1,
        title: "Attico Locarno",
        ort: "Locarno TI",
        preis: "1'000'000 CHF",
        zimmer: "4.5 Zimmer",
        flaeche: "120 m²",
        personen: "4 Personen",
        metallbauNote: "Panoramageländer nach SIA 358 kalkuliert & montiert"
    },
    {
        id: 2,
        title: "Casa Avegno",
        ort: "Locarno TI",
        preis: "900'000 CHF",
        zimmer: "4.5 Zimmer",
        flaeche: "150 m²",
        personen: "4 Personen",
        metallbauNote: "Balkonbrüstung Glas/Stahl – SIA-358-Prüfung offen"
    }
];

describe("KundenObjektVergleich", () => {
    beforeEach(() => {
        localStorage.clear();
        Element.prototype.scrollIntoView = vi.fn();
    });

    it("zeigt den leeren Zustand an, wenn keine Objekte ausgewählt sind", () => {
        render(<KundenObjektVergleich comparedItems={[]} />);
        expect(screen.getByText(/Noch keine Objekte zum Vergleich ausgewählt/i)).toBeInTheDocument();
    });

    it("zeigt Bestwert-Markierungen, Metallbau-Reserve und blendet gleiche Zeilen bei 'Nur Unterschiede' aus", () => {
        render(<KundenObjektVergleich comparedItems={SAMPLE_ITEMS} />);

        expect(screen.getByText("Attico Locarno")).toBeInTheDocument();
        expect(screen.getByText("Casa Avegno")).toBeInTheDocument();
        expect(screen.getByText("0 CHF (SIA 358)")).toBeInTheDocument();
        expect(screen.getAllByText(/Bestwert/i).length).toBeGreaterThan(0);

        // Zimmer ist bei beiden 4.5 Zimmer -> sichtbar im Standardmodus
        expect(screen.getAllByText("Zimmer:").length).toBe(2);

        // Klick auf "Nur Unterschiede" blendet identische Felder (Zimmer, Personen, Ort) aus
        fireEvent.click(screen.getByRole("button", { name: /Nur Unterschiede/i }));
        expect(screen.queryByText("Zimmer:")).not.toBeInTheDocument();
        expect(screen.getAllByText("Kaufpreis:").length).toBe(2);
    });

    it("unterstützt den Match-Gewichtungs-Dialog und das Buchen eines Termins", () => {
        const onBook = vi.fn();
        render(<KundenObjektVergleich items={SAMPLE_ITEMS} onBookAppointment={onBook} />);

        fireEvent.click(screen.getByRole("button", { name: /Match-Gewichtung/i }));
        expect(screen.getByText(/Preis-Gewichtung:/i)).toBeInTheDocument();

        const visitButtons = screen.getAllByRole("button", { name: /Besichtigung anfragen/i });
        fireEvent.click(visitButtons[0]);
        expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 1, title: "Attico Locarno" }));
    });
});

describe("ImobilieninseratePage Sticky-Vergleichsleiste", () => {
    beforeEach(() => {
        localStorage.clear();
        Element.prototype.scrollIntoView = vi.fn();
        window.history.replaceState({}, "", "/");
    });

    it("zeigt die Sticky-Vergleichsleiste an, öffnet den Vergleich und leert die Auswahl", () => {
        render(
            <MemoryRouter>
                <ImmobilienInseratePage />
            </MemoryRouter>
        );

        expect(screen.queryByLabelText("Sticky Objekt-Vergleichsleiste")).not.toBeInTheDocument();

        const compareButtons = screen.getAllByRole("button", { name: /^Vergleichen$/i });
        fireEvent.click(compareButtons[0]);
        fireEvent.click(compareButtons[1]);

        const stickyBar = screen.getByLabelText("Sticky Objekt-Vergleichsleiste");
        expect(stickyBar).toBeInTheDocument();
        expect(within(stickyBar).getByText(/Vergleich \(2\/3\)/i)).toBeInTheDocument();

        // Vergleich öffnen über Sticky-Leiste
        fireEvent.click(within(stickyBar).getByRole("button", { name: /Jetzt vergleichen/i }));
        expect(screen.getByRole("heading", { name: /Objekt-Vergleich \(Kundenansicht\)/i })).toBeInTheDocument();

        // Über Sticky-Leiste leeren
        fireEvent.click(within(stickyBar).getByRole("button", { name: /Leeren/i }));
        expect(screen.queryByLabelText("Sticky Objekt-Vergleichsleiste")).not.toBeInTheDocument();
    });
});
