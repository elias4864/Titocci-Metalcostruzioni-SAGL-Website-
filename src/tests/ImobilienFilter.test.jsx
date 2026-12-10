import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ImmobilienFilterBar, {
    ImmobilienListe,
    filterAndSortImmobilien,
    DEFAULT_FILTERS
} from "../components/ImmobilienFilterBar.jsx";
const MOCK_IMMOBILIEN = [
    {
        id: 1,
        titel: "Villa Vista Lago",
        ort: "Locarno TI",
        strasse: "Via Lago 12",
        preis: 1450000,
        zimmer: 5.5,
        flaeche: 210,
        personen: 6,
        transaktion: "kauf",
        metallFeatures: ["balkon", "gelaender"],
        createdAt: "2026-11-10T10:00:00Z"
    },
    {
        id: 2,
        titel: "Moderne Residenza",
        ort: "Ascona TI",
        strasse: "Via Collina 4",
        preis: 790000,
        zimmer: 3.5,
        flaeche: 115,
        personen: 3,
        transaktion: "kauf",
        metallFeatures: ["tor"],
        createdAt: "2026-11-15T10:00:00Z"
    },
    {
        id: 3,
        titel: "Attico con Pergola",
        ort: "Lugano TI",
        strasse: "Via Sole 8",
        preis: 3200,
        zimmer: 4.5,
        flaeche: 140,
        personen: 4,
        transaktion: "miete",
        metallFeatures: ["carport", "gelaender"],
        createdAt: "2026-11-20T10:00:00Z"
    }
];

describe("filterAndSortImmobilien", () => {
    it("filtert nach Ort/Stichwort, Zimmern, Preis, Fläche, Personen, Transaktion und Metallbau-Feature", () => {
        const result = filterAndSortImmobilien(MOCK_IMMOBILIEN, {
            ...DEFAULT_FILTERS,
            ortQuery: "Locarno",
            minZimmer: "4.5",
            minPreis: "1000000",
            maxPreis: "1600000",
            minFlaeche: "180",
            minPersonen: "5",
            transaktion: "kauf",
            metallFeature: "gelaender"
        });

        expect(result).toHaveLength(1);
        expect(result[0].titel).toBe("Villa Vista Lago");
    });

    it("sortiert nach Preis aufsteigend und absteigend sowie Wohnfläche", () => {
        const asc = filterAndSortImmobilien(MOCK_IMMOBILIEN, {
            ...DEFAULT_FILTERS,
            sortierung: "preis_asc"
        });
        expect(asc.map((x) => x.id)).toEqual([3, 2, 1]);

        const desc = filterAndSortImmobilien(MOCK_IMMOBILIEN, {
            ...DEFAULT_FILTERS,
            sortierung: "preis_desc"
        });
        expect(desc.map((x) => x.id)).toEqual([1, 2, 3]);

        const areaDesc = filterAndSortImmobilien(MOCK_IMMOBILIEN, {
            ...DEFAULT_FILTERS,
            sortierung: "flaeche_desc"
        });
        expect(areaDesc.map((x) => x.id)).toEqual([1, 3, 2]);
    });
});

describe("ImmobilienFilterBar & ImmobilienListe", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("rendert alle Objekte initial und filtert per Suche, Zimmer und erweitertem Filter", () => {
        render(<ImmobilienListe immobilien={MOCK_IMMOBILIEN} lang="de" />);

        expect(screen.getByText("3 Objekte gefunden")).toBeInTheDocument();
        expect(screen.getByText("Villa Vista Lago")).toBeInTheDocument();
        expect(screen.getByText("Moderne Residenza")).toBeInTheDocument();
        expect(screen.getByText("Attico con Pergola")).toBeInTheDocument();

        // Nach "Ascona" suchen
        const searchInput = screen.getByPlaceholderText("Nach Ort, Objekt oder Stichwort suchen...");
        fireEvent.change(searchInput, { target: { value: "Ascona" } });

        expect(screen.getByText("1 Objekte gefunden")).toBeInTheDocument();
        expect(screen.getByText("Moderne Residenza")).toBeInTheDocument();
        expect(screen.queryByText("Villa Vista Lago")).not.toBeInTheDocument();

        // Filter zurücksetzen
        const resetButtons = screen.getAllByText("Filter zurücksetzen");
        fireEvent.click(resetButtons[0]);
        expect(screen.getByText("3 Objekte gefunden")).toBeInTheDocument();
    });

    it("öffnet erweiterte Filter, wählt Metallbau-Feature und löst Callbacks aus", () => {
        const onChangeFilters = vi.fn();
        const onReset = vi.fn();
        const setOnlyFavorites = vi.fn();
        const onSimulateIncoming = vi.fn();

        render(
            <ImmobilienFilterBar
                lang="de"
                filters={{ ...DEFAULT_FILTERS, metallFeature: "gelaender" }}
                onChangeFilters={onChangeFilters}
                onReset={onReset}
                totalCount={2}
                onlyFavorites={false}
                setOnlyFavorites={setOnlyFavorites}
                favoritesCount={3}
                onSimulateIncoming={onSimulateIncoming}
                draftCount={1}
            />
        );

        expect(screen.getByText("2 Objekte gefunden")).toBeInTheDocument();
        expect(screen.getByText("Nur Favoriten (3)")).toBeInTheDocument();
        expect(screen.getByText("Demo-Inserat laden")).toBeInTheDocument();
        expect(screen.getByText("1 Entwürfe im Makler-Cockpit")).toBeInTheDocument();

        fireEvent.click(screen.getByText("Erweiterte Filter"));
        const metalSelect = screen.getByDisplayValue("Moderne Geländer (SIA 358)");
        fireEvent.change(metalSelect, { target: { value: "carport" } });

        expect(onChangeFilters).toHaveBeenCalledWith(
            expect.objectContaining({ metallFeature: "carport" })
        );

        fireEvent.click(screen.getByText("Nur Favoriten (3)"));
        expect(setOnlyFavorites).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText("Demo-Inserat laden"));
        expect(onSimulateIncoming).toHaveBeenCalledTimes(1);
    });
});