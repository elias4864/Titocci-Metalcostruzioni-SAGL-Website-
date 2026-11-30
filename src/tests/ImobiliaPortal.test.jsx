import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ImmobilienPortal from "../pages/ImobiliaPortale.jsx";

describe("ImmobilienPortal", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it("berechnet Richtpreis, Eigenmittel, Fremdkapital und Jahreszins korrekt", () => {
        render(<ImmobilienPortal />);

        // Standardwerte: 45 lfm * 320 * 1.15 * 1 = 16560
        // Eigenmittel: 20% = 3312 | Fremdkapital = 13248 | Zins 1.75% = 231.84
        expect(screen.getByText(/CHF\s*16[’']560\.00/)).toBeInTheDocument();
        expect(screen.getByText(/CHF\s*3[’']312\.00/)).toBeInTheDocument();
        expect(screen.getByText(/CHF\s*13[’']248\.00/)).toBeInTheDocument();
        expect(screen.getByText(/CHF\s*231\.84/)).toBeInTheDocument();

        // Laufmeter-Input hat den Standardwert 45
        const lfmInput = screen.getByDisplayValue("45");
        fireEvent.change(lfmInput, { target: { value: "10" } });

        // 10 * 320 * 1.15 * 1 = 3680
        expect(screen.getByText(/CHF\s*3[’']680\.00/)).toBeInTheDocument();
    });

    it("öffnet den Login-Dialog und loggt ein Demo-Konto ein", () => {
        render(<ImmobilienPortal />);

        fireEvent.click(screen.getByRole("button", { name: /Login \/ Konto/i }));
        expect(screen.getByRole("heading", { name: /^Login$/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Verwaltung Vallemaggia SA/i }));

        expect(screen.getByRole("heading", { name: /Kundenprofil/i })).toBeInTheDocument();
        expect(screen.getAllByText(/Verwaltung Vallemaggia SA/i).length).toBeGreaterThan(0);
        expect(screen.getByText(/verwaltung@mock\.ch/i)).toBeInTheDocument();
    });
    it("validiert bei der Registrierung zu kurzen Namen, ungültige E-Mail und kurzes Passwort", () => {
        const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
        render(<ImmobilienPortal />);

        fireEvent.click(screen.getByRole("button", { name: /Login \/ Konto/i }));
        fireEvent.click(screen.getByRole("button", { name: /^Registrieren$/i }));

        const submitBtn = screen.getByRole("button", { name: /Konto erstellen/i });
        const form = submitBtn.closest("form");
        const inputs = form.querySelectorAll("input");
        const nameInput = inputs[0];
        const objectInput = inputs[1];
        const emailInput = inputs[2];
        const passwordInput = inputs[3];

        // 1. Zu kurzes Passwort (< 8)
        fireEvent.change(emailInput, { target: { value: "test@example.ch" } });
        fireEvent.change(passwordInput, { target: { value: "1234567" } });
        fireEvent.submit(form);
        expect(screen.getByText(/Das Passwort muss mindestens 8 Zeichen haben\./i)).toBeInTheDocument();

        // 2. Zu kurzer Name (< 7) -> triggert alert und Fehlermeldung
        fireEvent.change(passwordInput, { target: { value: "Password123" } });
        fireEvent.change(nameInput, { target: { value: "Max" } });
        fireEvent.submit(form);
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Der Username ist zu kurz!/i)).toBeInTheDocument();

        // 3. Ungültige E-Mail (per fireEvent.submit(form), damit type="email" das Submit nicht abfängt)
        fireEvent.change(nameInput, { target: { value: "Max Mustermann" } });
        fireEvent.change(emailInput, { target: { value: "ungueltige-mail" } });
        fireEvent.submit(form);
        expect(screen.getByText(/Bitte gib eine gültige E-Mail-Adresse ein!/i)).toBeInTheDocument();

        // 4. Gültige Registrierung
        fireEvent.change(emailInput, { target: { value: "max@mustermann.ch" } });
        fireEvent.change(objectInput, { target: { value: "Casa Zürich" } });
        fireEvent.submit(form);

        expect(screen.getByRole("heading", { name: /Kundenprofil/i })).toBeInTheDocument();
        expect(screen.getByText(/max@mustermann\.ch/i)).toBeInTheDocument();
        expect(screen.getByText(/Casa Zürich/i)).toBeInTheDocument();
    });

    it("ermöglicht das Merken und Entfernen von Favoriten sowie das Bearbeiten des Objekts", () => {
        render(<ImmobilienPortal />);

        fireEvent.click(screen.getByRole("button", { name: /Login \/ Konto/i }));
        fireEvent.click(screen.getByRole("button", { name: /Luca Bernasconi/i }));

        const merktButtons = screen.getAllByRole("button", { name: /^Merken$/i });
        fireEvent.click(merktButtons[0]);
        expect(screen.getByRole("button", { name: /^Gemerkt$/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /^Gemerkt$/i }));
        expect(screen.queryByRole("button", { name: /^Gemerkt$/i })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Objekt bearbeiten/i }));
        const editInput = screen.getByPlaceholderText(/Immobilienobjekt/i);
        fireEvent.change(editInput, { target: { value: "Residenza Ascona" } });
        fireEvent.click(screen.getByRole("button", { name: /^Speichern$/i }));

        expect(screen.getByText(/Residenza Ascona/i)).toBeInTheDocument();
    });

    it("speichert eine Buchungsanfrage und zeigt sie für den eingeloggten Nutzer an", () => {
        render(<ImmobilienPortal />);

        fireEvent.click(screen.getByRole("button", { name: /Login \/ Konto/i }));
        fireEvent.click(screen.getByRole("button", { name: /Luca Bernasconi/i }));

        const bookingHeading = screen.getByRole("heading", { name: /Direkt-Buchung: Aufmass & Beratung/i });
        const bookingSection = bookingHeading.closest("section");
        const textboxes = within(bookingSection).getAllByRole("textbox");

        // textboxes im Buchungsformular: [0] Firma / Name, [1] E-Mail, [2] Telefon, [3] Objekt / Standort, [4] Projektbeschreibung
        fireEvent.change(textboxes[2], { target: { value: "+41 91 000 00 00" } });

        const dateInput = bookingSection.querySelector('input[type="date"]');
        const timeInput = bookingSection.querySelector('input[type="time"]');

        fireEvent.change(dateInput, { target: { value: "2026-12-15" } });
        fireEvent.change(timeInput, { target: { value: "09:30" } });
        fireEvent.change(textboxes[4], { target: { value: "Geländer für Balkon im 2. OG" } });

        fireEvent.click(screen.getByRole("button", { name: /Anfrage speichern/i }));

        expect(screen.getByText(/Deine Anfrage wurde gespeichert!/i)).toBeInTheDocument();

        const requestsSection = screen
            .getByRole("heading", { name: /Meine Buchungsanfragen \(1\)/i })
            .closest("section");

        expect(within(requestsSection).getByText(/Parapetti & Balkongeländer/i)).toBeInTheDocument();
        expect(within(requestsSection).getByText(/2026-12-15/i)).toBeInTheDocument();
    });

    it("führt Logout sauber durch und blendet geschützte Bereiche aus", () => {
        render(<ImmobilienPortal />);

        fireEvent.click(screen.getByRole("button", { name: /Login \/ Konto/i }));
        fireEvent.click(screen.getByRole("button", { name: /Luca Bernasconi/i }));
        expect(screen.getByRole("heading", { name: /Kundenprofil/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Logout/i }));
        expect(screen.queryByRole("heading", { name: /Kundenprofil/i })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Login \/ Konto/i })).toBeInTheDocument();
    });
});