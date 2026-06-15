import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./css/Messaging.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function DirectMessages() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(searchParams.get("user") || "");
  const [threadMessages, setThreadMessages] = useState([]);
  const [otherUser, setOtherUser] = useState(null);
  const [canSend, setCanSend] = useState(true);
  const [sendBlockReason, setSendBlockReason] = useState("");
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);

  const loadConversations = async () => {
    try {
      const { data } = await api.get("/direct-messages/");
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement des conversations impossible"));
    }
  };

  const loadThread = async (targetId) => {
    if (!targetId) return;
    setLoading(true);
    setFeedback("");
    try {
      const { data } = await api.get(`/direct-messages/${targetId}/`);
      setThreadMessages(Array.isArray(data.messages) ? data.messages : []);
      setOtherUser(data.other_user || null);
      setCanSend(data.can_send !== false);
      setSendBlockReason(data.send_block_reason || "");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement de la conversation impossible"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    loadThread(selectedUserId);
  }, [selectedUserId]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadConversations();
      if (selectedUserId) {
        loadThread(selectedUserId);
      }
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [selectedUserId]);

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
  }, [conversations.length, threadMessages.length]);

  const onSend = async (event) => {
    event.preventDefault();
    if (!selectedUserId || !draft.trim()) return;
    try {
      await api.post(`/direct-messages/${selectedUserId}/`, { contenu: draft.trim() });
      setDraft("");
      await Promise.all([loadConversations(), loadThread(selectedUserId)]);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Envoi impossible"));
    }
  };

  const selectedConversation = useMemo(
    () => conversations.find((item) => String(item.other_user?.id || "") === String(selectedUserId || "")),
    [conversations, selectedUserId]
  );

  return (
    <div className="container py-4 messagerie-page messaging-premium">
      {feedback && <div className="alert alert-warning">{feedback}</div>}

      <section className="messaging-hero js-chat-reveal" style={{ "--chat-delay": "20ms" }}>
        <p className="messaging-kicker">SI.TOU.MEN • Relation directe</p>
        <h1>Messages directs entre utilisateurs</h1>
        <p>Discutez avec un guide ou un touriste depuis un canal prive, clair et professionnel.</p>
      </section>

      <div className="chat-layout js-chat-reveal" style={{ "--chat-delay": "90ms" }}>
        <aside className="chat-sidebar js-chat-reveal" style={{ "--chat-delay": "130ms" }}>
          <div className="chat-section-title">Messages directs</div>
          <div className="chat-meta-line">
            <span>{conversations.length} conversation(s)</span>
            <span>{conversations.filter((item) => item.unread).length} non lue(s)</span>
          </div>
          <div className="chat-list">
            {conversations.map((conversation) => {
              const target = conversation.other_user;
              if (!target) return null;
              const isActive = String(target.id) === String(selectedUserId);
              const avatar = resolvePhotoUrl(target.photo_profil);
              const label = `${target.prenom || ""} ${target.nom || ""}`.trim() || "Utilisateur";
              return (
                <button
                  key={String(conversation.conversation_key)}
                  type="button"
                  className={`chat-list-item ${isActive ? "active" : ""}`}
                  onClick={() => setSelectedUserId(String(target.id))}
                >
                  <div className="chat-avatar">
                    {avatar ? <img src={avatar} alt={label} /> : <span>{label.charAt(0).toUpperCase()}</span>}
                  </div>
                  <div className="chat-list-info">
                    <div className="chat-list-name">{label}</div>
                    <div className="chat-list-sub">{conversation.last_message?.contenu || "Nouveau message"}</div>
                  </div>
                  {conversation.unread && <span className="chat-badge">1</span>}
                </button>
              );
            })}
            {conversations.length === 0 && <div className="text-muted">Aucune conversation directe.</div>}
          </div>
        </aside>

        <section className="chat-panel js-chat-reveal" style={{ "--chat-delay": "170ms" }}>
          {!selectedUserId && <div className="chat-empty">Selectionnez un utilisateur pour commencer.</div>}

          {selectedUserId && (
            <>
              <div className="chat-header">
                <div className="chat-header-left">
                  <div className="chat-avatar large">
                    {otherUser?.photo_profil ? (
                      <img src={resolvePhotoUrl(otherUser.photo_profil)} alt="Avatar" />
                    ) : (
                      <span>{`${otherUser?.prenom || ""}`.charAt(0).toUpperCase() || "U"}</span>
                    )}
                  </div>
                  <div>
                    <div className="chat-header-name">
                      {otherUser ? `${otherUser.prenom || ""} ${otherUser.nom || ""}`.trim() : "Conversation"}
                    </div>
                    {selectedConversation?.unread ? <div className="chat-header-sub">Nouveaux messages</div> : null}
                  </div>
                </div>
              </div>

              <div className="chat-body">
                {loading && <div className="chat-empty">Chargement...</div>}
                {!loading && threadMessages.length === 0 && <div className="chat-empty">Aucun message pour le moment.</div>}
                {threadMessages.map((msg, idx) => {
                  const isMine = String(msg.sender_id) === String(user?._id || user?.id);
                  return (
                    <div
                      key={String(msg._id)}
                      className={`chat-row chat-row-animate ${isMine ? "mine" : "theirs"}`}
                      style={{ "--msg-delay": `${Math.min(idx * 55, 360)}ms` }}
                    >
                      <div className={`chat-bubble ${isMine ? "mine" : "theirs"}`}>
                        <div className="chat-text">{msg.contenu}</div>
                        <div className="chat-time">{formatTime(msg.created_at)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form className="chat-input" onSubmit={onSend}>
                <input
                  className="chat-input-field"
                  placeholder={canSend ? "Tapez votre message..." : "Envoi bloque par regle metier"}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={!canSend}
                />
                <button className="chat-send-btn" type="submit" disabled={!canSend || !draft.trim()}>
                  Envoyer ➤
                </button>
              </form>
              {!canSend && sendBlockReason && <div className="text-danger mt-2">{sendBlockReason}</div>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default DirectMessages;
