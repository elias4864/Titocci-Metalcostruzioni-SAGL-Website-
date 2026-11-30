PRAGMA foreign_keys = ON;

-- 1. Benutzerkonten (Mock Users)
CREATE TABLE IF NOT EXISTS users (
                                     id INTEGER PRIMARY KEY AUTOINCREMENT,
                                     kunden_typ TEXT NOT NULL CHECK (kunden_typ IN ('Privatkunde', 'Immobilienverwaltung')),
    firma_oder_name TEXT NOT NULL,
    immobilien_objekt TEXT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

-- 2. Gemerkte Objekte (Favoriten pro Benutzer)
CREATE TABLE IF NOT EXISTS user_favorites (
                                              id INTEGER PRIMARY KEY AUTOINCREMENT,
                                              user_id INTEGER NOT NULL,
                                              property_name TEXT NOT NULL,
                                              created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, property_name),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

-- 3. Buchungsanfragen (Aufmass & Beratung)
CREATE TABLE IF NOT EXISTS booking_requests (
                                                id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                user_id INTEGER,
                                                customer TEXT NOT NULL,
                                                email TEXT NOT NULL,
                                                phone TEXT,
                                                location TEXT,
                                                preferred_date TEXT,
                                                preferred_time TEXT,
                                                notes TEXT,
                                                service TEXT NOT NULL,
                                                material TEXT NOT NULL,
                                                montage TEXT NOT NULL,
                                                lfm REAL NOT NULL DEFAULT 0,
                                                price_chf REAL NOT NULL DEFAULT 0,
                                                created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

-- Beispiel-Mock-Users einfügen
-- Hinweis: Für Produktivsysteme Passwörter immer mit BCrypt/Argon2 hashen.
INSERT OR IGNORE INTO users (
    id, kunden_typ, firma_oder_name, immobilien_objekt, email, password_hash
) VALUES
(
    101,
    'Immobilienverwaltung',
    'Verwaltung Vallemaggia SA',
    'Residenza Avegno',
    'verwaltung@mock.ch',
    'Password123'
),
(
    102,
    'Privatkunde',
    'Luca Bernasconi',
    'Casa Locarno',
    'luca@mock.ch',
    'Password123'
);

-- Beispiel-Favoriten für die Mock-Users
INSERT OR IGNORE INTO user_favorites (user_id, property_name) VALUES
(101, 'Residenza Avegno'),
(101, 'Villa Lugano'),
(102, 'Casa Locarno');

-- Beispiel-Buchungsanfragen
INSERT OR IGNORE INTO booking_requests (
    id, user_id, customer, email, phone, location,
    preferred_date, preferred_time, notes,
    service, material, montage, lfm, price_chf
) VALUES
(
    1,
    101,
    'Verwaltung Vallemaggia SA',
    'verwaltung@mock.ch',
    '+41 91 000 11 22',
    'Residenza Avegno',
    '2026-12-10',
    '09:00',
    'Balkongeländer Sanierung Nordseite',
    'Parapetti & Balkongeländer',
    'Edelstahl V2A / V4A',
    'Sanierung + Demontage',
    32.0,
    16908.80
),
(
    2,
    102,
    'Luca Bernasconi',
    'luca@mock.ch',
    '+41 91 000 33 44',
    'Casa Locarno',
    '2026-12-15',
    '14:00',
    'Einfahrtstor und Zufahrt prüfen',
    'Einfahrtstore & Sicherheitsgitter',
    'Stahl verzinkt + Pulver',
    'Standard-Montage',
    12.5,
    5893.75
);