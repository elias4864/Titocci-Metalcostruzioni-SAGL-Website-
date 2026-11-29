
import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import {
    describe,
    test,
    expect,
    vi,
    beforeAll,
    afterEach
} from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import "@testing-library/jest-dom";

import KundenansichtImmobilien from "../pages/Kundenansicht.jsx";

// Kalkulator separat testen
vi.mock("../pages/ImobiliaCalculatori.jsx", () => {
    return function MockCalculator({ lang }) {
        return <div data-testid="calculator">Calculator: {lang}</div>;
    };
});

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

    // 3. Objektkarten
    test("Alle vier Immobilienobjekte werden angezeigt", () => {
        renderComponent();

        expect(
            screen.getByText(/Balkonbrüstungen/)
        ).toBeInTheDocument();

        expect(
            screen.getByText(/Treppen & Handläufe/)
        ).toBeInTheDocument();

        expect(
            screen.getByText(/Einfahrts- & Schiebetore/)
        ).toBeInTheDocument();

        expect(
            screen.getByText(/Einfriedungen & Sichtschutz/)
        ).toBeInTheDocument();
    });

    // 4. Suchfunktion
    test("Objekte können über die Suche gefiltert werden", async () => {
        const user = userEvent.setup();

        renderComponent();

        const search = screen.getByPlaceholderText(
            /Balkon, Treppe, Avegno/
        );

        await user.type(search, "Balkon");

        expect(
            screen.getByText(/Balkonbrüstungen/)
        ).toBeInTheDocument();

        expect(
            screen.queryByText(/Treppen & Handläufe/)
        ).not.toBeInTheDocument();
    });

    // 5. Kategorienfilter
    test("Kategoriefilter zeigt nur passende Objekte", async () => {
        const user = userEvent.setup();

        renderComponent();

        const category = screen.getByLabelText("Bereich");

        await user.selectOptions(category, "Treppen");

        expect(
            screen.getByText(/Treppen & Handläufe/)
        ).toBeInTheDocument();

        expect(
            screen.queryByText(/Balkonbrüstungen/)
        ).not.toBeInTheDocument();
    });

    // 6. Buchungsbutton
    test("Buchungsbutton wählt das Objekt aus und scrollt zum Formular", async () => {
        const user = userEvent.setup();

        renderComponent();

        const card = screen
            .getByText(/Treppen & Handläufe/)
            .closest("article");

        const bookingButton = within(card).getByRole("button", {
            name: /Aufmass \/ Beratung buchen/,
        });

        await user.click(bookingButton);

        expect(
            screen.getByRole("combobox", {
                name: "Gewähltes Objekt / Paket",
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

        const name = screen.getByLabelText(
            "Name / Immobilienverwaltung / Firma"
        );

        const email = screen.getByLabelText(
            "E-Mail-Adresse"
        );

        expect(name).toBeRequired();
        expect(email).toBeRequired();
    });

    // 8. Erfolgreiches Formular
    test("Nach gültiger Eingabe erscheint die Erfolgsmeldung", async () => {
        const user = userEvent.setup();

        renderComponent();

        await user.type(
            screen.getByLabelText(
                "Name / Immobilienverwaltung / Firma"
            ),
            "Max Muster"
        );

        await user.type(
            screen.getByLabelText("E-Mail-Adresse"),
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
            screen.getByLabelText(
                "Name / Immobilienverwaltung / Firma"
            ),
            "Max Muster"
        );

        await user.type(
            screen.getByLabelText("E-Mail-Adresse"),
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
            screen.getByLabelText(
                "Name / Immobilienverwaltung / Firma"
            )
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
