import React from "react";
import { Link } from "react-router-dom";
import { MapPin, Phone, Mail, Facebook, Instagram, Youtube, MessageCircle } from "lucide-react";
import "./footer.css";

export default function Footer() {
  return (
    <footer className="imc-footer">
      <div className="footer-container">
        {/* ================= CONTACT ================= */}
        <div className="footer-col">
          <h2>Contact Us</h2>
          <p>
            <MapPin size={14} className="inline-icon" aria-hidden="true" />
            Indian Musical Hub
            <br />
            S-19, Ground floor, Greens Center,
            <br />
            Opposite Pudumjee Paper Mill,
            <br />
            Aditya Birla Hospital Road,
            <br />
            Thergaon, Chinchwad 411033.
          </p>
          <p>
            <Phone size={14} className="inline-icon" aria-hidden="true" /> +91 8767055580 / 9834944461
          </p>
          <p>
            <Mail size={14} className="inline-icon" aria-hidden="true" /> IMCPCMC@gmail.com
          </p>
        </div>

        {/* ================= QUICK LINKS ================= */}
        <div className="footer-col">
          <h2>Quick Links</h2>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/services">Services</Link></li>
            <li><Link to="/events">Events</Link></li>
            <li><Link to="/register">Register</Link></li>
          </ul>
        </div>

        {/* ================= SUPPORT ================= */}
        <div className="footer-col">
          <h2>Support</h2>
          <ul>
            <li><Link to="/contact">Contact Us</Link></li>
            <li><Link to="/classes">Singing Classes</Link></li>
            <li><Link to="/privacy-policy">Privacy Policy</Link></li>
            <li><Link to="/singer">Club Membership</Link></li>
          </ul>
        </div>

        {/* ================= SOCIAL ================= */}
        <div className="footer-col">
          <h2>Follow Us</h2>
          <div className="footer-social">
            <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="IMC Music Hub on Facebook">
              <Facebook size={15} aria-hidden="true" />
            </a>
            <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" aria-label="IMC Music Hub on Instagram">
              <Instagram size={15} aria-hidden="true" />
            </a>
            <a href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" aria-label="IMC Music Hub on YouTube">
              <Youtube size={15} aria-hidden="true" />
            </a>
            <a href="https://wa.me/918767055580" target="_blank" rel="noopener noreferrer" aria-label="Chat with IMC Music Hub on WhatsApp">
              <MessageCircle size={15} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        © {new Date().getFullYear()} IMC Music Hub. All Rights Reserved.
      </div>
    </footer>
  );
}
