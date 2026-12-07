import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ImmobilienInseratePage from "../pages/ImobilieninseratePage.jsx";

// Mocks für statische Assets und Unterkomponenten
vi.mock("../assets/Locarno.jfif", () => ({ default: "locarno.jpg" }));
vi.mock("../assets/Steinhaus.jfif", () => ({ default: "steinhaus.jpg" }));
vi.mock("../assets/Dachterasse.jpg", () => ({ default: "dachterasse.jpg" }));
vi.mock("../assets/Innenhof.jpg", () => ({ default: "innenhof.jpg" }));

vi.mock("../components/KundenObjektVergleich.jsx", () => ({
    default: ({ items = [], onRemove }) => (
        <div data-testid="kunden-vergleich">
            <span>Verglichene Objekte: {items.length}</span>
            {items.map((item) => (
                <button key={item.id} type="button" onClick={() => onRemove?.(item.id)}>
                    Entfernen {item.title}
                </button>
            ))}
        </div>
    )
}));

vi.mock("../components/MaklerDashboard.jsx", () => ({
    default: ({ inserate = [], leads = [], onCreateInserat }) => (
        <div data-testid="makler-dashboard">
            <span>Inserate im Dashboard: {inserate.length}</span>
            <span>Leads im Dashboard: {leads.length}</span>
            {inserate.map((item) => (
                <span key={item.id}>{item.title}</span>
            ))}
            <button
                type="button"
                onClick={() =>
                    onCreateInserat?.({
                        title: "Test Villa Minusio",
                        ort: "Minusio TI",
                        preis: "1'250'000 CHF",
                        zimmer: "5.5 Zimmer",
                        flaeche: "180 m²",
                        personen: "5 Personen"
                    })
                }
            >
                Neues Inserat anlegen
            </button>
        </div>
    )
}));

// Mock für sql.js
vi.mock("sql.js", () => {
    class MockDatabase {
        constructor() {
            this.users = [
                [101, "Immobilienverwaltung", "Verwaltung Vallemaggia SA", "Residenza Avegno", "verwaltung@mock.ch", "Password123"],
                [102, "Privatkunde", "Luca Bernasconi", "Casa Locarno", "luca@mock.ch", "Password123"]
            ];
            this.favorites = [
                [101, "Residenza Avegno"],
                [101, "Villa Lugano"],
                [102, "Casa Locarno"]
            ];
        }
        run() {}
        exec(sql) {
            if (sql.includes("FROM users")) {
                return [{
                    columns: ["id", "kunden_typ", "firma_oder_name", "immobilien_objekt", "email", "password_hash"],
                    values: this.users
                }];
            }
            if (sql.includes("FROM user_favorites")) {
                return [{
                    columns: ["id", "user_id", "property_name"],
                    values: this.favorites.map(([userId, prop], idx) => [idx + 1, userId, prop])
                }];
            }
            return [];
        }
    }

    return {
        default: vi.fn().mockResolvedValue({
            Database: MockDatabase
        })
    };
});

function renderPage(initialEntry = "/immobilieninserate") {
    return render(
        <MemoryRouter
            initialEntries={[initialEntry]}
            future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
            }}
        >
            <ImmobilienInseratePage lang="de" />
        </MemoryRouter>
    );
}

// Hilfsfunktion: Favoriten-Button einer Inserat-Karte über den "Vergleichen"-Button finden
function getFavoriteButtonForCard(cardTitle) {
    const heading = screen.getByRole("heading", { name: cardTitle });
    const card = heading.closest("div[style]")?.parentElement ?? document.body;
    const compareBtn = within(card).getByRole("button", { name: /vergleichen/i });
    const buttons = within(card).getAllByRole("button");
    const compareIdx = buttons.indexOf(compareBtn);
    return buttons[compareIdx - 1];
}
describe("ImmobilienInseratePage", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();

        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: true,
                arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8))
            })
        );

        Object.defineProperty(navigator, "clipboard", {
            value: {
                writeText: vi.fn().mockResolvedValue(undefined)
            },
            configurable: true,
            writable: true
        });

        vi.spyOn(window, "open").mockImplementation(() => ({
            document: {
                write: vi.fn(),
                close: vi.fn()
            }
        }));
    });

    afterEach(() => {
        window.history.pushState({}, "", "/");
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });



    it("rendert die aktiven initialen Inserate, lädt Mock-User und zeigt Entwürfe im Makler-Cockpit", async () => {
        renderPage();

        // In der Kundenansicht werden nur aktive Inserate angezeigt
        expect(screen.getByText("Attico con terrazza panoramica")).toBeInTheDocument();
        expect(screen.getByText("Rustico ristrutturato con giardino")).toBeInTheDocument();
        expect(screen.queryByText("Appartamento moderno con corte interna")).not.toBeInTheDocument();

        // Asynchrones Laden aus init.db abwarten (verhindert act-Warnung)
        await waitFor(() => {
            expect(localStorage.getItem("titocci_mock_users_from_db")).toContain("Verwaltung Vallemaggia SA");
            expect(screen.getByText(/DB-Quelle:.*init\.db \(public\/init\.db\)/i)).toBeInTheDocument();
        });

        // Im Makler-Cockpit ist auch der Entwurf enthalten
        fireEvent.click(screen.getByRole("button", { name: /zum makler-cockpit/i }));
        expect(screen.getByTestId("makler-dashboard")).toBeInTheDocument();
        expect(screen.getByText("Appartamento moderno con corte interna")).toBeInTheDocument();
    });

    it("speichert Favoriten in localStorage und zeigt Benachrichtigungen an", async () => {
        renderPage();

        await waitFor(() => {
            expect(localStorage.getItem("titocci_mock_users_from_db")).toBeTruthy();
        });

        const favBtn = getFavoriteButtonForCard("Attico con terrazza panoramica");
        fireEvent.click(favBtn);

        expect(screen.getByText(/Zu Favoriten hinzugefügt/i)).toBeInTheDocument();
        const savedFavs = JSON.parse(localStorage.getItem("titocci_immobilien_favoriten") || "[]");
        expect(savedFavs).toContain(1);
    });

    it("fügt eine neue Bewertung hinzu und speichert sie", async () => {
        renderPage();

        await waitFor(() => {
            expect(localStorage.getItem("titocci_mock_users_from_db")).toBeTruthy();
        });

        const reviewButtons = screen.getAllByRole("button", { name: /bewerten/i });
        fireEvent.click(reviewButtons[0]);

        const authorInput = screen.getByPlaceholderText(/name/i);
        const commentInput = screen.getByPlaceholderText(/kommentar|bewertung/i);
        const submitBtn = screen.getByRole("button", { name: /speichern|absenden|bewertung/i });

        fireEvent.change(authorInput, { target: { value: "Anna Rossi" } });
        fireEvent.change(commentInput, { target: { value: "Sehr hell und ruhig gelegen." } });
        fireEvent.click(submitBtn);

        expect(screen.getByText("Sehr hell und ruhig gelegen.")).toBeInTheDocument();
        expect(screen.getByText("Anna Rossi")).toBeInTheDocument();
    });

    it("lädt Vergleichs-IDs aus dem Query-Parameter ?compare=", async () => {
        window.history.pushState({}, "", "/immobilieninserate?compare=1,2");
        renderPage("/immobilieninserate?compare=1,2");

        await waitFor(() => {
            expect(screen.getByTestId("kunden-vergleich")).toBeInTheDocument();
            expect(screen.getByText("Verglichene Objekte: 2")).toBeInTheDocument();
        });
    });

    it("kopiert den Vergleichslink in die Zwischenablage2", async () => {
        window.history.pushState({}, "", "/immobilieninserate?compare=1");
        renderPage("/immobilieninserate?compare=1");

        await waitFor(() => {
            expect(screen.getByTestId("kunden-vergleich")).toBeInTheDocument();
        });

        const copyBtn = screen.getByRole("button", { name: /vergleichslink/i });
        fireEvent.click(copyBtn);

        await waitFor(() => {
            expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
            expect(screen.getByText(/Vergleichslink kopiert!/i)).toBeInTheDocument();
        });
    });

    it("nutzt Fallback-Daten, wenn /init.db nicht erreichbar ist", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: false
            })
        );

        renderPage();

        await waitFor(() => {
            expect(screen.getByText(/init\.db Fallback-Schema/i)).toBeInTheDocument();
            expect(screen.getByText("Verwaltung Vallemaggia SA")).toBeInTheDocument();
        });
    });


});