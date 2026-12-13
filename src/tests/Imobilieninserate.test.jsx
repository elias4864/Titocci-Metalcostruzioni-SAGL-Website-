import React from "react";
import { describe, test, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ImmobilienInseratePage from "../pages/ImobilieninseratePage.jsx";

vi.mock("sql.js", () => ({ default: vi.fn() }));
vi.mock("sql.js/dist/sql-wasm.wasm?url", () => ({ default: "mock-sql-wasm.wasm" }));

vi.mock("jspdf", () => ({
    jsPDF: vi.fn().mockImplementation(() => ({
        setFontSize: vi.fn(),
        setTextColor: vi.fn(),
        text: vi.fn(),
        save: vi.fn()
    }))
}));

vi.mock("ics", () => ({
    createEvents: vi.fn((events, cb) =>
        cb(null, "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR")
    )
}));

vi.mock("lucide-react", () => new Proxy({}, {
    get: (_, prop) => (props) => <span data-testid={`icon-${String(prop)}`} {...props} />
}));

vi.mock("../assets/Locarno.jfif", () => ({ default: "locarno.jpg" }));
vi.mock("../assets/Steinhaus.jfif", () => ({ default: "steinhaus.jpg" }));
vi.mock("../assets/Dachterasse.jpg", () => ({ default: "dachterasse.jpg" }));
vi.mock("../assets/Innenhof.jpg", () => ({ default: "innenhof.jpg" }));

vi.mock("../components/KundenObjektVergleich.jsx", () => ({ default: () => <div data-testid="kunden-objekt-vergleich" /> }));
vi.mock("../components/MaklerDashboard.jsx", () => ({ default: () => <div data-testid="makler-dashboard" /> }));
vi.mock("../components/ImmobilienFilterBar.jsx", () => ({ default: () => <div data-testid="immobilien-filter-bar" /> }));
vi.mock("../utils/documentOcr.js", () => ({
    analyzeUploadedDocument: vi.fn().mockResolvedValue({ text: "OCR OK" })
}));

describe("ImmobilienInseratePage", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
        global.fetch = vi.fn().mockRejectedValue(new Error("Offline in unit test"));
    });

    test("rendert initial inserate und fallback-benutzer nach sql.js-init", async () => {
        render(<ImmobilienInseratePage lang="de" />);

        expect(await screen.findByText("Attico con terrazza panoramica")).toBeInTheDocument();

        await waitFor(() => {
            const savedUsers = JSON.parse(
                localStorage.getItem("titocci_mock_users_from_db") || "[]"
            );
            expect(savedUsers).toHaveLength(2);
        });
    });
});