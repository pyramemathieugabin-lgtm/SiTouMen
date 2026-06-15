import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";
import "./css/Messaging.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function getInitials(name) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function Messagerie() {
  const { user, visitRequests, fetchMyVisitRequests, messages, fetchMessages, sendMessage } = useAuth();
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [toast, setToast] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    const run = async () => {
      const result = await fetchMyVisitRequests();
      if (!result.success) {
        setFeedback(result.error);
      }
    };
    run();
  }, []);

  useEffect(() => {
    const loadUnread = async () => {
      try {
        const { data } = await api.get("/messages/unread/");
        setUnreadCounts(data.counts || {});
      } catch {
        // ignore
      }
    };
    loadUnread();
  }, [visitRequests]);

  const selectableRequests = useMemo(
    () => visitRequests.filter((r) => r.statut === "acceptee" || r.statut === "en_attente"),
    [visitRequests]
  );

  const filteredRequests = useMemo(() => {
    if (!search.trim()) return selectableRequests;
    const term = search.toLowerCase();
    return selectableRequests.filter((request) => {
      const label = `${request.otherUser?.prenom || ""} ${request.otherUser?.nom || ""} ${request.dateVisite || ""} ${request.statut || ""}`;
      return label.toLowerCase().includes(term);
    });
  }, [search, selectableRequests]);

  const selectedRequest = useMemo(
    () => selectableRequests.find((req) => req.id === selectedRequestId),
    [selectableRequests, selectedRequestId]
  );

  const onSelectRequest = async (requestId) => {
    setSelectedRequestId(requestId);
    if (!requestId) return;
    const result = await fetchMessages(requestId);
    if (!result.success) {
      setFeedback(result.error);
    } else {
      setFeedback("");
      try {
        await api.patch(`/messages/${requestId}/read/`);
        setUnreadCounts((prev) => ({ ...prev, [requestId]: 0 }));
      } catch {
        // ignore
      }
    }
  };

  const onSend = async (e) => {
    e.preventDefault();
    if (!selectedRequestId || (!draft.trim() && !selectedFile)) {
      setFeedback("Choisis une demande et ecris un message.");
      return;
    }

    const result = await sendMessage(selectedRequestId, draft, selectedFile);
    if (!result.success) {
      setFeedback(result.error);
      return;
    }

    setDraft("");
    setSelectedFile(null);
    setPreviewUrl("");
    setFeedback("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    const toastMessage = selectedFile ? "Image envoyee." : "Message envoye.";
    setToast({ message: toastMessage });
    window.setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    const nodes = document.querySelectorAll(".js-chat-reveal");
    if (!nodes.length) return;
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -12% 0px" }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [filteredRequests.length, messages.length]);

  const chatTitle = selectedRequest?.otherUser
    ? `${selectedRequest.otherUser.prenom || ""} ${selectedRequest.otherUser.nom || ""}`.trim()
    : "Conversation";
  const startDate = selectedRequest?.dateVisite ? formatDate(selectedRequest.dateVisite) : "";
  const isOnline = true;

  return (
    <div className="container py-4 messagerie-page messaging-premium">
      {feedback && <div className="alert alert-warning">{feedback}</div>}

      <section className="messaging-hero js-chat-reveal" style={{ "--chat-delay": "20ms" }}>
        <p className="messaging-kicker">SI.TOU.MEN • Echanges securises</p>
        <h1>Messagerie professionnelle entre guides et touristes</h1>
        <p>Centralisez vos conversations, suivez vos demandes et repondez rapidement depuis un espace fluide.</p>
      </section>

      <div className="chat-layout js-chat-reveal" style={{ "--chat-delay": "90ms" }}>
        <aside className="chat-sidebar js-chat-reveal" style={{ "--chat-delay": "130ms" }}>
          <div className="chat-search">
            <input
              className="chat-search-input"
              placeholder="Recherche"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="chat-search-btn" type="button">🔍</button>
          </div>
          <div className="chat-section-title">Conversations recentes</div>
          <div className="chat-meta-line">
            <span>{filteredRequests.length} discussion(s)</span>
            <span>{Object.values(unreadCounts).reduce((sum, count) => sum + Number(count || 0), 0)} non lu(s)</span>
          </div>
          <div className="chat-list">
            {filteredRequests.map((request) => {
              const displayName = request.otherUser
                ? `${request.otherUser.prenom || ""} ${request.otherUser.nom || ""}`.trim()
                : "Utilisateur";
              const initials = getInitials(displayName);
              const isActive = request.id === selectedRequestId;
              const badge = unreadCounts[request.id] || 0;
              const avatarUrl = resolvePhotoUrl(request.otherUser?.photo_profil);
              return (
                <button
                  key={request.id}
                  type="button"
                  className={`chat-list-item ${isActive ? "active" : ""}`}
                  onClick={() => onSelectRequest(request.id)}
                >
                  <div className="chat-avatar">
                    {avatarUrl ? <img src={avatarUrl} alt="Avatar" /> : <span>{initials}</span>}
                  </div>
                  <div className="chat-list-info">
                    <div className="chat-list-name">{displayName}</div>
                    <div className="chat-list-sub">{request.dateVisite || "Date non precisee"}</div>
                  </div>
                  <span className={`chat-tag chat-tag-${request.statut || "en_attente"}`}>{request.statut || "en_attente"}</span>
                  {badge > 0 && <span className="chat-badge">{badge}</span>}
                </button>
              );
            })}
            {filteredRequests.length === 0 && (
              <div className="text-muted">Aucune conversation.</div>
            )}
          </div>
        </aside>

        <section className="chat-panel js-chat-reveal" style={{ "--chat-delay": "170ms" }}>
          <div className="chat-header">
            <div className="chat-header-left">
              <div className="chat-avatar large">
                {selectedRequest?.otherUser?.photo_profil ? (
                  <img src={resolvePhotoUrl(selectedRequest.otherUser.photo_profil)} alt="Avatar" />
                ) : (
                  <span>{getInitials(chatTitle)}</span>
                )}
              </div>
              <div>
                <div className="chat-header-name">{chatTitle}</div>
                {startDate && <div className="chat-header-sub">Debut de la discussion - {startDate}</div>}
              </div>
            </div>
            <div className="chat-header-right">
              <span className={`chat-status ${isOnline ? "online" : "offline"}`}>
                {isOnline ? "En ligne" : "Hors ligne"}
              </span>
            </div>
          </div>

          <div className="chat-body">
            {!messages.length && (
              <div className="chat-empty">Aucun message pour cette demande.</div>
            )}
            {messages.map((msg, idx) => {
              const isMine = msg.sender_id === user?._id || msg.sender_id === user?.id;
              const senderName = msg.sender ? `${msg.sender.prenom || ""} ${msg.sender.nom || ""}`.trim() : "";
              const senderAvatar = resolvePhotoUrl(msg.sender?.photo_profil);
              return (
                <div key={msg.id} className={`chat-row chat-row-animate ${isMine ? "mine" : "theirs"}`} style={{ "--msg-delay": `${Math.min(idx * 55, 360)}ms` }}>
                  {!isMine && (
                    <div className="chat-avatar small">
                      {senderAvatar ? <img src={senderAvatar} alt="Avatar" /> : <span>{getInitials(senderName)}</span>}
                    </div>
                  )}
                  <div className={`chat-bubble ${isMine ? "mine" : "theirs"}`}>
                    {msg.attachment_url && (
                      <img className="chat-image" src={resolvePhotoUrl(msg.attachment_url)} alt="Piece jointe" />
                    )}
                    {msg.contenu && <div className="chat-text">{msg.contenu}</div>}
                    <div className="chat-time">{formatTime(msg.created_at)}</div>
                  </div>
                  {isMine && (
                    <div className="chat-avatar small">
                      {senderAvatar ? <img src={senderAvatar} alt="Avatar" /> : <span>{getInitials(senderName)}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form className="chat-input" onSubmit={onSend}>
            <input
              className="chat-input-field"
              placeholder="Tapez votre message ici..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
            <button type="button" className="chat-icon-btn" onClick={() => fileInputRef.current?.click()}>
              📷
            </button>
            <button type="button" className="chat-icon-btn">📎</button>
            <button className="chat-send-btn" type="submit">Envoyer ➤</button>
          </form>
          {previewUrl && (
            <div className="chat-preview">
              <img src={previewUrl} alt="Apercu" />
              <button
                type="button"
                className="chat-preview-remove"
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                ✕
              </button>
            </div>
          )}
        </section>
      </div>
      {toast && (
        <div className="sitoumen-toast toast-animate">
          <div>{toast.message}</div>
          <button type="button" onClick={() => setToast(null)}>×</button>
        </div>
      )}
    </div>
  );
}

export default Messagerie;
