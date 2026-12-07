// src/components/Navbar.jsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Menu,
  X,
  Home,
  Music,
  Calendar,
  Mic2,
  Users,
  Phone,
  User,
  LogOut,
  Ticket,
} from "lucide-react";
import logo from "../assets/logo.webp";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [user, setUser] = useState({
    full_name: "",
    email: "",
    profile_photo: "",
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  const menuRef = useRef(null);
  const btnRef = useRef(null);

  const BASE = (import.meta.env.VITE_BASE_API_URL || "").replace(/\/+$/, "");

  const toAbsolute = (url) => {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith("/")) return `${BASE}${url}`;
    return `${BASE}/${url}`;
  };

  const getInitials = (name) =>
    (name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "IM";

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 900);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    setSidebarOpen(false);
    setMenuOpen(false);
    setIsAuthenticated(false);
    setIsAdmin(false);
    setUser({ full_name: "", email: "", profile_photo: "" });
    window.dispatchEvent(new Event("authChange"));
    navigate("/login", { replace: true });
  }, [navigate]);

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem("access");
    if (!token) {
      setIsAuthenticated(false);
      setIsAdmin(false);
      return;
    }

    try {
      const res = await fetch(`${BASE}/auth/dj-rest-auth/user/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        handleLogout();
        return;
      }

      const data = await res.json();

      setIsAuthenticated(true);

      const admin =
        data?.role === "admin" ||
        data?.is_superuser === true ||
        data?.is_staff === true;

      setIsAdmin(admin);

      setUser({
        full_name:
          data.full_name ||
          `${data.first_name ?? ""} ${data.last_name ?? ""}`.trim(),
        email: data.email || "",
        profile_photo: data.profile_photo || data.photo || "",
      });
    } catch {
      handleLogout();
    }
  }, [BASE, handleLogout]);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const showPhoto = !!user.profile_photo?.trim();
  const avatarSrc = showPhoto ? toAbsolute(user.profile_photo) : "";

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        !btnRef.current?.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      {/* ==================== NAVBAR ==================== */}
      <nav style={styles.navbar} aria-label="Primary navigation">
        {/* Logo */}
        <div style={styles.logo}>
          <Link to="/" style={styles.logoLink} aria-label="IMC Music Hub Home">
            <img
              src={logo}
              alt=""
              width={40}
              height={40}
              style={styles.logoImg}
              decoding="async"
            />
            <span style={styles.logoText}>IMC</span>
          </Link>
        </div>

        {/* Center navigation (logged-in non-admin users on desktop) */}
        {isAuthenticated && !isAdmin && isDesktop && (
          <div style={styles.centerLinks}>
            {[
              ["Home", "/"],
              ["Services", "/services"],
              ["Studio", "/studio-booking"],
              ["Singer", "/singer"],
              ["Classes", "/classes"],
              ["Events", "/events-booking"],
              ["Contact", "/contact"],
            ].map(([label, path]) => (
              <Link
                key={path}
                to={path}
                style={{
                  ...styles.navItem,
                  ...(isActive(path) ? styles.activeNav : {}),
                }}
              >
                {label}
              </Link>
            ))}
          </div>
        )}

        {/* Right side – auth controls */}
        <div style={styles.right}>
          {isAuthenticated ? (
            <>
              {/* Mobile menu button */}
              {!isDesktop && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  style={styles.mobileMenuBtn}
                  aria-label="Open menu"
                  aria-expanded={sidebarOpen}
                >
                  <Menu size={24} aria-hidden="true" />
                </button>
              )}

              {/* Desktop avatar + dropdown */}
              {isDesktop && (
                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    ref={btnRef}
                    onClick={() => setMenuOpen((prev) => !prev)}
                    style={styles.avatarButton}
                    aria-label="User menu"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <span style={styles.avatarCircle}>
                      {showPhoto ? (
                        <img
                          src={avatarSrc}
                          alt={`${user.full_name || "User"} profile`}
                          width={48}
                          height={48}
                          style={styles.avatarImg}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span style={styles.avatarInitials}>
                          {getInitials(user.full_name)}
                        </span>
                      )}
                    </span>
                    <span style={styles.statusDot} aria-hidden="true" />
                  </button>

                  {menuOpen && (
                    <div ref={menuRef} style={styles.menu} role="menu">
                      <div style={styles.menuHeader}>
                        <strong>{user.full_name || "User"}</strong>
                        <span style={{ fontSize: 12, color: "#475569" }}>
                          {user.email}
                        </span>
                      </div>

                      <div style={styles.menuDivider} />

                      <Link
                        to="/profile"
                        role="menuitem"
                        style={{
                          ...styles.menuItem,
                          ...(isActive("/profile") ? styles.menuActive : {}),
                        }}
                        onClick={() => setMenuOpen(false)}
                      >
                        <User size={16} aria-hidden="true" /> Profile
                      </Link>

                      <Link
                        to="/my-bookings"
                        role="menuitem"
                        style={{
                          ...styles.menuItem,
                          ...(isActive("/my-bookings") ? styles.menuActive : {}),
                        }}
                        onClick={() => setMenuOpen(false)}
                      >
                        <Ticket size={16} aria-hidden="true" /> My Bookings
                      </Link>

                      <div style={styles.menuDivider} />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        style={{ ...styles.menuItem, ...styles.menuDanger }}
                      >
                        <LogOut size={16} aria-hidden="true" /> Logout
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <Link to="/login" style={styles.link}>
                Login
              </Link>
              <Link to="/register" style={styles.registerLink}>
                Register
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* ==================== MOBILE SIDEBAR ==================== */}
      {sidebarOpen && (
        <>
          <div
            style={styles.overlay}
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />

          <aside style={styles.sidebar} aria-label="Mobile navigation">
            <div style={styles.sidebarHeader}>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                style={styles.sidebarClose}
                aria-label="Close menu"
              >
                <X size={24} aria-hidden="true" />
              </button>

              <div style={styles.sidebarProfile}>
                <div style={styles.sidebarAvatar}>
                  {showPhoto ? (
                    <img
                      src={avatarSrc}
                      alt={`${user.full_name || "User"} profile`}
                      width={64}
                      height={64}
                      style={styles.avatarImg}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span style={styles.avatarInitials}>
                      {getInitials(user.full_name)}
                    </span>
                  )}
                </div>
                <div>
                  <p style={styles.sidebarName}>
                    {user.full_name || "Guest"}
                  </p>
                  <p style={styles.sidebarEmail}>
                    {user.email || "Not logged in"}
                  </p>
                </div>
              </div>
            </div>

            <div style={styles.sidebarLinksContainer}>
              <div style={styles.sidebarLinks}>
                {[
                  [Home, "Home", "/"],
                  [Music, "Services", "/services"],
                  [Calendar, "Events", "/events-booking"],
                  [Mic2, "Studio", "/studio-booking"],
                  [Users, "Classes", "/classes"],
                  [Users, "Singer", "/singer"],
                  [Phone, "Contact", "/contact"],
                ].map((item) => {
                  const IconComp = item[0];
                  const label = item[1];
                  const path = item[2];
                  return (
                    <Link
                      key={path}
                      to={path}
                      onClick={() => setSidebarOpen(false)}
                      style={{
                        ...styles.sidebarLink,
                        ...(isActive(path) ? styles.sidebarActive : {}),
                      }}
                    >
                      <IconComp size={18} aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div style={styles.sidebarFooter}>
              {isAuthenticated && (
                <>
                  <Link
                    to="/profile"
                    style={{
                      ...styles.sidebarFooterLink,
                      ...(isActive("/profile") ? styles.sidebarActive : {}),
                    }}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <User size={18} aria-hidden="true" /> Profile
                  </Link>

                  <Link
                    to="/my-bookings"
                    style={{
                      ...styles.sidebarFooterLink,
                      ...(isActive("/my-bookings") ? styles.sidebarActive : {}),
                    }}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Ticket size={18} aria-hidden="true" /> My Bookings
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    style={styles.sidebarLogout}
                  >
                    <LogOut size={18} aria-hidden="true" /> Logout
                  </button>
                </>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
};

/* ==================== STYLES ==================== */
const styles = {
  navbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 24px",
    background: "linear-gradient(90deg, #0A2C56 0%, #B8421B 70%, #D99B16 100%)",
    position: "sticky",
    top: 0,
    zIndex: 1000,
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
  },
  logo: { display: "flex", alignItems: "center" },
  logoLink: {
    display: "flex",
    alignItems: "center",
    textDecoration: "none",
    color: "#fff",
  },
  logoImg: { height: 40, width: 40, marginRight: 12, objectFit: "contain" },
  logoText: { fontSize: "1.6em", fontWeight: 800, letterSpacing: "1px" },

  centerLinks: {
    display: "flex",
    gap: 8,
    background: "rgba(10, 44, 86, 0.72)",
    padding: "8px",
    borderRadius: "999px",
    backdropFilter: "blur(10px)",
  },
  navItem: {
    padding: "8px 18px",
    borderRadius: "999px",
    color: "#fff",
    textDecoration: "none",
    fontWeight: 600,
    fontSize: "15px",
    transition: "all 0.3s",
  },
  activeNav: { background: "#fff", color: "#0A2C56", fontWeight: 700 },

  right: { display: "flex", gap: 16, alignItems: "center" },
  mobileMenuBtn: {
    background: "rgba(10, 44, 86, 0.72)",
    border: "none",
    borderRadius: "8px",
    padding: "6px",
    color: "#fff",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },

  link: {
    color: "#fff",
    textDecoration: "none",
    fontWeight: 600,
    padding: "8px 18px",
    borderRadius: "30px",
    background: "linear-gradient(135deg,#005A8D,#006FA8)",
    transition: "all 0.3s",
  },
  registerLink: {
    color: "#0A2C56",
    padding: "8px 18px",
    borderRadius: "30px",
    background: "linear-gradient(135deg,#FFD23F,#FFB703)",
    textDecoration: "none",
    fontWeight: 700,
    transition: "all 0.3s",
  },

  avatarButton: {
    position: "relative",
    height: 48,
    width: 48,
    borderRadius: "50%",
    border: "none",
    background: "transparent",
    cursor: "pointer",
  },

  avatarCircle: {
    height: "100%",
    width: "100%",
    borderRadius: "50%",
    overflow: "hidden",
    border: "3px solid #fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#5b21b6",
    fontSize: "18px",
    fontWeight: "800",
    color: "#fff",
  },
  avatarImg: { width: "100%", height: "100%", objectFit: "cover" },
  avatarInitials: { color: "#fff", fontWeight: 800 },
  statusDot: {
    position: "absolute",
    right: 2,
    bottom: 2,
    height: 12,
    width: 12,
    borderRadius: "50%",
    background: "#2ecc71",
    border: "2px solid #fff",
  },

  menu: {
    position: "absolute",
    right: 0,
    top: 60,
    background: "#fff",
    borderRadius: 16,
    padding: 12,
    minWidth: 260,
    boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
    zIndex: 100,
  },
  menuHeader: {
    display: "flex",
    flexDirection: "column",
    marginBottom: 10,
    paddingBottom: 10,
    borderBottom: "1px solid #eee",
    color: "#0A2C56",
  },
  menuItem: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "10px 12px",
    textDecoration: "none",
    fontWeight: 600,
    color: "#0A2C56",
    background: "transparent",
    border: "none",
    cursor: "pointer",
    borderRadius: 8,
    width: "100%",
    textAlign: "left",
  },
  menuActive: { background: "#FFF3E0", color: "#B8421B" },
  menuDivider: { height: 1, background: "#eee", margin: "8px 0" },
  menuDanger: { color: "#b42318" },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    zIndex: 1100,
  },
  sidebar: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "320px",
    height: "100%",
    background: "#fff",
    zIndex: 1200,
    display: "flex",
    flexDirection: "column",
    boxShadow: "10px 0 30px rgba(0,0,0,0.2)",
  },
  sidebarClose: {
    position: "absolute",
    top: 20,
    right: 20,
    background: "none",
    border: "none",
    color: "#fff",
    cursor: "pointer",
  },
  sidebarHeader: {
    background: "linear-gradient(135deg, #5b21b6, #9333ea)",
    padding: "30px 24px",
    color: "#fff",
    position: "relative",
    minHeight: "140px",
  },
  sidebarProfile: { display: "flex", alignItems: "center", gap: 16 },
  sidebarAvatar: {
    width: 64,
    height: 64,
    borderRadius: "50%",
    overflow: "hidden",
    border: "4px solid #fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#fff",
    color: "#5b21b6",
    fontSize: "28px",
    fontWeight: "800",
  },
  sidebarName: { fontSize: "20px", fontWeight: "700" },
  sidebarEmail: { fontSize: "14px", opacity: 0.95 },

  sidebarLinksContainer: { flex: 1, overflowY: "auto", padding: "0 24px" },
  sidebarLinks: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: "20px 0",
  },
  sidebarLink: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: "14px 16px",
    borderRadius: "12px",
    textDecoration: "none",
    color: "#1e293b",
    fontWeight: "600",
    fontSize: "16px",
    transition: "all 0.3s",
  },
  sidebarActive: {
    background: "linear-gradient(135deg, #FFD23F, #FF8A3C)",
    color: "#0A2C56",
    fontWeight: "700",
  },

  sidebarFooter: {
    padding: "20px 24px",
    borderTop: "1px solid #eee",
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  sidebarFooterLink: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: "12px 16px",
    borderRadius: "12px",
    textDecoration: "none",
    color: "#0A2C56",
    fontWeight: "600",
  },
  sidebarLogout: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: "12px 16px",
    borderRadius: "12px",
    background: "none",
    border: "none",
    color: "#b42318",
    fontWeight: "700",
    cursor: "pointer",
    width: "100%",
    textAlign: "left",
  },
};

export default Navbar;
