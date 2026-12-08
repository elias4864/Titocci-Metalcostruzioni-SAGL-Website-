import React, { createContext, useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import emailjs from "@emailjs/browser";

import { useAuth, ProtectedRoute } from "./context/AuthContext.jsx";

import Home from "./pages/Home.jsx";
import Navbar from "./pages/Navbar.jsx";
import Dropdown from "./assets/Dropdown.png";
import ChisiamoPage from "./pages/Chi Siamo.jsx";
import Galeria from "./pages/Galeria.jsx";
import Servizi from "./pages/Servici.jsx";
import AboutUs from "./pages/AboutUs.jsx";
import Kontakte from "./pages/Kontakt.jsx";
import Sitemap from "./pages/Sitemap.jsx";
import Chatbot from "./pages/Chatbot.jsx";
import Calculator from "./pages/Calculator.jsx";
import LanguageSwitcher from "./pages/LanguageDropwdon.jsx";
import Imobiliacalculatori from "./pages/ImobiliaCalculatori.jsx";
import Privacy from "./pages/Privacy.jsx";
import Impressumpage from "./pages/Impressum.jsx";
import Imobilieninserate from "./pages/ImobilieninseratePage.jsx";
import Avegno from "./pages/Avegno.jsx";

import Locarno from "./pages/Locarno.jsx";
import SEO from './pages/SEO.jsx';
import Customers from './pages/Kundenansicht.jsx';
import ImobilienfilterBar from './components/ImmobilienFilterBar.jsx';
import KundenVergleich from './components/KundenObjektVergleich.jsx';
import MaklerDashboard from './components/MaklerDashboard.jsx';
import ImobiliaPortale from "./pages/ImobiliaPortale.jsx";

import Facebook from "./assets/Facebook.png";
import validator from "validator";

import Instagram from "./assets/Insagram.jfif";
import Google from "./assets/Google.png";
import Verifizierungbild from "./assets/Verifizierung.gif";

import './Styles/App.css';
import ChatInput from "./pages/ChatInput.jsx";
import ChatMessages from "./pages/ChatMessages.jsx";
import PasswordChecklist from "react-password-checklist";

export const ThemeContext = createContext();

const footerTranslations = {
    it: {
        aboutTitle: 'CHI SIAMO',
        aboutText: 'Dal 1973 creiamo cancelli per giardino, cancellate in ferro, parapetti, ringhiere, e tutti i servizi di fabbro per i nostri clienti ad Avegno e zone limitrofe.',
        servicesTitle: 'SERVIZI',
        planning: 'Progettazione',
        construction: 'Costruzione',
        assembly: 'Montaggio',
        support: 'Assistenza',
        areasTitle: 'Aree',
        contactsTitle: 'CONTATTI',
        phonePrefix: 'Tel.',
        badgeAlt: 'Azienda Formatrice',
        newsletterTitle: 'Iscriviti ora alla nostra newsletter',
        nameLabel: 'Nome:*',
        namePlaceholder: 'Elias',
        emailLabel: 'Indirizzo e-mail*',
        messageLabel: 'Messaggio*',
        messagePlaceholder: 'Il tuo messaggio...',
        submitBtn: 'Invia',
        validEmail: 'Indirizzo e-mail valido',
        invalidEmail: 'Inserisci un indirizzo e-mail valido!',
    },
    de: {
        aboutTitle: 'ÜBER UNS',
        aboutText: 'Seit 1973 fertigen wir Gartentore, Eisenzäune, Geländer, Handläufe und sämtliche Metallbau- und Schlosserarbeiten für unsere Kunden in Avegno und Umgebung.',
        servicesTitle: 'LEISTUNGEN',
        planning: 'Planung',
        construction: 'Fertigung',
        assembly: 'Montage',
        support: 'Service',
        areasTitle: 'Regionen',
        contactsTitle: 'KONTAKT',
        phonePrefix: 'Tel.',
        badgeAlt: 'Lehrbetrieb',
        newsletterTitle: 'Abonniere jetzt unseren Newsletter',
        nameLabel: 'Name:*',
        namePlaceholder: 'Elias',
        emailLabel: 'E-Mail-Adresse*',
        messageLabel: 'Nachricht*',
        messagePlaceholder: 'Deine Nachricht...',
        submitBtn: 'Absenden',
        validEmail: 'Gültige E-Mail-Adresse',
        invalidEmail: 'Bitte eine gültige E-Mail-Adresse eingeben!',
    },
    en: {
        aboutTitle: 'ABOUT US',
        aboutText: 'Since 1973 we have crafted garden gates, iron fencing, railings, handrails, and all metalwork services for our clients in Avegno and surrounding areas.',
        servicesTitle: 'SERVICES',
        planning: 'Design',
        construction: 'Fabrication',
        assembly: 'Installation',
        support: 'Support',
        areasTitle: 'Areas',
        contactsTitle: 'CONTACT',
        phonePrefix: 'Tel.',
        badgeAlt: 'Training Company',
        newsletterTitle: 'Subscribe to our newsletter now',
        nameLabel: 'Name:*',
        namePlaceholder: 'Elias',
        emailLabel: 'Email Address*',
        messageLabel: 'Message*',
        messagePlaceholder: 'Your message...',
        submitBtn: 'Send',
        validEmail: 'Valid email address',
        invalidEmail: 'Please enter a valid email address!',
    },
    fr: {
        aboutTitle: 'À PROPOS',
        aboutText: 'Depuis 1973, nous réalisons des portails de jardin, clôtures en fer, garde-corps, rampes et tous travaux de métallerie pour nos clients à Avegno et ses environs.',
        servicesTitle: 'SERVICES',
        planning: 'Conception',
        construction: 'Fabrication',
        assembly: 'Pose',
        support: 'Assistance',
        areasTitle: 'Secteurs',
        contactsTitle: 'CONTACT',
        phonePrefix: 'Tél.',
        badgeAlt: 'Entreprise formatrice',
        newsletterTitle: 'Abonnez-vous dès maintenant à notre newsletter',
        nameLabel: 'Nom :*',
        namePlaceholder: 'Elias',
        emailLabel: 'Adresse e-mail*',
        messageLabel: 'Message*',
        messagePlaceholder: 'Votre message...',
        submitBtn: 'Envoyer',
        validEmail: 'Adresse e-mail valide',
        invalidEmail: 'Veuillez saisir une adresse e-mail valide !',
    },
};

function MainContent() {
    const { currentUser, isAuthenticated, login, register, logout } = useAuth();

    const [showBanner, setShowBanner] = useState(false);
    const [showPreferencesModal, setShowPreferencesModal] = useState(false);
    const [cookiePrefs, setCookiePrefs] = useState({
        necessary: true,
        analytics: false,
        marketing: false
    });

    const [language, setLanguage] = useState(() => {
        const saved = localStorage.getItem('app_language');
        return saved && footerTranslations[saved] ? saved : 'it';
    });

    useEffect(() => {
        localStorage.setItem('app_language', language);
        document.documentElement.lang = language;
    }, [language]);

    const ft = footerTranslations[language] || footerTranslations.it;
    const navigate = useNavigate();

    // Auth-Modal State für geschützte Admin-Routen
    const [authModalMode, setAuthModalMode] = useState(null);
    const [authEmail, setAuthEmail] = useState("");
    const [authPassword, setAuthPassword] = useState("");
    const [authName, setAuthName] = useState("");
    const [authError, setAuthError] = useState("");
    const [isPasswordValid, setIsPasswordValid] = useState(false);
    const [emailError, setEmailError] = useState("");

    const openAuthModal = (mode = 'login') => {
        setAuthError("");
        setAuthModalMode(mode);
    };

    const validateAuthEmailValue = (rawEmail) => {
        const trimmed = String(rawEmail || "").trim();
        if (!trimmed) {
            setEmailError("");
            return false;
        }
        if (validator.isEmail(trimmed)) {
            setEmailError(ft.validEmail);
            return true;
        }
        setEmailError(ft.invalidEmail);
        return false;
    };

    const handleAuthSubmit = (e) => {
        e.preventDefault();
        setAuthError("");

        const trimmedAuthEmail = authEmail.trim();
        if (!validateAuthEmailValue(trimmedAuthEmail)) {
            setAuthError(ft.invalidEmail);
            return;
        }

        if (authModalMode === 'login') {
            const res = login(trimmedAuthEmail, authPassword);
            if (!res.ok) {
                setAuthError(res.error);
                return;
            }
            setAuthModalMode(null);
            setAuthEmail("");
            setAuthPassword("");
            setEmailError("");
        } else if (authModalMode === 'register') {
            const res = register({
                kundenTyp: 'Administrator',
                firmaOderName: authName || 'Admin',
                immobilienObjekt: '',
                email: trimmedAuthEmail,
                password: authPassword
            });
            if (!res.ok) {
                setAuthError(res.error);
                return;
            }
            setAuthModalMode(null);
            setAuthEmail("");
            setAuthPassword("");
            setAuthName("");
            setEmailError("");
        }
    };

    const nameInputRef = useRef(null);
    const emailInputRef = useRef(null);
    const messageInputRef = useRef(null);

    const scrollToTop = () => {
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const scrollToInput = (inputRef) => {
        if (inputRef.current) {
            inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const [focusedField, setFocusedField] = useState("");
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        message: ''
    });

    const getInputStyle = (fieldName) => ({
        width: '100%',
        padding: '12px 16px',
        fontSize: '15px',
        borderRadius: '6px',
        border: focusedField === fieldName ? '2px solid #e62b2b' : '1px solid #ccc',
        outline: 'none',
        boxShadow: focusedField === fieldName ? '0 0 8px rgba(230, 43, 43, 0.4)' : 'none',
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
        boxSizing: 'border-box'
    });

    useEffect(() => {
        const cookieChoice = localStorage.getItem('cookieConsent');
        const savedPrefs = localStorage.getItem('cookiePreferences');
        if (savedPrefs) {
            try {
                const parsed = JSON.parse(savedPrefs);
                setCookiePrefs({
                    necessary: true,
                    analytics: Boolean(parsed.analytics),
                    marketing: Boolean(parsed.marketing)
                });
            } catch {
                // ignore malformed stored prefs
            }
        }
        if (!cookieChoice) {
            setShowBanner(true);
        }
    }, []);

    const saveCookieSettings = (choiceLabel, prefs) => {
        localStorage.setItem('cookieConsent', choiceLabel);
        localStorage.setItem('cookiePreferences', JSON.stringify(prefs));
        setCookiePrefs(prefs);
        setShowPreferencesModal(false);
        setShowBanner(false);
    };

    const handleAcceptCookies = () => {
        const allAccepted = { necessary: true, analytics: true, marketing: true };
        saveCookieSettings('accepted', allAccepted);
        alert("Die Cookies wurden erfolgreich akzeptiert");
    };

    const handleDeclineCookies = () => {
        const onlyNecessary = { necessary: true, analytics: false, marketing: false };
        saveCookieSettings('declined', onlyNecessary);
        alert("Die Cookies wurden abgelehnt!");
    };

    const handlePreferredCookies = () => {
        setShowPreferencesModal(true);
    };

    const handleSavePreferences = (e) => {
        e.preventDefault();
        saveCookieSettings('preferred', { ...cookiePrefs, necessary: true });
        alert("Le preferenze dei cookie sono state salvate.");
    };

    const sendEmail = async (e) => {
        e.preventDefault();

        if (!formData.email.trim() || !validator.isEmail(formData.email.trim())) {
            alert(ft.invalidEmail);
            return;
        }

        if (formData.name.trim().length < 2) {
            alert("Bitte einen gültigen Namen eingeben");
            return;
        }

        if (formData.message.trim().length < 3) {
            alert("Bitte eine gültige Nachricht eingeben");
            return;
        }

        try {
            const EmailJS_serviceID = 'service_n9toe59';
            const EmailJS_templateID = 'template_mrshrnl';
            const EmailJS_publicKey = 'dFpVpt98rEIko4TLa';

            const templateParams = {
                subject: "Neue Newsletter-Anmeldung",
                from_name: formData.name || "Newsletter-Abonnent",
                from_email: formData.email,
                message: formData.message || "Interesse an News und Angeboten",
                to_email: "info@titocci.ch",
                signup_date: new Date().toLocaleDateString('de-CH'),
                language: language
            };

            await emailjs.send(
                EmailJS_serviceID,
                EmailJS_templateID,
                templateParams,
                EmailJS_publicKey
            );

            alert('Vielen Dank! Deine Nachricht wurde erfolgreich versendet.');
            setFormData({ name: '', email: '', message: '' });
            navigate('/calculator');
        } catch (error) {
            console.error("Fehler beim Absenden des Formulars:", error.message);
        }
    };

    return (
        <>
            <div className="top-bar">
                <div className="navbar-right">
                    <Navbar language={language} onLanguageChange={setLanguage} />
                </div>
            </div>

            <div style={{ padding: '10px 20px', backgroundColor: '#222', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px', color: 'orange' }}>
                {isAuthenticated && (
                    <span style={{ fontSize: '12px', color: '#ccc' }}>
                        {currentUser?.email} ({currentUser?.kundenTyp})
                    </span>
                )}
                {isAuthenticated ? (
                    <button
                        type="button"
                        onClick={logout}
                        style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: '1px solid #e62b2b',
                            backgroundColor: 'transparent',
                            color: '#ff7b7b',
                            cursor: 'pointer',
                            fontSize: '12px'
                        }}
                    >
                        Logout
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => openAuthModal('login')}
                        style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: '1px solid #555',
                            backgroundColor: '#333',
                            color: '#fff',
                            cursor: 'pointer',
                            fontSize: '12px'
                        }}
                    >
                        Admin Login
                    </button>
                )}
                <LanguageSwitcher lang={language} onLanguageChange={setLanguage} />
            </div>

            <main className="hero-image-wrapper">
                <div className="content">
                    <Routes>
                        <Route path="/" element={<Home lang={language} />} />
                        <Route path="/home" element={<Home lang={language} />} />
                        <Route path="/servizi" element={<Servizi lang={language} />} />
                        <Route path="/chi-siamo" element={<ChisiamoPage lang={language} />} />
                        <Route path="/galeria" element={<Galeria lang={language} />} />
                        <Route path="/aboutus" element={<AboutUs lang={language} />} />
                        <Route path="/sitemap" element={<Sitemap lang={language} />} />
                        <Route path="/kontakte" element={<Kontakte lang={language} />} />
                        <Route path="/impressum" element={<Impressumpage lang={language} />} />
                        <Route path="/privacy" element={<Privacy lang={language} />} />
                        <Route path="/avegno" element={<Avegno lang={language} />} />
                        <Route path="/locarno" element={<Locarno lang={language} />} />
                        <Route path="/chatbot" element={<Chatbot lang={language} />} />
                        <Route path="/calculator" element={<Calculator lang={language} />} />
                        <Route path="/chatinput" element={<ChatInput lang={language} />} />
                        <Route path="/chatmessage" element={<ChatMessages lang={language} />} />

                        <Route
                            path="/seo"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <SEO lang={language} />
                                </ProtectedRoute>
                            }
                        />


                        <Route
                            path="/calculatori"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <Imobiliacalculatori lang={language} />
                                </ProtectedRoute>
                            }
                        />


                        <Route
                            path="/imobilieninserate"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <Imobilieninserate lang={language} />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/imobiliaportale"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <ImobiliaPortale lang={language} />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/customers"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <Customers lang={language} />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/imobilienfilter"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <ImobilienfilterBar lang={language} />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/customerdashboard"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <KundenVergleich lang={language} />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/maklerdashboard"
                            element={
                                <ProtectedRoute adminOnly onRequireAuth={openAuthModal}>
                                    <MaklerDashboard lang={language} />
                                </ProtectedRoute>
                            }
                        />

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </div>
            </main>

            {authModalMode && (
                <div
                    role="dialog"
                    aria-modal="true"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.78)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <form
                        onSubmit={handleAuthSubmit}
                        style={{
                            backgroundColor: '#1b1b1b',
                            color: '#ffffff',
                            border: '1px solid #3a3a3a',
                            borderRadius: '10px',
                            maxWidth: '420px',
                            width: '100%',
                            padding: '24px',
                            display: 'grid',
                            gap: '12px'
                        }}
                    >
                        <h3 style={{ margin: 0 }}>
                            {authModalMode === 'login' ? 'Administrator Login' : 'Admin-Konto registrieren'}
                        </h3>

                        {authError && (
                            <p style={{ margin: 0, color: '#ff6b6b', fontSize: '13px' }}>{authError}</p>
                        )}

                        {authModalMode === 'register' && (
                            <input
                                type="text"
                                placeholder="Name / Firma"
                                value={authName}
                                onChange={(e) => setAuthName(e.target.value)}
                                required
                                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid #444', backgroundColor: '#111', color: '#fff' }}
                            />
                        )}

                        <input
                            type="email"
                            placeholder="E-Mail-Adresse"
                            value={authEmail}
                            onChange={(e) => setAuthEmail(e.target.value)}
                            required
                            style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid #444', backgroundColor: '#111', color: '#fff' }}
                        />

                        <input
                            type="password"
                            placeholder="Passwort"
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            required
                            style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid #444', backgroundColor: '#111', color: '#fff' }}
                        />

                        <PasswordChecklist
                            rules={[
                                "minLength",
                                "specialChar",
                                "number",
                                "capital",
                                "match",
                            ]}
                            minLength={5}
                            value={authPassword}
                            valueAgain={authPassword}
                            onChange={(isValid) => setIsPasswordValid(isValid)}
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                            <button
                                type="button"
                                onClick={() => setAuthModalMode(null)}
                                style={{ padding: '8px 14px', borderRadius: '6px', cursor: 'pointer' }}
                            >
                                Abbrechen
                            </button>
                            <button
                                type="submit"
                                style={{ padding: '8px 14px', borderRadius: '6px', backgroundColor: '#e62b2b', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
                            >
                                {authModalMode === 'login' ? 'Einloggen' : 'Registrieren'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {showBanner && (
                <div className="cookie-banner" id="cookieBanner">
                    <div className="cookie-banner-content">
                        <p>Questo sito utilizza cookie di profilazione, propri o di altri siti. Se procedi nella navigazione acconsenti all'utilizzo dei cookie.</p>
                        <div className="cookie-banner-buttons">
                            <button type="button" onClick={handleAcceptCookies} id="cookieAccept">Accetta</button>
                            <button type="button" onClick={handleDeclineCookies} id="cookieDecline">Nega</button>
                            <button type="button" onClick={handlePreferredCookies} id="cookiePreference">Preferenze</button>
                        </div>
                    </div>
                </div>
            )}

            {showPreferencesModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="cookiePrefsTitle"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <form
                        onSubmit={handleSavePreferences}
                        style={{
                            backgroundColor: '#1b1b1b',
                            color: '#ffffff',
                            border: '1px solid #3a3a3a',
                            borderRadius: '10px',
                            maxWidth: '460px',
                            width: '100%',
                            padding: '24px',
                            display: 'grid',
                            gap: '14px'
                        }}
                    >
                        <h3 id="cookiePrefsTitle" style={{ margin: 0 }}>Preferenze cookie</h3>
                        <p style={{ margin: 0, fontSize: '14px', color: '#cccccc' }}>
                            Scegli quali categorie di cookie desideri consentire:
                        </p>

                        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                            <span><strong>Necessari</strong> – Funzionamento di base del sito</span>
                            <input type="checkbox" checked disabled />
                        </label>

                        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                            <span><strong>Statistiche / Analisi</strong> – Miglioramento del servizio</span>
                            <input
                                type="checkbox"
                                checked={cookiePrefs.analytics}
                                onChange={(e) => setCookiePrefs({ ...cookiePrefs, analytics: e.target.checked })}
                            />
                        </label>

                        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                            <span><strong>Profilazione / Marketing</strong> – Contenuti e annunci</span>
                            <input
                                type="checkbox"
                                checked={cookiePrefs.marketing}
                                onChange={(e) => setCookiePrefs({ ...cookiePrefs, marketing: e.target.checked })}
                            />
                        </label>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={() => setShowPreferencesModal(false)}
                                style={{ padding: '8px 14px', borderRadius: '6px', cursor: 'pointer' }}
                            >
                                Annulla
                            </button>
                            <button
                                type="submit"
                                style={{ padding: '8px 14px', borderRadius: '6px', backgroundColor: '#e62b2b', color: '#fff', border: 'none', cursor: 'pointer' }}
                            >
                                Salva preferenze
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <Chatbot lang={language} />

            <button
                type="button"
                className="scroll-to-top"
                title="Nach oben scrollen"
                onClick={scrollToTop}
            >
                <img className="dropdown-img" src={Dropdown} alt="Nach oben" />
            </button>

            {/* Footer angepasst an die aktive Sprache (it, de, en, fr) */}
            <footer className="footer-div" data-lang={language}>
                <section className="footer-section section-center">
                    <h1 className="text-footer">{ft.aboutTitle}</h1>
                    <p className="white-footer">{ft.aboutText}</p>
                    <div className="social-icons">
                        <a href="https://www.facebook.com/people/Titocci-Metalcostruzioni-Sagl/100063745770320/#" target="_blank" rel="noreferrer">
                            <img className="img-icon" src={Facebook} alt="Facebook" />
                        </a>
                        <a href="https://www.google.com/maps/place/Titocci+Metalcostruzioni+SAGL/@46.2040504,8.7647245,17z" target="_blank" rel="noreferrer">
                            <img className="img-icon" src={Google} alt="Google" />
                        </a>
                        <a href="https://www.instagram.com/costruzionimetalliche_sagl/" target="_blank" rel="noreferrer">
                            <img className="instagram" src={Instagram} alt="Instagram" />
                        </a>
                    </div>
                </section>

                <section className="footer-section section-center">
                    <h1 className="text-footer">{ft.servicesTitle}</h1>
                    <p className="text-column">{ft.planning}</p>
                    <p className="text-column">{ft.construction}</p>
                    <p className="text-column">{ft.assembly}</p>
                    <p className="text-column">{ft.support}</p>
                    <p className="text-column title-aree">{ft.areasTitle}</p>
                    <div className="aree-row">
                        <span><Link className="footer-red-link" to="/locarno">Locarno</Link></span>
                        <span><Link className="footer-red-link" to="/avegno">Avegno</Link></span>
                    </div>
                </section>

                <section className="footer-section section-center">
                    <h1 className="text-footer">{ft.contactsTitle}</h1>
                    <p className="text-column">In di Salécc 2,</p>
                    <p className="text-column">6670 Avegno</p>
                    <a className="highlight-red" href="mailto:info@titocci.ch">info@titocci.ch</a>
                    <a className="highlight-red" href="tel:+41917962369">{ft.phonePrefix} +41 91 796 23 69</a>
                    <div className="badge-container">
                        <img src={Verifizierungbild} alt={ft.badgeAlt} className="badge-img" />
                    </div>
                </section>

                <section className="footer-section map-section">
                    <iframe
                        src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d11043.906817275687!2d8.742987830688485!3d46.21091841923832!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x4785b75776b14f6b%3A0x1a856f78a38373de!2sTitocci%20Metalcostruzioni%20SAGL!5e0!3m2!1sde!2sus!4v1792586980608!5m2!1sde!2sus"
                        className="map-iframe"
                        allowFullScreen=""
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        title="Google Maps Standort"
                    ></iframe>
                </section>

                <div>
                    <h2 className="newsletter">{ft.newsletterTitle}</h2>
                    <form className="formular" onSubmit={sendEmail}>
                        <span><label htmlFor="name"><b>{ft.nameLabel}</b></label></span>
                        <input
                            type="text"
                            id="name"
                            placeholder={ft.namePlaceholder}
                            name="name"
                            ref={nameInputRef}
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            onFocus={() => {
                                setFocusedField('name');
                                scrollToInput(nameInputRef);
                            }}
                            onBlur={() => setFocusedField(null)}
                            required
                            style={getInputStyle('name')}
                        />

                        <span><label htmlFor="email"><b>{ft.emailLabel}</b></label></span>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            required
                            placeholder="elias.kaiser@gmx.ch"
                            ref={emailInputRef}
                            value={formData.email}
                            onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => ({ ...prev, email: val }));
                                validateAuthEmailValue(val);
                            }}
                            onFocus={() => {
                                setFocusedField('email');
                                scrollToInput(emailInputRef);
                            }}
                            onBlur={(e) => {
                                setFocusedField(null);
                                validateAuthEmailValue(e.target.value);
                            }}
                            style={getInputStyle('email')}
                        />

                        {emailError && (
                            <p style={{ margin: '4px 0', fontSize: '12px', color: validator.isEmail(formData.email.trim()) ? '#2e7d32' : '#e62b2b' }}>
                                {emailError}
                            </p>
                        )}

                        <span><label htmlFor="message"><b>{ft.messageLabel}</b></label></span>
                        <textarea
                            id="message"
                            name="message"
                            placeholder={ft.messagePlaceholder}
                            ref={messageInputRef}
                            value={formData.message}
                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                            onFocus={() => {
                                setFocusedField('message');
                                scrollToInput(messageInputRef);
                            }}
                            onBlur={() => setFocusedField(null)}
                            required
                            style={getInputStyle('message')}
                        />

                        <button
                            type="submit"
                            style={{
                                marginTop: '10px',
                                padding: '10px 18px',
                                borderRadius: '6px',
                                border: 'none',
                                backgroundColor: '#e62b2b',
                                color: '#fff',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                            }}
                        >
                            {ft.submitBtn}
                        </button>
                    </form>
                </div>
            </footer>
        </>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <MainContent />
        </BrowserRouter>
    );
}