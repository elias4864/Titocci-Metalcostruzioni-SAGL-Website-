import React, { useState, useRef, useEffect } from 'react';
import { Link } from "react-router-dom";
import emailjs from "@emailjs/browser";

import ContactBg from "../assets/Schleifen.jpg";
import "../Styles/Kontakt.css";
import Streifen from "../assets/Streifen.jfif";
import Kontakt from "../assets/Contact.jfif";
import Flieger from "../assets/Flieger.png";
import { Turnstile } from '@marsidev/react-turnstile';
import '../Styles/Servici.css';
import '../Styles/TimeLineSection.css';
import RedFacebook from "../assets/Redfacebook.jfif";
import RedGoogleMaps from "../assets/RedGoogleMaps.jfif";
import ReCAPTCHA from "react-google-recaptcha";
import SEO from '../pages/SEO.jsx';
import validator from 'validator';

const heroOverlayStyle = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    textAlign: 'center',
    color: 'white',
    zIndex: 5,
    pointerEvents: 'none',
};

function Contatti({ lang: externalLang }) {
    const [currentLang, setCurrentLang] = useState(externalLang || "it");

    useEffect(() => {
        document.documentElement.lang = currentLang;
    }, [currentLang]);

    const mapLangMap = {
        de: "de",
        en: "en",
        it: "it",
        fr: "fr",
        nl: "nl"
    };

    const form = useRef();

    const currentMapLang = mapLangMap[currentLang] || "it";
    const mapUrl = `https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d11043.906817275687!2d8.742987830688485!3d46.21091841923832!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x4785b75776b14f6b%3A0x1a856f78a38373de!2sTitocci%20Metalcostruzioni%20SAGL!5e0!3m2!1s${currentMapLang}!2sch!4v1792586980608!5m2!1s${currentMapLang}!2sch`;

    const [formData, setFormData] = useState({
        nome: '',
        email: '',
        messaggio: '',
        privacy: false,
        checkbox: '',
        turnstileToken: '',
        isAppointment: false,
        appointmentDate: '',
        appointmentTime: '',
        appointmentReason: '',
        person: ''
    });
    const [isHovered, setIsHovered] = useState(false);
    const [captchaToken, setCaptchaToken] = useState(null);
    const [emailError, setEmailError] = useState("");

    const emailInputRef = useRef(null);
    const recaptchaRef = useRef(null);
    const messagioRef = useRef(null);
    const checkboxRef = useRef(null);
    const nomeInputRef = useRef(null);
    const personRef = useRef(null);
    const appointmentReasonRef = useRef(null);
    const containerRef = useRef(null);

    const validateEmailValue = (rawValue) => {
        const trimmed = String(rawValue || "").trim();
        if (!trimmed) {
            setEmailError("");
            return false;
        }
        if (validator.isEmail(trimmed)) {
            setEmailError("Gültige E-Mail-Adresse");
            return true;
        }
        setEmailError("Bitte eine gültige E-Mail-Adresse eingeben!");
        return false;
    };

    const scrollToInput = (inputRef) => {
        if (inputRef && inputRef.current) {
            inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY || "6Le-tQQuAAAAADd4dqSkP1Q06wIH8RyzRN5wtAzb";

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        const nextValue = type === 'checkbox' ? checked : value;

        setFormData((prev) => ({
            ...prev,
            [name]: nextValue
        }));

        if (name === 'email') {
            validateEmailValue(nextValue);
        }
    };

    const handleChangeCaptcha = (token) => {
        setCaptchaToken(token);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            if (!formData.privacy) {
                alert('Bitte akzeptiere die Datenschutzbedingungen!');
                throw new Error("Datenschutzbestimmungen nicht akzeptiert.");
            }

            if (!formData.turnstileToken) {
                alert("Bitte bestätige, dass du kein Roboter bist!");
                return;
            }
            if (!captchaToken) {
                alert("Bitte akzeptiere das Google-reCAPTCHA!");
                throw new Error("reCAPTCHA nicht gelöst.");
            }

            if (!formData.nome.trim() || !formData.email.trim() || !formData.messaggio.trim()) {
                if (!formData.nome.trim() && nomeInputRef.current) {
                    nomeInputRef.current.focus();
                    scrollToInput(nomeInputRef);
                } else if (!formData.email.trim() && emailInputRef.current) {
                    emailInputRef.current.focus();
                    scrollToInput(emailInputRef);
                } else if (!formData.messaggio.trim() && messagioRef.current) {
                    messagioRef.current.focus();
                    scrollToInput(messagioRef);
                }
                alert("Bitte fülle alle Pflichtfelder aus!");
                throw new Error("Pflichtfelder fehlen.");
            }

            if (!validator.isEmail(formData.email.trim())) {
                setEmailError("Bitte eine gültige E-Mail-Adresse eingeben!");
                if (emailInputRef.current) {
                    emailInputRef.current.focus();
                    scrollToInput(emailInputRef);
                }
                alert("Bitte gib eine gültige E-Mail-Adresse ein!");
                throw new Error("Ungültige E-Mail-Adresse.");
            }

            if (formData.isAppointment && (!formData.appointmentDate || !formData.appointmentTime)) {
                alert("Bitte wähle ein Datum und eine Uhrzeit für den Termin aus!");
                throw new Error("Termindaten fehlen.");
            }

            if (formData.nome.trim().length < 3) {
                if (nomeInputRef.current) {
                    nomeInputRef.current.focus();
                    scrollToInput(nomeInputRef);
                }
                alert("Bitte gib einen gültigen Namen ein!");
                throw new Error("Name zu kurz.");
            }

            if (formData.messaggio.trim().length < 5) {
                if (messagioRef.current) {
                    messagioRef.current.focus();
                    scrollToInput(messagioRef);
                }
                alert("Die Nachricht ist zu kurz!");
                throw new Error("Nachricht zu kurz.");
            }

            const EmailJS_serviceID = 'service_n9toe59';
            const EmailJS_templateID = 'template_mrshrnl';
            const EmailJS_publicKey = 'dFpVpt98rEIko4TLa';

            const templateParams = {
                from_name: formData.nome,
                from_email: formData.email,
                time: new Date().toLocaleString('it-CH'),
                message: formData.messaggio,
                privacy: formData.privacy ? "Ja" : "Nein",
                is_appointment: formData.isAppointment ? "Ja" : "Nein",
                appointment_date: formData.appointmentDate || "Nicht angegeben",
                appointment_time: formData.appointmentTime || "Nicht angegeben",
                appointment_person: formData.person || "Keine bestimmte Person",
                appointment_reason: formData.appointmentReason || "Nicht angegeben",
                'g-recaptcha-response': captchaToken
            };

            const response = await emailjs.send(
                EmailJS_serviceID,
                EmailJS_templateID,
                templateParams,
                EmailJS_publicKey
            );

            console.log('SUCCESS!', response.status, response.text);
            alert(formData.isAppointment ? 'Vielen Dank! Deine Termin-Anfrage wurde erfolgreich versendet.' : 'Vielen Dank! Deine Nachricht wurde erfolgreich versendet.');

            setFormData({
                nome: '',
                email: '',
                messaggio: '',
                privacy: false,
                checkbox: '',
                turnstileToken: '',
                isAppointment: false,
                appointmentDate: '',
                appointmentTime: '',
                appointmentReason: '',
                person: ''
            });
            setEmailError("");

            setCaptchaToken(null);
            if (recaptchaRef.current) {
                recaptchaRef.current.reset();
            }

        } catch (error) {
            console.error("Fehler beim Absenden des Formulars:", error.message);
        }
    };

    return (
        <div ref={containerRef} className="rot" style={{ backgroundColor: '#ffffff', minHeight: '100vh' }}>
            <SEO />
            {/* Hero Header Section */}
            <div style={{
                width: '100vw',
                position: 'relative',
                left: '50%',
                right: '50%',
                marginLeft: '-50vw',
                marginRight: '-50vw',
                overflow: 'hidden',
                marginTop: '0px'
            }}>
                <div style={{ position: 'relative', width: '100%' }}>
                    <nav style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '20px 50px',
                        boxSizing: 'border-box',
                        zIndex: 20,
                        background: 'linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <label htmlFor="language" style={{ color: 'white', fontSize: '13px', fontWeight: 'bold' }}>
                                Google Maps Language:
                            </label>
                            <select
                                id="language"
                                className="language-dropdown"
                                name="Languages"
                                value={currentLang}
                                onChange={(e) => setCurrentLang(e.target.value)}
                                style={{
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    backgroundColor: 'rgba(0,0,0,0.6)',
                                    color: 'white',
                                    border: '1px solid #e62b2b',
                                    fontSize: '13px',
                                    cursor: 'pointer'
                                }}
                            >
                                <option value="de" style={{ color: 'black' }}>Deutsch</option>
                                <option value="en" style={{ color: 'black' }}>English</option>
                                <option value="it" style={{ color: 'black' }}>Italiano</option>
                                <option value="fr" style={{ color: 'black' }}>Français</option>
                                <option value="nl" style={{ color: 'black' }}>Nederlands</option>
                            </select>
                        </div>

                        <ul style={{
                            display: 'flex',
                            listStyle: 'none',
                            gap: '35px',
                            margin: 0,
                            padding: 0
                        }}>
                            <li><Link to="/" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Home</Link></li>
                            <li><Link to="/chi-siamo" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Chi siamo</Link></li>
                            <li><Link to="/servizi" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Servizi</Link></li>
                            <li><Link to="/galeria" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Galleria</Link></li>
                            <li><Link to="/kontakte" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Contatti</Link></li>
                            <li><Link to="/calculator" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold', borderBottom: '3px solid #e62b2b', paddingBottom: '4px', fontSize: '14px' }}>Online Calculator</Link></li>
                        </ul>
                    </nav>

                    <img
                        src={Kontakt}
                        alt="Contatti"
                        style={{
                            width: '100%',
                            height: '700px',
                            objectFit: 'cover',
                            display: 'block',
                            filter: 'brightness(0.8)'
                        }}
                    />

                    <div style={heroOverlayStyle}>
                        <h1 style={{
                            color: '#e62b2b',
                            fontSize: '3.5rem',
                            fontWeight: 'bold',
                            margin: 0,
                            textShadow: '2px 2px 8px rgba(0,0,0,0.9)'
                        }}>
                            Contatti
                        </h1>
                    </div>
                </div>
            </div>

            {/* Formular & Info-Bereich */}
            <div style={{
                maxWidth: '1000px',
                margin: '60px auto',
                padding: '0 20px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '60px',
                justifyContent: 'space-between',
                fontFamily: 'Arial, sans-serif'
            }}>
                {/* Linke Spalte: Formular */}
                <div style={{ flex: '1 1 500px' }}>
                    <form ref={form} onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '5px' }}>Nome*</label>
                            <input
                                type="text"
                                name="nome"
                                required
                                placeholder="Elias"
                                value={formData.nome}
                                onChange={handleChange}
                                ref={nomeInputRef}
                                onFocus={() => scrollToInput(nomeInputRef)}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid #ccc',
                                    borderRadius: '4px',
                                    fontSize: '1rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        <div>
                            <label htmlFor="contact-email" style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '5px' }}>
                                Email*
                            </label>
                            <input
                                id="contact-email"
                                ref={emailInputRef}
                                type="email"
                                name="email"
                                value={formData.email}
                                required
                                placeholder="alex@gmail.com"
                                onChange={handleChange}
                                onBlur={(e) => validateEmailValue(e.target.value)}
                                onFocus={() => scrollToInput(emailInputRef)}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid #ccc',
                                    borderRadius: '4px',
                                    fontSize: '1rem',
                                    boxSizing: 'border-box'
                                }}
                            />
                            {emailError && (
                                <p
                                    style={{
                                        marginTop: '6px',
                                        fontSize: '0.875rem',
                                        color: validator.isEmail(formData.email.trim()) ? '#15803d' : '#dc2626',
                                    }}
                                >
                                    {emailError}
                                </p>
                            )}
                        </div>

                        {/* Terminvereinbarungs-Box */}
                        <div style={{ backgroundColor: '#fdf8e2', padding: '15px', borderRadius: '6px', border: '1px solid #e0e0e0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: formData.isAppointment ? '15px' : '0' }}>
                                <input
                                    type="checkbox"
                                    name="isAppointment"
                                    checked={formData.isAppointment}
                                    onChange={handleChange}
                                    id="appointment-check"
                                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                                />
                                <label htmlFor="appointment-check" style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#333', cursor: 'pointer' }}>
                                    📅 Möchten Sie einen Termin vereinbaren? (Richiedi un appuntamento)
                                </label>
                            </div>

                            {formData.isAppointment && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '10px', borderTop: '1px solid #ddd', paddingTop: '12px' }}>
                                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                        <div style={{ flex: '1 1 180px' }}>
                                            <label style={{ display: 'block', fontSize: '0.8rem', color: '#666', marginBottom: '4px' }}>Gewünschtes Datum*</label>
                                            <input
                                                type="date"
                                                name="appointmentDate"
                                                value={formData.appointmentDate}
                                                onChange={handleChange}
                                                required={formData.isAppointment}
                                                style={{ width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}
                                            />
                                        </div>
                                        <div style={{ flex: '1 1 180px' }}>
                                            <label style={{ display: 'block', fontSize: '0.8rem', color: '#666', marginBottom: '4px' }}>Gewünschte Uhrzeit*</label>
                                            <input
                                                type="time"
                                                name="appointmentTime"
                                                value={formData.appointmentTime}
                                                placeholder="14:00"
                                                onChange={handleChange}
                                                required={formData.isAppointment}
                                                style={{ width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label htmlFor="person-select" style={{ display: 'block', fontSize: '0.85rem', color: '#555', fontWeight: 'bold', marginBottom: '5px' }}>
                                            Kontaktperson
                                        </label>
                                        <select
                                            id="person-select"
                                            name="person"
                                            value={formData.person}
                                            onChange={handleChange}
                                            ref={personRef}
                                            onFocus={() => scrollToInput(personRef)}
                                            style={{
                                                width: '100%',
                                                padding: '10px 12px',
                                                border: '1px solid #ccc',
                                                borderRadius: '6px',
                                                fontSize: '0.95rem',
                                                boxSizing: 'border-box',
                                                backgroundColor: '#fff',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <option value="">-- Kontaktperson auswählen --</option>
                                            <option value="Marco Titocci">Marco Titocci</option>
                                            <option value="Giovanni Titocci">Giovanni Titocci</option>
                                            <option value="Allgemein / Beliebig">Allgemein / Beliebig</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="appointmentReason"
                                            style={{ display: 'block', fontSize: '0.85rem', color: '#555', fontWeight: 'bold', marginBottom: '5px' }}
                                        >
                                            Dein Anliegen (Termin)
                                        </label>
                                        <textarea
                                            id="appointmentReason"
                                            name="appointmentReason"
                                            rows={3}
                                            value={formData.appointmentReason}
                                            placeholder="Details zum Termin..."
                                            ref={appointmentReasonRef}
                                            onChange={handleChange}
                                            onFocus={() => scrollToInput(appointmentReasonRef)}
                                            style={{
                                                width: '100%',
                                                padding: '10px 12px',
                                                border: '1px solid #ccc',
                                                borderRadius: '6px',
                                                fontSize: '0.95rem',
                                                boxSizing: 'border-box',
                                                resize: 'vertical'
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '5px' }}>Ihr Anliegen*</label>
                            <textarea
                                name="messaggio"
                                rows="5"
                                value={formData.messaggio}
                                onChange={handleChange}
                                onFocus={() => scrollToInput(messagioRef)}
                                ref={messagioRef}
                                placeholder="Ich möchte Auskunft über die Dienstleistungen der Titocci Metalcostruzioni SAGL erhalten..."
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    border: '1px solid #ccc',
                                    borderRadius: '4px',
                                    fontSize: '1rem',
                                    boxSizing: 'border-box',
                                    resize: 'vertical'
                                }}
                            />
                        </div>

                        <div style={{ margin: '10px 0' }}>
                            <Turnstile
                                siteKey="0x4AAAAAAFpm7ahS6lg9KOLG"
                                onSuccess={(token) => {
                                    setFormData(prev => ({ ...prev, turnstileToken: token }));
                                }}
                                onError={() => {
                                    console.error("Verbindung zu Cloudflare wurde geblockt");
                                }}
                                onExpire={() => {
                                    setFormData(prev => ({ ...prev, turnstileToken: '' }));
                                }}
                            />
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                                type="checkbox"
                                name="privacy"
                                checked={formData.privacy}
                                onChange={handleChange}
                                id="privacy-check"
                                ref={checkboxRef}
                                onFocus={() => scrollToInput(checkboxRef)}
                            />
                            <label htmlFor="privacy-check" style={{ fontSize: '0.85rem', color: '#555' }}>
                                Ho letto e accettato le condizioni della <Link to="/privacy" style={{ color: '#e62b2b', textDecoration: 'underline' }}>privacy policy</Link>
                            </label>
                        </div>

                        <div style={{ margin: '15px 0', minHeight: '78px' }}>
                            <ReCAPTCHA
                                ref={recaptchaRef}
                                sitekey={siteKey}
                                onChange={handleChangeCaptcha}
                            />
                        </div>

                        <button
                            type="submit"
                            style={{
                                backgroundColor: '#e62b2b',
                                color: 'white',
                                border: 'none',
                                padding: '12px 30px',
                                fontSize: '1rem',
                                fontWeight: 'bold',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                alignSelf: 'flex-start',
                                boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                                boxSizing: 'border-box',
                                marginBottom: '40px',
                            }}
                        >
                            {formData.isAppointment ? 'TERMIN ANFRAGEN' : 'INVIO'}
                        </button>
                    </form>
                </div>

                {/* Rechte Spalte: Kontaktdaten & Google Maps Iframe */}
                <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: '30px', alignItems: 'flex-start' }}>
                    <div>
                        <h3 style={{ color: '#000', fontSize: '1.1rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                            <span style={{ color: '#e62b2b' }}>📄</span> CONTATTI
                        </h3>
                        <p style={{ margin: '5px 0', fontSize: '0.95rem', color: '#444', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <a href="tel:+41917962369" style={{ color: 'black', textDecoration: 'none', fontWeight: 'bold' }}>
                                <img className="streifen" src={Streifen} alt="Streifen Icon" /><span> Tel. +41 91 796 23 69</span>
                            </a>
                        </p>
                        <p style={{ margin: '5px 0', fontSize: '0.95rem', color: '#444', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <a href="mailto:info@titocci.ch" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} style={{
                                color: isHovered ? 'black' : '#e62b2b',
                                textDecoration: isHovered ? 'underline' : 'none',
                                transition: 'color 0.2s ease'
                            }}>
                                <img className="streifen" src={Streifen} alt="Streifen Icon" /> info@titocci.ch
                            </a>
                        </p>
                    </div>

                    <div>
                        <h3 style={{ color: '#000', fontSize: '1.1rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                            <span style={{ color: '#e62b2b', display: 'flex', alignItems: 'center' }}>
                                <img className="flieger" src={Flieger} alt="Indirizzo Icon" style={{ width: '24px', height: '24px', objectFit: 'contain' }} />
                            </span>
                            INDIRIZZO
                        </h3>
                        <p style={{ margin: '0', fontSize: '0.95rem', color: '#444', lineHeight: '1.5', textAlign: 'left', paddingLeft: '34px' }}>
                            In di Salécc 2,<br />
                            6670 Avegno
                        </p>
                    </div>

                    <div className="footer-social-icons" style={{ display: 'flex', gap: '15px', borderRadius: '50px' }}>
                        <a className="img-facebook" href="https://www.facebook.com/people/Titocci-Metalcostruzioni-Sagl/100063745770320/#" target="_blank" rel="noreferrer">
                            <img src={RedFacebook} alt="Facebook Icon" style={{ width: '30px', height: '30px', objectFit: 'cover', borderRadius: '50%' }} />
                        </a>
                        <a href="#map-section">
                            <img src={RedGoogleMaps} alt="Google Maps Icon" style={{ width: '30px', height: '30px', objectFit: 'cover', borderRadius: '50%' }} />
                        </a>
                    </div>
                </div>
            </div>

            {/* Google Maps Embed */}
            <div id="map-section" style={{ width: '100%', height: '420px', marginTop: '20px' }}>
                <iframe
                    title="Titocci Metalcostruzioni SAGL Standort"
                    src={mapUrl}
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                />
            </div>
        </div>
    );
}

export default Contatti;