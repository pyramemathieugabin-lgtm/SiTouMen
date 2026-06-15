import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiBell, FiHelpCircle, FiMessageCircle } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import "bootstrap/dist/css/bootstrap.min.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function NavigationBar() {
  const {
    isAuthenticated,
    user,
    logout,
    isAdmin,
    isGuide,
    isTouriste,
    unreadMessagesCount,
    notificationCount,
    notifications,
    notificationsAll,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!notifRef.current) return;
      if (!notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showNotifications]);

  const formatNotifDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
  };

  const photoUrl = resolvePhotoUrl(user?.photo_profil);
  const displayName = `${user?.prenom || ""} ${user?.nom || ""}`.trim() || user?.email || "Utilisateur";
  const profilPath = isGuide() ? "/espace-guide" : isTouriste() ? "/profil-touriste" : "/";

  return (
    <nav className="navbar navbar-expand-lg sitoumen-navbar sticky-top">
      <div className="container">
        <Link to="/" className="navbar-brand sitoumen-brand d-flex align-items-center gap-2">
          <img src="/images/site.png" alt="SI.TOU.MEN" />
          <span>SI.TOU.MEN</span>
        </Link>

        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNav">

          <div className="sitoumen-actions d-flex align-items-center gap-3 ms-lg-auto">
            {isAuthenticated && (
              <>
                <Link to="/messages-directs" className="sitoumen-icon-btn has-badge" aria-label="Messages">
                  <FiMessageCircle />
                  {unreadMessagesCount > 0 && (
                    <span className="icon-badge">{unreadMessagesCount}</span>
                  )}
                </Link>
                <button
                  className="sitoumen-icon-btn has-badge"
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setShowNotifications((prev) => !prev)}
                >
                  <FiBell />
                  {notificationCount > 0 && (
                    <span className="icon-badge">{notificationCount}</span>
                  )}
                </button>
                {showNotifications && (
                  <div className="notif-panel" ref={notifRef}>
                    <div className="notif-header">
                      <span>Notifications</span>
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          className="notif-clear"
                          onClick={() => {
                            markAllNotificationsRead();
                            setShowNotifications(false);
                          }}
                        >
                          Tout marquer comme lu
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 && (
                      <div className="notif-empty">Aucune notification pour le moment.</div>
                    )}
                    {notifications.map((item) => (
                      <Link
                        key={item.id}
                        to={item.link}
                        className="notif-item"
                        onClick={() => setShowNotifications(false)}
                      >
                        <div className="notif-title">
                          <span className={`notif-icon ${item.icon || "default"}`} />
                          {item.title}
                        </div>
                        <div className="notif-detail">{item.detail}</div>
                        {item.date && <div className="notif-date">{formatNotifDate(item.date)}</div>}
                        <button
                          type="button"
                          className="notif-read"
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            markNotificationRead(item.id);
                          }}
                        >
                          Marquer comme lu
                        </button>
                      </Link>
                    ))}
                    {notificationsAll.length > notifications.length && (
                      <Link
                        to="/notifications"
                        className="notif-footer"
                        onClick={() => setShowNotifications(false)}
                      >
                        Voir tout
                      </Link>
                    )}
                  </div>
                )}
                <Link to="/apropos" className="sitoumen-icon-btn" aria-label="Aide">
                  <FiHelpCircle />
                </Link>
                

                <div className="dropdown">
                  <button className="sitoumen-profile dropdown-toggle" type="button" data-bs-toggle="dropdown">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Profil" />
                    ) : (
                      <span className="sitoumen-profile-fallback">
                        {(displayName || "U").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="sitoumen-profile-name">{displayName}</span>
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end sitoumen-dropdown">
                    {isAdmin() && <li><Link className="dropdown-item" to="/admin">Administration</Link></li>
                    && <li><hr className="dropdown-divider" /></li>}
                    <li><button className="dropdown-item" onClick={handleLogout}>Deconnexion</button></li>
                  </ul>
                </div>
              </>
            )}

            {!isAuthenticated && (
              <Link className="btn btn-outline-light sitoumen-login-btn" to="/connexion">Connexion</Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

export default NavigationBar;
