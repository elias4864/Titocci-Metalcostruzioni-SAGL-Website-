import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

import Logo from '../assets/Navicon.png';
import Redfacebook from '../assets/Redfacebook.jfif';
import Googlemapsimg from '../assets/RedGoogleMaps.jfif';
import Zeit from '../assets/Zeit.png';
import Standort from '../assets/Standort.jfif';
import Email from '../assets/Email.png';
import Instagram from '../assets/Insagram.jfif';

import '../Styles/Navbar.css';

const translations = {
    it: {
        selectLanguage: 'Seleziona una lingua:',
        hours: 'Lunedì - Venerdì: 7:30 - 12:00 / 13:15 - 17:00; Sabato / Domenica: Chiuso',
        home: 'Home',
        about: 'Chi siamo',
        services: 'Servizi',
        gallery: 'Galleria',
        contact: 'Contatti',
        aboutUs: 'About Us',
        sitemap: 'Sitemap.xml',
        chatbot: 'Leo AI-Assistant-Chatbot',
        chatInput: 'AI-Chatbot Input Message',
        seo: 'SEO Page',
        chatMessages: 'AI-Output Message',
        realEstateCalc: 'Online Immobilien Preisrechner',
        realEstateAds: 'Immobilieninserate Page',
        calcOps: 'Online Calculator Operationen',
        realEstatePortal: 'Immobilienportal',
        customers: 'Kundenansicht',
        realEstateFilter: 'Immobilienfilter',
        customerDashboard: 'Kundenvergleich Dashboard',
        agentDashboard: 'Maklerdashboard',
    },
    de: {
        selectLanguage: 'Bitte wählen Sie eine Sprache aus:',
        hours: 'Montag - Freitag: 07:30 - 12:00 / 13:15 - 17:00; Samstag / Sonntag: Geschlossen',
        home: 'Startseite',
        about: 'Über uns',
        services: 'Leistungen',
        gallery: 'Galerie',
        contact: 'Kontakt',
        aboutUs: 'Über uns',
        sitemap: 'Sitemap.xml',
        chatbot: 'Leo AI-Assistant-Chatbot',
        chatInput: 'AI-Chatbot Eingabe',
        seo: 'SEO-Seite',
        chatMessages: 'AI-Ausgabe',
        realEstateCalc: 'Online Immobilien Preisrechner',
        realEstateAds: 'Immobilieninserate',
        calcOps: 'Online Rechner',
        realEstatePortal: 'Immobilienportal',
        customers: 'Kundenansicht',
        realEstateFilter: 'Immobilienfilter',
        customerDashboard: 'Kundenvergleich Dashboard',
        agentDashboard: 'Maklerdashboard',
    },
    en: {
        selectLanguage: 'Please select a language:',
        hours: 'Monday - Friday: 7:30 - 12:00 / 13:15 - 17:00; Saturday / Sunday: Closed',
        home: 'Home',
        about: 'About',
        services: 'Services',
        gallery: 'Gallery',
        contact: 'Contact',
        aboutUs: 'About Us',
        sitemap: 'Sitemap.xml',
        chatbot: 'Leo AI-Assistant-Chatbot',
        chatInput: 'AI-Chatbot Input Message',
        seo: 'SEO Page',
        chatMessages: 'AI-Output Message',
        realEstateCalc: 'Online Property Price Calculator',
        realEstateAds: 'Property Listings',
        calcOps: 'Online Calculator',
        realEstatePortal: 'Property Portal',
        customers: 'Customer View',
        realEstateFilter: 'Property Filter',
        customerDashboard: 'Customer Comparison Dashboard',
        agentDashboard: 'Agent Dashboard',
    },
    fr: {
        selectLanguage: 'Veuillez choisir une langue :',
        hours: 'Lundi - Vendredi : 7h30 - 12h00 / 13h15 - 17h00 ; Samedi / Dimanche : Fermé',
        home: 'Accueil',
        about: 'À propos',
        services: 'Services',
        gallery: 'Galerie',
        contact: 'Contact',
        aboutUs: 'À propos de nous',
        sitemap: 'Sitemap.xml',
        chatbot: 'Leo AI-Assistant-Chatbot',
        chatInput: 'Message d’entrée AI-Chatbot',
        seo: 'Page SEO',
        chatMessages: 'Message de sortie AI',
        realEstateCalc: 'Calculateur de prix immobilier',
        realEstateAds: 'Annonces immobilières',
        calcOps: 'Calculatrice en ligne',
        realEstatePortal: 'Portail immobilier',
        customers: 'Vue client',
        realEstateFilter: 'Filtre immobilier',
        customerDashboard: 'Tableau de bord comparatif client',
        agentDashboard: 'Tableau de bord agent',
    },
};

function Navbar({ language: externalLanguage, onLanguageChange }) {
    const [isOpen, setIsOpen] = useState(false);
    const [internalLanguage, setInternalLanguage] = useState(() => {
        const saved = localStorage.getItem('app_language');
        return saved && translations[saved] ? saved : 'it';
    });

    const language = externalLanguage && translations[externalLanguage] ? externalLanguage : internalLanguage;
    const t = translations[language] || translations.it;

    useEffect(() => {
        localStorage.setItem('app_language', language);
        document.documentElement.lang = language;
    }, [language]);

    const handleLanguageChange = (e) => {
        const nextLang = e.target.value;
        setInternalLanguage(nextLang);
        localStorage.setItem('app_language', nextLang);
        if (typeof onLanguageChange === 'function') {
            onLanguageChange(nextLang);
        }
    };

    const toggleMenu = () => setIsOpen((prev) => !prev);
    const closeMenu = () => setIsOpen(false);

    return (
        <header
            style={{
                width: '100%',
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #e5e7eb',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                position: 'relative',
                zIndex: 20,
            }}
        >
            <div
                style={{
                    maxWidth: '1450px',
                    margin: '0 auto',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 20px',
                    flexWrap: 'nowrap',
                    gap: '15px',
                }}
            >
                <div className="navbar-logo" style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                    <Link to="/" onClick={closeMenu}>
                        <img
                            src={Logo}
                            className="logo"
                            alt="Logo"
                            style={{ height: '80px', width: '85px', objectFit: 'contain' }}
                        />
                    </Link>
                </div>

                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '15px',
                        fontSize: '0.75rem',
                        color: '#333',
                        flex: '1 1 auto',
                        minWidth: 0,
                        justifyContent: 'center',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0, fontSize: '10px' }}>
                        <img src={Standort} alt="Standort" style={{ width: '14px', height: '14px', objectFit: 'contain' }} />
                        <span>
              <b>In di Salécc 2, 6670 Avegno</b>
            </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 1, overflow: 'hidden' }}>
                        <img src={Zeit} alt="Orari" style={{ width: '14px', height: '14px', objectFit: 'contain', flexShrink: 0 }} />
                        <span style={{ whiteSpace: 'nowrap', fontSize: '10px' }}>
              <b>{t.hours}</b>
            </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                        <img src={Email} alt="Kontakt" style={{ width: '14px', height: '14px', objectFit: 'contain' }} />
                        <span style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <a href="mailto:info@titocci.ch" style={{ color: '#e62b2b', textDecoration: 'none' }}>
                info@titocci.ch
              </a>
              <span style={{ color: '#ccc' }}>|</span>
              <a href="tel:+41917962369" style={{ color: '#333', textDecoration: 'none', fontWeight: 'bold' }}>
                +41 91 796 23 69
              </a>
            </span>
                    </div>
                </div>

                <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: '#e62b2b' }}>
                    Titocci Metalcostruzioni
                </div>

                <button
                    type="button"
                    onClick={toggleMenu}
                    aria-label="Toggle NavBar"
                    style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '1.5rem',
                        cursor: 'pointer',
                        color: 'red',
                        padding: '5px',
                    }}
                >
                    {isOpen ? '✕' : '☰'}
                </button>

                <div
                    className={`nav-dropdown ${isOpen ? 'open' : ''}`}
                    style={{
                        maxHeight: isOpen ? '300px' : '0px',
                        overflow: 'hidden',
                        transition: 'max-height 0.3s ease-in-out, opacity 0.3s ease-in-out',
                        opacity: isOpen ? 1 : 0,
                        width: '240%',
                        backgroundColor: 'green',
                    }}
                >
                    <ul
                        className="nav-menu"
                        style={{
                            display: 'flex',
                            listStyle: 'none',
                            gap: '12px',
                            margin: 0,
                            padding: 0,
                            alignItems: 'center',
                            fontSize: '0.9rem',
                        }}
                    >
                        <li><Link to="/" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.home}</Link></li>
                        <li><Link to="/chi-siamo" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.about}</Link></li>
                        <li><Link to="/servizi" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.services}</Link></li>
                        <li><Link to="/galeria" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.gallery}</Link></li>
                        <li><Link to="/kontakte" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.contact}</Link></li>
                        <li><Link to="/aboutus" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.aboutUs}</Link></li>
                        <li><Link to="/sitemap" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.sitemap}</Link></li>
                        <li><Link to="/chatbot" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.chatbot}</Link></li>
                        <li><Link to="/chatinput" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.chatInput}</Link></li>
                        <li><Link to="/seo" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.seo}</Link></li>
                        <li><Link to="/chatmessages" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.chatMessages}</Link></li>
                        <li><Link to="/calculatori" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.realEstateCalc}</Link></li>
                        <li><Link to="/imobilieninserate" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.realEstateAds}</Link></li>
                        <li><Link to="/calculator" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.calcOps}</Link></li>
                        <li><Link to="/imobiliaportale" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.realEstatePortal}</Link></li>
                        <li><Link to="/customers" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.customers}</Link></li>
                        <li><Link to="/imobilienfilter" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.realEstateFilter}</Link></li>
                        <li><Link to="/customerdashboard" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.customerDashboard}</Link></li>
                        <li><Link to="/maklerdashboard" onClick={closeMenu} style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>{t.agentDashboard}</Link></li>
                    </ul>

                    <div className="language-select-wrapper">
                        <label htmlFor="language-select" style={{ marginRight: '8px', fontWeight: 'bold' }}>
                            {t.selectLanguage}
                        </label>
                        <select
                            id="language-select"
                            className="language-dropdown"
                            name="Languages"
                            value={language}
                            onChange={handleLanguageChange}
                        >
                            <option value="it">Italiano</option>
                            <option value="de">Deutsch</option>
                            <option value="en">English</option>
                            <option value="fr">Français</option>
                        </select>
                    </div>

                    <div className="navbar-social-icons">
                        <a href="https://facebook.com" target="_blank" rel="noreferrer">
                            <img src={Redfacebook} alt="Facebook" style={{ width: '20px', height: '20px', objectFit: 'contain' }} />
                        </a>
                        <a href="https://maps.google.com" target="_blank" rel="noreferrer">
                            <img src={Googlemapsimg} alt="Google Maps" style={{ width: '20px', height: '20px', objectFit: 'contain' }} />
                        </a>
                        <a href="https://instagram.com" target="_blank" rel="noreferrer">
                            <img className="instagram" src={Instagram} alt="Instagram" style={{ width: '20px', height: '20px', objectFit: 'contain' }} />
                        </a>
                    </div>
                </div>
            </div>
        </header>
    );
}

export default Navbar;