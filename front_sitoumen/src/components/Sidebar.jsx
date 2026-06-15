import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  FiHome,
  FiUser,
  FiMap,
  FiBookOpen,
  FiImage,
  FiCompass,
  FiGrid,
  FiCalendar,
  FiUsers,
  FiMessageCircle,
  FiStar,
  FiSettings,
  FiBell,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import { useAuth } from "../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");
const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1200;
const MOBILE_CLOSE_ANIM_MS = 240;

const prefetchedRoutes = new Set();
const hoverRouteLoaders = {
  "/": () => import("../pages/Accueil"),
  "/messagerie": () => import("../pages/Messagerie"),
  "/messages-directs": () => import("../pages/DirectMessages"),
  "/notifications": () => import("../pages/Notifications"),
  "/souvenirs": () => import("../pages/Souvenirs"),
  "/recherche-guide": () => import("../pages/RechercheGuide"),
  "/demandes": () => import("../pages/DemandesVisite"),
  "/profil-touriste": () => import("../pages/TouristProfile"),
  "/circuits": () => import("../pages/Circuits"),
  "/sites-touristiques": () => import("../pages/SitesTouristiques"),
  "/espace-guide": () => import("../pages/EspaceGuide"),
  "/admin": () => import("../pages/AdminDashboard"),
};

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function Sidebar() {
  const { isAuthenticated, isTouriste, isGuide, isAdmin, user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [deviceMode, setDeviceMode] = useState("desktop");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileVisible, setMobileVisible] = useState(false);
  const closeTimerRef = useRef(null);
  const sidebarRef = useRef(null);
  const mobileToggleRef = useRef(null);
  const previousFocusRef = useRef(null);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const inGuidePage = location.pathname === "/espace-guide";
  const inAdminPage = location.pathname === "/admin";
  const activeTab = searchParams.get("tab") || "dashboard";

  const displayName = `${user?.prenom || ""} ${user?.nom || ""}`.trim() || "Profil";
  const photoUrl = resolvePhotoUrl(user?.photo_profil);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncMode = () => {
      const width = window.innerWidth;
      if (width <= MOBILE_BREAKPOINT) {
        setDeviceMode("mobile");
        setCollapsed(true);
        return;
      }
      if (width <= TABLET_BREAKPOINT) {
        setDeviceMode("tablet");
        setCollapsed(true);
        return;
      }
      setDeviceMode("desktop");
      try {
        const stored = localStorage.getItem("sidebarCollapsed");
        setCollapsed(stored ? stored === "true" : false);
      } catch {
        setCollapsed(false);
      }
    };

    syncMode();
    window.addEventListener("resize", syncMode);
    return () => window.removeEventListener("resize", syncMode);
  }, []);

  useEffect(() => {
    if (deviceMode !== "mobile") {
      setMobileOpen(false);
      setMobileVisible(false);
      if (typeof document !== "undefined") {
        document.body.style.removeProperty("overflow");
      }
      return;
    }
    if (typeof document !== "undefined") {
      document.body.style.overflow = mobileOpen ? "hidden" : "";
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.removeProperty("overflow");
      }
    };
  }, [deviceMode, mobileOpen]);

  useEffect(() => {
    if (deviceMode === "mobile" && mobileOpen) {
      closeMobileSidebar();
    }
    // We intentionally react only to route changes, not to mobileVisible changes,
    // otherwise opening the menu can trigger an immediate close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, deviceMode]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const isDesktopHover = () => {
    if (typeof window === "undefined") return false;
    if (window.innerWidth <= TABLET_BREAKPOINT) return false;
    return window.matchMedia("(hover: hover)").matches;
  };

  const prefetchRouteOnHover = (path) => {
    if (!isDesktopHover()) return;
    const loader = hoverRouteLoaders[path];
    if (!loader || prefetchedRoutes.has(path)) return;
    prefetchedRoutes.add(path);
    loader().catch(() => {
      prefetchedRoutes.delete(path);
    });
  };

  const openMobileSidebar = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    setMobileVisible(true);
    requestAnimationFrame(() => {
      setMobileOpen(true);
    });
  };

  const closeMobileSidebar = () => {
    if (deviceMode !== "mobile") return;
    setMobileOpen(false);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => setMobileVisible(false), MOBILE_CLOSE_ANIM_MS);
  };

  useEffect(() => {
    if (deviceMode !== "mobile") return;
    if (!mobileVisible) return;
    const panel = sidebarRef.current;
    if (!panel) return;

    const getFocusable = () => {
      const selector = [
        "a[href]",
        "button:not([disabled])",
        "input:not([disabled])",
        "select:not([disabled])",
        "textarea:not([disabled])",
        "[tabindex]:not([tabindex='-1'])",
      ].join(",");
      return Array.from(panel.querySelectorAll(selector)).filter((el) => !el.hasAttribute("disabled"));
    };

    if (mobileOpen) {
      previousFocusRef.current = document.activeElement;
      const focusables = getFocusable();
      (focusables[0] || panel).focus();
    }

    const handleKeydown = (event) => {
      if (!mobileOpen) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileSidebar();
        return;
      }
      if (event.key !== "Tab") return;

      const focusables = getFocusable();
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeydown);
    return () => {
      document.removeEventListener("keydown", handleKeydown);
    };
  }, [deviceMode, mobileOpen, mobileVisible]);

  useEffect(() => {
    if (deviceMode !== "mobile" || mobileVisible) return;
    requestAnimationFrame(() => {
      if (mobileToggleRef.current) {
        mobileToggleRef.current.focus();
      } else if (previousFocusRef.current?.focus) {
        previousFocusRef.current.focus();
      }
    });
  }, [deviceMode, mobileVisible]);

  const toggleCollapsed = () => {
    if (deviceMode === "mobile") {
      if (mobileOpen) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
      return;
    }
    setCollapsed((prev) => {
      const next = !prev;
      try {
        if (typeof window !== "undefined" && deviceMode === "desktop") {
          localStorage.setItem("sidebarCollapsed", String(next));
        }
      } catch {
        // ignore
      }
      return next;
    });
  };

  const showSidebar = isAuthenticated && (isTouriste() || isGuide() || isAdmin());
  if (!showSidebar) return null;

  const isMobile = deviceMode === "mobile";
  const isTablet = deviceMode === "tablet";
  const effectiveCollapsed = !isMobile && collapsed;
  const sidebarClasses = [
    "app-sidebar",
    effectiveCollapsed ? "collapsed" : "",
    isTablet && !effectiveCollapsed ? "tablet-expanded" : "",
    isMobile ? "mobile" : "",
    isMobile && mobileOpen ? "mobile-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (isMobile && !mobileVisible) {
    return (
      <button
        ref={mobileToggleRef}
        type="button"
        className="sidebar-mobile-toggle"
        aria-label="Ouvrir le menu"
        onClick={toggleCollapsed}
      >
        <FiChevronRight />
      </button>
    );
  }

  if (isGuide()) {
    return (
      <>
        {isMobile && (
          <button
            type="button"
            className={`sidebar-mobile-backdrop ${mobileOpen ? "open" : "closing"}`}
            onClick={closeMobileSidebar}
            aria-label="Fermer le menu"
          />
        )}
        <aside ref={sidebarRef} tabIndex={-1} className={sidebarClasses}>
        <button type="button" className="sidebar-toggle" onClick={toggleCollapsed}>
          {effectiveCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
        </button>
        <div className="sidebar-profile">
          {photoUrl ? <img src={photoUrl} alt="Profil" /> : <div className="sidebar-avatar">{displayName[0]}</div>}
          <div>
            <div className="sidebar-name">{displayName}</div>
            <div className="sidebar-role">Guide</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          <NavLink
            to="/"
            className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/")}
          >
            <FiHome />
            <span className="sidebar-label">Accueil</span>
          </NavLink>
          <Link
            to="/espace-guide?tab=profil"
            className={`sidebar-item ${inGuidePage && activeTab === "profil" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiUser />
            <span className="sidebar-label">Profil</span>
          </Link>
          <NavLink
            to="/messagerie"
            className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/messagerie")}
          >
            <FiMessageCircle />
            <span className="sidebar-label">Messagerie</span>
          </NavLink>
          <NavLink
            to="/messages-directs"
            className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/messages-directs")}
          >
            <FiMessageCircle />
            <span className="sidebar-label">Messages directs</span>
          </NavLink>
          <NavLink
            to="/notifications"
            className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/notifications")}
          >
            <FiBell />
            <span className="sidebar-label">Notifications</span>
          </NavLink>
          <Link
            to="/espace-guide?tab=sites-touristiques"
            className={`sidebar-item ${inGuidePage && activeTab === "sites-touristiques" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiMap />
            <span className="sidebar-label">Site touristique</span>
          </Link>
          <Link
            to="/espace-guide?tab=circuits"
            className={`sidebar-item ${inGuidePage && activeTab === "circuits" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiCompass />
            <span className="sidebar-label">Circuits</span>
          </Link>
          <Link
            to="/espace-guide?tab=dashboard"
            className={`sidebar-item ${inGuidePage && activeTab === "dashboard" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiGrid />
            <span className="sidebar-label">Tableau de bord</span>
          </Link>
          <Link to="/espace-guide?tab=visites" className={`sidebar-item ${inGuidePage && activeTab === "visites" ? "active" : ""}`} onClick={closeMobileSidebar}>
            <FiMap />
            <span className="sidebar-label">Mes visites</span>
          </Link>
          <Link
            to="/espace-guide?tab=reservations"
            className={`sidebar-item ${inGuidePage && activeTab === "reservations" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiBookOpen />
            <span className="sidebar-label">Reservations</span>
          </Link>
          <Link to="/espace-guide?tab=calendrier" className={`sidebar-item ${inGuidePage && activeTab === "calendrier" ? "active" : ""}`} onClick={closeMobileSidebar}>
            <FiCalendar />
            <span className="sidebar-label">Calendrier</span>
          </Link>
          <Link
            to="/espace-guide?tab=clients"
            className={`sidebar-item ${inGuidePage && activeTab === "clients" ? "active" : ""}`}
            onClick={closeMobileSidebar}
            onMouseEnter={() => prefetchRouteOnHover("/espace-guide")}
          >
            <FiUsers />
            <span className="sidebar-label">Clients</span>
          </Link>
          <Link to="/espace-guide?tab=avis" className={`sidebar-item ${inGuidePage && activeTab === "avis" ? "active" : ""}`} onClick={closeMobileSidebar}>
            <FiStar />
            <span className="sidebar-label">Avis</span>
          </Link>
          <Link to="/espace-guide?tab=parametres" className={`sidebar-item ${inGuidePage && activeTab === "parametres" ? "active" : ""}`} onClick={closeMobileSidebar}>
            <FiSettings />
            <span className="sidebar-label">Parametres</span>
          </Link>
        </nav>
        </aside>
      </>
    );
  }

  if (isAdmin()) {
    return (
      <>
        {isMobile && (
          <button
            type="button"
            className={`sidebar-mobile-backdrop ${mobileOpen ? "open" : "closing"}`}
            onClick={closeMobileSidebar}
            aria-label="Fermer le menu"
          />
        )}
        <aside ref={sidebarRef} tabIndex={-1} className={sidebarClasses}>
          <button type="button" className="sidebar-toggle" onClick={toggleCollapsed}>
            {effectiveCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
          <div className="sidebar-profile">
            {photoUrl ? <img src={photoUrl} alt="Profil" /> : <div className="sidebar-avatar">{displayName[0]}</div>}
            <div>
              <div className="sidebar-name">{displayName}</div>
              <div className="sidebar-role">Admin</div>
            </div>
          </div>
          <nav className="sidebar-nav">
            <Link
              to="/admin?tab=dashboard"
              className={`sidebar-item ${inAdminPage && activeTab === "dashboard" ? "active" : ""}`}
              onClick={closeMobileSidebar}
              onMouseEnter={() => prefetchRouteOnHover("/admin")}
            >
              <FiGrid />
              <span className="sidebar-label">Tableau de bord</span>
            </Link>
            <Link
              to="/admin?tab=guides"
              className={`sidebar-item ${inAdminPage && activeTab === "guides" ? "active" : ""}`}
              onClick={closeMobileSidebar}
              onMouseEnter={() => prefetchRouteOnHover("/admin")}
            >
              <FiUsers />
              <span className="sidebar-label">Gestion des guides</span>
            </Link>
            <Link
              to="/admin?tab=sites-touristiques"
              className={`sidebar-item ${inAdminPage && activeTab === "sites-touristiques" ? "active" : ""}`}
              onClick={closeMobileSidebar}
              onMouseEnter={() => prefetchRouteOnHover("/admin")}
            >
              <FiMap />
              <span className="sidebar-label">Gestion des sites touristiques</span>
            </Link>
            <Link
              to="/admin?tab=parametres"
              className={`sidebar-item ${inAdminPage && activeTab === "parametres" ? "active" : ""}`}
              onClick={closeMobileSidebar}
              onMouseEnter={() => prefetchRouteOnHover("/admin")}
            >
              <FiSettings />
              <span className="sidebar-label">Parametre</span>
            </Link>
          </nav>
        </aside>
      </>
    );
  }

  return (
    <>
      {isMobile && (
        <button
          type="button"
          className={`sidebar-mobile-backdrop ${mobileOpen ? "open" : "closing"}`}
          onClick={closeMobileSidebar}
          aria-label="Fermer le menu"
        />
      )}
      <aside ref={sidebarRef} tabIndex={-1} className={sidebarClasses}>
      <button type="button" className="sidebar-toggle" onClick={toggleCollapsed}>
        {effectiveCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
      </button>
      <div className="sidebar-profile">
        {photoUrl ? <img src={photoUrl} alt="Profil" /> : <div className="sidebar-avatar">{displayName[0]}</div>}
        <div>
          <div className="sidebar-name">{displayName}</div>
          <div className="sidebar-role">Touriste</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        <NavLink
          to="/"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/")}
        >
          <FiHome />
          <span className="sidebar-label">Accueil</span>
        </NavLink>
        <NavLink
          to="/profil-touriste"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/profil-touriste")}
        >
          <FiUser />
          <span className="sidebar-label">Mon profil</span>
        </NavLink>
        <NavLink
          to="/demandes"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/demandes")}
        >
          <FiMap />
          <span className="sidebar-label">Mes voyages</span>
        </NavLink>
        <NavLink
          to="/souvenirs"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/souvenirs")}
        >
          <FiImage />
          <span className="sidebar-label">Album de souvenir</span>
        </NavLink>
        <NavLink
          to="/recherche-guide"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/recherche-guide")}
        >
          <FiUsers />
          <span className="sidebar-label">Guide</span>
        </NavLink>
        <NavLink
          to="/circuits"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/circuits")}
        >
          <FiBookOpen />
          <span className="sidebar-label">Circuits</span>
        </NavLink>
        <NavLink
          to="/sites-touristiques"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/sites-touristiques")}
        >
          <FiCompass />
          <span className="sidebar-label">Site Touristique</span>
        </NavLink>
        <NavLink
          to="/messages-directs"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/messages-directs")}
        >
          <FiMessageCircle />
          <span className="sidebar-label">Messages</span>
        </NavLink>
        <NavLink
          to="/notifications"
          className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          onClick={closeMobileSidebar}
          onMouseEnter={() => prefetchRouteOnHover("/notifications")}
        >
          <FiBell />
          <span className="sidebar-label">Notifications</span>
        </NavLink>
      </nav>
      </aside>
    </>
  );
}

export default Sidebar;
