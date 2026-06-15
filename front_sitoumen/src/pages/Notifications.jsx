import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function formatNotifDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Notifications() {
  const { notificationsAll, markAllNotificationsRead, markNotificationRead } = useAuth();

  return (
    <div className="notifications-page">
      <div className="notifications-header">
        <h2>Notifications</h2>
        {notificationsAll.length > 0 && (
          <button className="btn btn-outline-success" type="button" onClick={markAllNotificationsRead}>
            Tout marquer comme lu
          </button>
        )}
      </div>
      {notificationsAll.length === 0 && (
        <div className="text-muted">Aucune notification pour le moment.</div>
      )}
      <div className="notifications-list">
        {notificationsAll.map((item) => (
          <Link key={item.id} to={item.link} className="notifications-card">
            <div className="notif-card-title">
              <span className={`notif-icon ${item.icon || "default"}`} />
              {item.title}
            </div>
            <div className="notif-card-detail">{item.detail}</div>
            {item.date && <div className="notif-card-date">{formatNotifDate(item.date)}</div>}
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
      </div>
    </div>
  );
}

export default Notifications;
