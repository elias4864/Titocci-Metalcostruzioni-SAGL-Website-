import React from "react";
import { render, screen, within } from "@testing-library/react";
import {
    describe,
    test,
    expect,
    vi,
    beforeAll,
} from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import "@testing-library/jest-dom";

import KundenansichtImmobilien from "../pages/Kundenansicht.jsx";

// Kalkulator separat testen (Test-ID und Sprache an Test 10 angepasst)
vi.mock("../pages/ImobiliaCalculatori.jsx", () => ({
    default: ({ lang }) => (
        <div data-testid="calculator">Calculator: {lang}</div>
    ),
}));

// Scroll-Funktion für JSDOM simulieren
beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

const renderComponent = (lang = "de") => {
    return render(
        <MemoryRouter>
            <KundenansichtImmobilien lang={lang} />
        </MemoryRouter>
    );
};

// Hilfsfunktion: findet Label auch bei nachfolgendem '*' oder ':'
const getLabelField = (pattern) =>
    screen.getByLabelText(new RegExp(pattern, "i"));

describe("KundenansichtImmobilien", () => {

    // 1. Grundfunktion
    test("Komponente wird korrekt angezeigt", () => {
        renderComponent();

        expect(
            screen.getByText("Ihre Immobilie im Fokus")
        ).toBeInTheDocument();

        expect(
            screen.getByText("KUNDENANSICHT • IMMOBILIEN & VERWALTUNGEN")
        ).toBeInTheDocument();
    });

    // 2. Vier Sprachen
    test.each([
        ["de", "Ihre Immobilie im Fokus"],
        ["it", "Il vostro immobile al centro"],
        ["en", "Your Property in Focus"],
        ["fr", "Votre bien immobilier au centre"],
    ])("Sprache %s wird korrekt angezeigt", (lang, expectedTitle) => {
        renderComponent(lang);

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: expectedTitle,
            })
        ).toBeInTheDocument();
    });

    // 3. Objektkarten (treffen sowohl <h2> als auch <option>)
    test("Alle vier Immobilienobjekte werden angezeigt", () => {
        renderComponent();

        expect(screen.getAllByText(/Balkonbrüstungen/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Treppen & Handläufe/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Einfahrts- & Schiebetore/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Einfriedungen & Sichtschutz/).length).toBeGreaterThan(0);
    });

    // 4. Suchfunktion
    test("Objekte können über die Suche gefiltert werden", async () => {
        const user = userEvent.setup();

        renderComponent();

        const search = screen.getByPlaceholderText(
            /Balkon, Treppe, Avegno/
        );

        await user.type(search, "Balkon");

        expect(screen.getAllByText(/Balkonbrüstungen/).length).toBeGreaterThan(0);
        expect(screen.queryByText(/Treppen & Handläufe/)).not.toBeInTheDocument();
    });

    // 5. Kategorienfilter
    test("Kategoriefilter zeigt nur passende Objekte", async () => {
        const user = userEvent.setup();

        renderComponent();

        const category = getLabelField("Bereich");

        await user.selectOptions(category, "Treppen");

        expect(screen.getAllByText(/Treppen & Handläufe/).length).toBeGreaterThan(0);
        expect(screen.queryByText(/Balkonbrüstungen/)).not.toBeInTheDocument();
    });

    // 6. Buchungsbutton
    test("Buchungsbutton wählt das Objekt aus und scrollt zum Formular", async () => {
        const user = userEvent.setup();

        renderComponent();

        const heading = screen.getByRole("heading", {
            name: /Treppen & Handläufe/,
        });
        const card = heading.closest("article") ?? heading.parentElement;

        const bookingButton = within(card).getByRole("button", {
            name: /Aufmass \/ Beratung buchen/,
        });

        await user.click(bookingButton);

        expect(
            screen.getByRole("combobox", {
                name: /Gewähltes Objekt \/ Paket/i,
            })
        ).toHaveValue(
            "Wohn- & Geschäftshaus – Treppen & Handläufe"
        );

        expect(
            window.HTMLElement.prototype.scrollIntoView
        ).toHaveBeenCalled();
    });

    // 7. Formularvalidierung
    test("Pflichtfelder Name und E-Mail sind erforderlich", () => {
        renderComponent();

        const name = getLabelField("Name / Immobilienverwaltung / Firma");
        const email = getLabelField("E-Mail-Adresse");

        expect(name).toBeRequired();
        expect(email).toBeRequired();
    });

    // 8. Erfolgreiches Formular
    test("Nach gültiger Eingabe erscheint die Erfolgsmeldung", async () => {
        const user = userEvent.setup();

        renderComponent();

        await user.type(
            getLabelField("Name / Immobilienverwaltung / Firma"),
            "Max Muster"
        );

        await user.type(
            getLabelField("E-Mail-Adresse"),
            "max@example.com"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Buchungsanfrage senden",
            })
        );

        expect(
            screen.getByText(
                "Vielen Dank! Ihre Terminanfrage für die Kundenberatung wurde erfasst."
            )
        ).toBeInTheDocument();
    });

    // 9. Neue Anfrage
    test("Neue Anfrage öffnet das Buchungsformular erneut", async () => {
        const user = userEvent.setup();

        renderComponent();

        await user.type(
            getLabelField("Name / Immobilienverwaltung / Firma"),
            "Max Muster"
        );

        await user.type(
            getLabelField("E-Mail-Adresse"),
            "max@example.com"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Buchungsanfrage senden",
            })
        );

        await user.click(
            screen.getByRole("button", {
                name: "Weitere Anfrage erfassen",
            })
        );

        expect(
            getLabelField("Name / Immobilienverwaltung / Firma")
        ).toBeInTheDocument();
    });

    // 10. Kalkulator
    test("Kalkulator wird mit der richtigen Sprache eingebunden", () => {
        renderComponent("it");

        expect(
            screen.getByTestId("calculator")
        ).toHaveTextContent("Calculator: it");
    });

});