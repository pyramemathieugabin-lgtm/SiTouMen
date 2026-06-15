import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./css/Souvenirs.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function SouvenirPublic() {
  const { id } = useParams();
  const { isAuthenticated, user } = useAuth();
  const [souvenir, setSouvenir] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [toast, setToast] = useState(null);
  const [comment, setComment] = useState("");
  const [commentSort, setCommentSort] = useState("recent");
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/souvenirs/public/${id}/`);
        setSouvenir(data.souvenir || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Souvenir introuvable"));
      }
    };
    load();
  }, [id]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!souvenir) {
    return <div className="container py-5 text-muted">{feedback || "Chargement du souvenir..."}</div>;
  }

  const author = souvenir.author || null;
  const authorId = author?.id || souvenir.touriste_id;
  const authorName = author ? `${author.prenom || ""} ${author.nom || ""}`.trim() : "Touriste";
  const authorPhoto = resolvePhotoUrl(author?.photo_profil);
  const currentUserId = user?._id || user?.id;
  const canOpenDirectMessage = Boolean(authorId && String(authorId) !== String(currentUserId));

  return (
    <div className="container py-5 souvenir-page">
      {toast && (
        <div className="sitoumen-toast toast-animate">
          <div>{toast}</div>
          <button type="button" onClick={() => setToast(null)}>×</button>
        </div>
      )}
      <div className="souvenir-header">
        <div>
          <div className="souvenir-public-author mb-3">
            {authorId ? (
              <Link className="souvenir-public-author-link" to={`/touristes/${authorId}`}>
                <span className="souvenir-public-author-avatar">
                  {authorPhoto ? <img src={authorPhoto} alt={authorName} /> : <span>{authorName.charAt(0).toUpperCase()}</span>}
                </span>
                <span className="souvenir-public-author-name">{authorName || "Touriste"}</span>
              </Link>
            ) : (
              <div className="souvenir-public-author-link">
                <span className="souvenir-public-author-avatar">
                  {authorName.charAt(0).toUpperCase()}
                </span>
                <span className="souvenir-public-author-name">{authorName || "Touriste"}</span>
              </div>
            )}
            {canOpenDirectMessage && (
              <Link className="btn btn-sm btn-success" to={`/messages-directs?user=${authorId}`}>
                Envoyer un message
              </Link>
            )}
          </div>
          <h2>{souvenir.titre}</h2>
          <p className="text-muted">{souvenir.description}</p>
          <div className="souvenir-meta">
            {souvenir.date_souvenir && <span>📅 {souvenir.date_souvenir}</span>}
            {souvenir.lieu && <span>📍 {souvenir.lieu}</span>}
          </div>
          <div className="souvenir-public-actions">
            <button
              className="btn btn-sm btn-outline-success"
              onClick={async () => {
                if (!isAuthenticated) {
                  setToast("Connectez-vous pour aimer.");
                  return;
                }
                try {
                  const { data } = await api.post(`/souvenirs/public/${id}/like/`);
                  setSouvenir(data.souvenir || souvenir);
                } catch (error) {
                  setToast(extractErrorMessage(error, "Impossible d'aimer"));
                }
              }}
            >
              J'aime
            </button>
            <span className="souvenir-like-count">👍 {souvenir.likes_count || 0}</span>
            <span className="souvenir-like-count">💬 {souvenir.comments_count || 0}</span>
          </div>
        </div>
        <Link className="btn btn-outline-secondary" to="/souvenirs-public">
          Retour
        </Link>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <h5 className="mb-0">Commentaires</h5>
            <select
              className="form-select form-select-sm souvenir-select"
              value={commentSort}
              onChange={(event) => setCommentSort(event.target.value)}
            >
              <option value="recent">Plus recent</option>
              <option value="ancien">Plus ancien</option>
            </select>
          </div>
          {!isAuthenticated && <div className="text-muted mb-3">Connectez-vous pour commenter.</div>}
          {isAuthenticated && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (!comment.trim()) return;
                try {
                  const { data } = await api.post(`/souvenirs/public/${id}/comments/`, { contenu: comment });
                  setSouvenir(data.souvenir || souvenir);
                  setComment("");
                } catch (error) {
                  setToast(extractErrorMessage(error, "Envoi impossible"));
                }
              }}
            >
              <div className="d-flex gap-2">
                <input
                  className="form-control"
                  placeholder="Laisser un commentaire..."
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
                <button className="btn btn-success" type="submit">Publier</button>
              </div>
            </form>
          )}
          <div className="souvenir-comment-list mt-3">
            {(souvenir.comments || []).length === 0 && (
              <div className="text-muted">Aucun commentaire pour le moment.</div>
            )}
            {[...(souvenir.comments || [])]
              .sort((a, b) => {
                const dateA = new Date(a.created_at || 0).getTime();
                const dateB = new Date(b.created_at || 0).getTime();
                return commentSort === "recent" ? dateB - dateA : dateA - dateB;
              })
              .map((item) => {
                const isOwner = user && String(item.user_id) === String(user._id || user.id);
                return (
                  <div className="souvenir-comment" key={`${item.user_id}-${item.created_at}`}>
                    <div className="souvenir-comment-header">
                      <div className="souvenir-comment-name">{item.user_name || "Utilisateur"}</div>
                      {isOwner && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setConfirmDelete(item)}
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                    <div className="souvenir-comment-time">
                      {item.created_at ? new Date(item.created_at).toLocaleString("fr-FR") : ""}
                    </div>
                    <div>{item.contenu}</div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      <div className="souvenir-photo-grid">
        {(souvenir.photos || []).map((photo) => (
          <div className="souvenir-photo" key={photo}>
            <img src={resolvePhotoUrl(photo)} alt="Souvenir" />
          </div>
        ))}
      </div>

      {confirmDelete && (
        <div className="sitoumen-modal-backdrop">
          <div className="sitoumen-modal">
            <h5>Supprimer le commentaire</h5>
            <p>Confirmez-vous la suppression de ce commentaire ?</p>
            <div className="modal-actions">
              <button className="btn btn-outline-secondary" onClick={() => setConfirmDelete(null)}>
                Annuler
              </button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  try {
                    const { data } = await api.delete(`/souvenirs/public/${id}/comments/${confirmDelete.id}/`);
                    setSouvenir(data.souvenir || souvenir);
                    setConfirmDelete(null);
                  } catch (error) {
                    setToast(extractErrorMessage(error, "Suppression impossible"));
                  }
                }}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SouvenirPublic;
