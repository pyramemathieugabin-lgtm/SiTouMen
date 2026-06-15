import React, { useEffect, useMemo, useRef, useState } from "react";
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

function Souvenirs() {
  const { user } = useAuth();
  const [souvenirs, setSouvenirs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [souvenirDate, setSouvenirDate] = useState("");
  const [souvenirLieu, setSouvenirLieu] = useState("");
  const [visibilite, setVisibilite] = useState("prive");
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editLieu, setEditLieu] = useState("");
  const [editVisibilite, setEditVisibilite] = useState("prive");
  const [toast, setToast] = useState(null);
  const [selectedGallery, setSelectedGallery] = useState({ photos: [], index: -1 });
  const [selectedPost, setSelectedPost] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, originX: 0, originY: 0 });
  const mediaRef = useRef(null);

  const clampOffset = (offset, zoom, el) => {
    if (!el || zoom <= 1) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const extraX = (rect.width * zoom - rect.width) / 2;
    const extraY = (rect.height * zoom - rect.height) / 2;
    return {
      x: Math.max(-extraX, Math.min(extraX, offset.x)),
      y: Math.max(-extraY, Math.min(extraY, offset.y)),
    };
  };

  const loadSouvenirs = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/tourists/me/souvenirs/");
      setSouvenirs(data.souvenirs || []);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement des souvenirs impossible"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSouvenirs();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (selectedGallery.index < 0) return;
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setSelectedGallery({ photos: [], index: -1 });
      }
      if (event.key === "ArrowLeft") {
        setSelectedGallery((prev) => ({
          ...prev,
          index: prev.index > 0 ? prev.index - 1 : prev.photos.length - 1,
        }));
      }
      if (event.key === "ArrowRight") {
        setSelectedGallery((prev) => ({
          ...prev,
          index: prev.index < prev.photos.length - 1 ? prev.index + 1 : 0,
        }));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedGallery.index, selectedGallery.photos.length]);

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!title.trim() || !description.trim()) {
      setFeedback("Veuillez renseigner un titre et une description.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post("/tourists/me/souvenirs/", {
        titre: title,
        description,
        date_souvenir: souvenirDate,
        lieu: souvenirLieu,
        visibilite,
      });
      const souvenir = data.souvenir;
      if (souvenir && files.length > 0) {
        await Promise.all(
          files.map((file) => {
            const payload = new FormData();
            payload.append("photo", file);
            return api.post(`/tourists/me/souvenirs/${souvenir._id}/photos/`, payload, {
              headers: { "Content-Type": "multipart/form-data" },
            });
          })
        );
      }
      setTitle("");
      setDescription("");
      setSouvenirDate("");
      setSouvenirLieu("");
      setVisibilite("prive");
      setFiles([]);
      setShowCreateForm(false);
      await loadSouvenirs();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Enregistrement du souvenir impossible"));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (souvenir) => {
    setEditingId(souvenir._id);
    setEditTitle(souvenir.titre || "");
    setEditDescription(souvenir.description || "");
    setEditDate(souvenir.date_souvenir || "");
    setEditLieu(souvenir.lieu || "");
    setEditVisibilite(souvenir.visibilite || "prive");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
    setEditDescription("");
    setEditDate("");
    setEditLieu("");
    setEditVisibilite("prive");
  };

  const saveEdit = async (souvenirId) => {
    try {
      await api.patch(`/tourists/me/souvenirs/${souvenirId}/`, {
        titre: editTitle,
        description: editDescription,
        date_souvenir: editDate,
        lieu: editLieu,
        visibilite: editVisibilite,
      });
      cancelEdit();
      await loadSouvenirs();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour impossible"));
    }
  };

  const handleDelete = async (souvenirId) => {
    try {
      await api.delete(`/tourists/me/souvenirs/${souvenirId}/`);
      await loadSouvenirs();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression impossible"));
    }
  };

  const handleAddPhotos = async (souvenirId, uploadFiles) => {
    if (!uploadFiles || uploadFiles.length === 0) return;
    try {
      await Promise.all(
        Array.from(uploadFiles).map((file) => {
          const payload = new FormData();
          payload.append("photo", file);
          return api.post(`/tourists/me/souvenirs/${souvenirId}/photos/`, payload, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        })
      );
      await loadSouvenirs();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Ajout de photos impossible"));
    }
  };

  const handleDeletePhoto = async (souvenirId, photoUrl) => {
    try {
      await api.delete(`/tourists/me/souvenirs/${souvenirId}/photos/`, {
        data: { photo_url: photoUrl },
      });
      await loadSouvenirs();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression de photo impossible"));
    }
  };

  const souvenirsCount = useMemo(() => souvenirs.length, [souvenirs]);
  const publicCount = useMemo(
    () => souvenirs.filter((souvenir) => souvenir.visibilite === "public").length,
    [souvenirs]
  );
  const privateCount = souvenirsCount - publicCount;
  const photosCount = useMemo(
    () =>
      souvenirs.reduce((total, souvenir) => total + (Array.isArray(souvenir.photos) ? souvenir.photos.length : 0), 0),
    [souvenirs]
  );
  const shareLink = (souvenirId) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/souvenirs-public/${souvenirId}`;
  };
  const displayName = `${user?.prenom || ""} ${user?.nom || ""}`.trim() || "Touriste";
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const avatarUrl = resolvePhotoUrl(user?.photo_profil);

  const toggleVisibility = async (souvenir) => {
    try {
      const { data } = await api.patch(`/tourists/me/souvenirs/${souvenir._id}/visibility/`);
      const updated = data.souvenir;
      setSouvenirs((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour impossible"));
    }
  };

  const toggleLikePreview = async (souvenir) => {
    try {
      const { data } = await api.post(`/souvenirs/public/${souvenir._id}/like/`);
      if (data.souvenir) {
        setSouvenirs((prev) => prev.map((item) => (item._id === data.souvenir._id ? data.souvenir : item)));
      }
    } catch (error) {
      setToast(extractErrorMessage(error, "Impossible d'aimer"));
    }
  };

  useEffect(() => {
    const nodes = document.querySelectorAll(".souvenir-reveal");
    if (!nodes.length) return;

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -12% 0px",
      }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [souvenirs, showCreateForm, loading]);

  return (
    <div className="container py-4 souvenir-page souvenir-page-v2">

      <section className="souvenir-hero-v2 souvenir-reveal" style={{ "--delay": "40ms" }}>
        <div className="souvenir-hero-glow souvenir-hero-glow-a" />
        <div className="souvenir-hero-glow souvenir-hero-glow-b" />
        <div className="souvenir-hero-content">
          <p className="souvenir-kicker">SI.TOU.MEN • Journal de voyage</p>
          <h2>Transformez vos moments en souvenirs memorables</h2>
          <p className="text-muted mb-0">
            Publiez vos experiences, racontez votre aventure et inspirez les prochains touristes du Menabe.
          </p>
        </div>
        <div className="souvenir-hero-stats">
          <article>
            <strong>{souvenirsCount}</strong>
            <span>publications</span>
          </article>
          <article>
            <strong>{photosCount}</strong>
            <span>photos partagees</span>
          </article>
          <article>
            <strong>{publicCount}</strong>
            <span>souvenirs publics</span>
          </article>
          <article>
            <strong>{privateCount}</strong>
            <span>souvenirs prives</span>
          </article>
        </div>
      </section>

      <div className="souvenir-header souvenir-reveal" style={{ "--delay": "70ms" }}>
        <div>
          <h3 className="mb-1">Mon album</h3>
          <p className="text-muted mb-0">Gerez vos publications et votre visibilite en un seul espace.</p>
        </div>
        <div className="souvenir-create-toggle mb-4 souvenir-reveal" style={{ "--delay": "18ms" }}>
          <button
            type="button"
            className={`btn ${showCreateForm ? "btn-outline-secondary" : "btn-success"} souvenir-create-btn`}
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? "Fermer le formulaire" : "Nouvelle publication"}
          </button>
        </div>
      </div>

      {feedback && <div className="alert alert-info">{feedback}</div>}
      {toast && (
        <div className="sitoumen-toast toast-animate">
          <div>{toast}</div>
          <button type="button" onClick={() => setToast(null)}>×</button>
        </div>
      )}
      {loading && <div className="text-muted">Chargement des souvenirs...</div>}
      {!loading && souvenirs.length === 0 && (
        <div className="souvenir-empty-state souvenir-reveal" style={{ "--delay": "130ms" }}>
          <h5>Aucune publication pour le moment</h5>
          <p>Commencez votre album en ajoutant votre premier souvenir de voyage.</p>
        </div>
      )}

      <div className="row g-4">
        {souvenirs.map((souvenir, index) => {
          const photos = souvenir.photos || [];
          const isEditing = editingId === souvenir._id;
          const createdAt = souvenir.created_at ? new Date(souvenir.created_at) : null;
          const createdLabel = createdAt && !Number.isNaN(createdAt.getTime())
            ? createdAt.toLocaleString("fr-FR")
            : "";
          return (
            <div
              className="col-12 col-lg-6 souvenir-reveal"
              style={{ "--delay": `${140 + index * 45}ms` }}
              key={souvenir._id}
            >
              <div className="card souvenir-card souvenir-post">
                <div className="card-body">
                  {isEditing ? (
                    <div className="souvenir-edit">
                      <input
                        className="form-control mb-2"
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                      />
                      <div className="row g-2 mb-2">
                        <div className="col-md-4">
                          <input
                            type="date"
                            className="form-control"
                            value={editDate}
                            onChange={(event) => setEditDate(event.target.value)}
                          />
                        </div>
                        <div className="col-md-4">
                          <input
                            className="form-control"
                            value={editLieu}
                            onChange={(event) => setEditLieu(event.target.value)}
                            placeholder="Lieu"
                          />
                        </div>
                        <div className="col-md-4">
                          <select
                            className="form-select"
                            value={editVisibilite}
                            onChange={(event) => setEditVisibilite(event.target.value)}
                          >
                            <option value="prive">Prive</option>
                            <option value="public">Public</option>
                          </select>
                        </div>
                      </div>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={editDescription}
                        onChange={(event) => setEditDescription(event.target.value)}
                      />
                      <div className="d-flex gap-2 mt-3">
                        <button type="button" className="btn btn-outline-secondary" onClick={cancelEdit}>
                          Annuler
                        </button>
                        <button type="button" className="btn btn-primary" onClick={() => saveEdit(souvenir._id)}>
                          Enregistrer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="souvenir-post-header">
                        <div className="souvenir-author">
                          <div className="souvenir-avatar">
                            {avatarUrl ? <img src={avatarUrl} alt={displayName} /> : <span>{avatarLetter}</span>}
                          </div>
                          <div>
                            <div className="souvenir-author-name">{displayName}</div>
                            <div className="souvenir-author-meta">
                              {createdLabel && <span>{createdLabel}</span>}
                              <span className={`souvenir-visibility ${souvenir.visibilite === "public" ? "public" : "prive"}`}>
                                {souvenir.visibilite === "public" ? "Public" : "Prive"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="souvenir-actions">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => toggleVisibility(souvenir)}
                          >
                            {souvenir.visibilite === "public" ? "Passer prive" : "Passer public"}
                          </button>
                          <button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(souvenir)}>
                            Modifier
                          </button>
                          <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(souvenir._id)}>
                            Supprimer
                          </button>
                        </div>
                      </div>

                      <div className="souvenir-post-body">
                        <h5 className="mb-2">{souvenir.titre}</h5>
                        <p className="text-muted mb-2">{souvenir.description}</p>
                        <div className="souvenir-meta">
                          {souvenir.date_souvenir && <span>📅 {souvenir.date_souvenir}</span>}
                          {souvenir.lieu && <span>📍 {souvenir.lieu}</span>}
                        </div>
                      </div>
                      <div className="souvenir-photo-grid">
                        {photos.length === 0 && <div className="text-muted">Aucune photo pour ce souvenir.</div>}
                        {photos.map((photo, index) => {
                          const remaining = photos.length - 4;
                          const showOverlay = photos.length > 4 && index === 3;
                          const hidden = photos.length > 4 && index > 3;
                          if (hidden) return null;
                          return (
                          <div className="souvenir-photo" key={photo}>
                            <button
                              type="button"
                              className="souvenir-photo-btn"
                              onClick={() => {
                                setZoomLevel(1);
                                setPanOffset({ x: 0, y: 0 });
                                setSelectedPost({ souvenir, index });
                              }}
                            >
                              <img src={resolvePhotoUrl(photo)} alt="Souvenir" />
                              {showOverlay && (
                                <div className="souvenir-photo-overlay">
                                  +{remaining}
                                </div>
                              )}
                            </button>
                            <button
                              type="button"
                              className="souvenir-photo-remove"
                              onClick={() => handleDeletePhoto(souvenir._id, photo)}
                            >
                              ×
                            </button>
                          </div>
                        )})}
                      </div>
                      <div className="souvenir-post-footer">
                        <div className="souvenir-post-stats">
                          <span>👍 {souvenir.likes_count || 0}</span>
                          <span>💬 {souvenir.comments_count || 0}</span>
                        </div>
                        <div className="souvenir-post-actions">
                          <button
                            className="btn btn-sm btn-outline-success"
                            onClick={() => toggleLikePreview(souvenir)}
                          >
                            J'aime
                          </button>
                          <button
                            className="btn btn-sm btn-outline-success"
                            onClick={() => {
                              if (souvenir.visibilite !== "public") {
                                setToast("Passez ce souvenir en public pour le partager.");
                                return;
                              }
                              navigator.clipboard.writeText(shareLink(souvenir._id));
                              setToast("Lien de partage copie.");
                            }}
                          >
                            Partager
                          </button>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => {
                              if (souvenir.visibilite !== "public") {
                                setToast("Passez ce souvenir en public pour voir les commentaires.");
                                return;
                              }
                              window.open(`/souvenirs-public/${souvenir._id}`, "_blank", "noopener,noreferrer");
                            }}
                          >
                            Voir les commentaires
                          </button>
                        </div>
                      </div>

                      <div
                        className={`souvenir-faux-comment ${souvenir.visibilite === "public" ? "clickable" : ""}`}
                        role={souvenir.visibilite === "public" ? "button" : undefined}
                        tabIndex={souvenir.visibilite === "public" ? 0 : -1}
                        onClick={() => {
                          if (souvenir.visibilite !== "public") return;
                          window.open(`/souvenirs-public/${souvenir._id}`, "_blank", "noopener,noreferrer");
                        }}
                        onKeyDown={(event) => {
                          if (souvenir.visibilite !== "public") return;
                          if (event.key === "Enter") {
                            window.open(`/souvenirs-public/${souvenir._id}`, "_blank", "noopener,noreferrer");
                          }
                        }}
                      >
                        <div className="souvenir-faux-avatar">
                          {avatarUrl ? <img src={avatarUrl} alt={displayName} /> : <span>{avatarLetter}</span>}
                        </div>
                        <input
                          className="form-control"
                          placeholder="Ecrire un commentaire..."
                          readOnly
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })} 
      </div>

      {selectedGallery.index >= 0 && (
        <div className="sitoumen-modal-backdrop" onClick={() => setSelectedGallery({ photos: [], index: -1 })}>
          <div className="gallery-modal" onClick={(event) => event.stopPropagation()}>
            <div className="gallery-counter">
              {selectedGallery.index + 1}/{selectedGallery.photos.length}
            </div>
            <img
              className="gallery-image"
              src={resolvePhotoUrl(selectedGallery.photos[selectedGallery.index])}
              alt="Souvenir"
            />
            <button type="button" className="gallery-close" onClick={() => setSelectedGallery({ photos: [], index: -1 })}>
              ×
            </button>
            <button
              type="button"
              className="gallery-nav prev"
              onClick={() => setSelectedGallery((prev) => ({
                ...prev,
                index: prev.index > 0 ? prev.index - 1 : prev.photos.length - 1,
              }))}
            >
              ‹
            </button>
            <button
              type="button"
              className="gallery-nav next"
              onClick={() => setSelectedGallery((prev) => ({
                ...prev,
                index: prev.index < prev.photos.length - 1 ? prev.index + 1 : 0,
              }))}
            >
              ›
            </button>
          </div>
        </div>
      )}

      {selectedPost && (
        <div className="sitoumen-modal-backdrop" onClick={() => setSelectedPost(null)}>
          <div className="souvenir-post-modal" onClick={(event) => event.stopPropagation()}>
            <div className="souvenir-post-media">
              <img
                ref={mediaRef}
                src={resolvePhotoUrl((selectedPost.souvenir.photos || [])[selectedPost.index])}
                alt="Souvenir"
                className="souvenir-media-cover"
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
                  cursor: zoomLevel > 1 ? (isPanning ? "grabbing" : "grab") : "default",
                }}
                onMouseDown={(event) => {
                  if (zoomLevel <= 1) return;
                  event.preventDefault();
                  setIsPanning(true);
                  panStartRef.current = {
                    x: event.clientX,
                    y: event.clientY,
                    originX: panOffset.x,
                    originY: panOffset.y,
                  };
                }}
                onMouseMove={(event) => {
                  if (!isPanning) return;
                  const dx = event.clientX - panStartRef.current.x;
                  const dy = event.clientY - panStartRef.current.y;
                  const next = {
                    x: panStartRef.current.originX + dx,
                    y: panStartRef.current.originY + dy,
                  };
                  setPanOffset(clampOffset(next, zoomLevel, mediaRef.current));
                }}
                onMouseUp={() => setIsPanning(false)}
                onMouseLeave={() => setIsPanning(false)}
              />
              <button
                type="button"
                className="gallery-close souvenir-close"
                onClick={() => setSelectedPost(null)}
              >
                ×
              </button>
              <div className="souvenir-zoom-controls">
                <button
                  type="button"
                  className="souvenir-zoom-btn"
                  onClick={() => {
                    setZoomLevel((prev) => {
                      const next = Math.max(1, Number((prev - 0.2).toFixed(2)));
                      if (next === 1) {
                        setPanOffset({ x: 0, y: 0 });
                      } else {
                        setPanOffset((offset) => clampOffset(offset, next, mediaRef.current));
                      }
                      return next;
                    });
                  }}
                >
                  −
                </button>
                <button
                  type="button"
                  className="souvenir-zoom-btn"
                  onClick={() => {
                    setZoomLevel((prev) => {
                      const next = Math.min(3, Number((prev + 0.2).toFixed(2)));
                      setPanOffset((offset) => clampOffset(offset, next, mediaRef.current));
                      return next;
                    });
                  }}
                >
                  +
                </button>
                <div className="souvenir-zoom-label">{Math.round(zoomLevel * 100)}%</div>
              </div>
              <button
                type="button"
                className="gallery-nav prev"
                onClick={() => setSelectedPost((prev) => ({
                  ...prev,
                  index: prev.index > 0 ? prev.index - 1 : (prev.souvenir.photos || []).length - 1,
                }))}
              >
                ‹
              </button>
              <button
                type="button"
                className="gallery-nav next"
                onClick={() => setSelectedPost((prev) => ({
                  ...prev,
                  index: prev.index < (prev.souvenir.photos || []).length - 1 ? prev.index + 1 : 0,
                }))}
              >
                ›
              </button>
            </div>
            <div className="souvenir-post-panel">
              <div className="souvenir-post-panel-header">
                <div className="souvenir-author">
                  <div className="souvenir-avatar">
                    {avatarUrl ? <img src={avatarUrl} alt={displayName} /> : <span>{avatarLetter}</span>}
                  </div>
                  <div>
                    <div className="souvenir-author-name">{displayName}</div>
                    <div className="souvenir-author-meta">
                      {selectedPost.souvenir.created_at ? new Date(selectedPost.souvenir.created_at).toLocaleString("fr-FR") : ""}
                      <span className={`souvenir-visibility ${selectedPost.souvenir.visibilite === "public" ? "public" : "prive"}`}>
                        {selectedPost.souvenir.visibilite === "public" ? "Public" : "Prive"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="souvenir-post-panel-body">
                <h5>{selectedPost.souvenir.titre}</h5>
                <p className="text-muted">{selectedPost.souvenir.description}</p>
                <div className="souvenir-meta">
                  {selectedPost.souvenir.date_souvenir && <span>📅 {selectedPost.souvenir.date_souvenir}</span>}
                  {selectedPost.souvenir.lieu && <span>📍 {selectedPost.souvenir.lieu}</span>}
                </div>
              </div>
              <div className="souvenir-post-panel-footer">
                <div className="souvenir-post-stats">
                  <span>👍 {selectedPost.souvenir.likes_count || 0}</span>
                  <span>💬 {selectedPost.souvenir.comments_count || 0}</span>
                </div>
                <div className="souvenir-post-actions">
                  <button
                    className="btn btn-sm btn-outline-success"
                    onClick={() => toggleLikePreview(selectedPost.souvenir)}
                  >
                    J'aime
                  </button>
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => {
                      if (selectedPost.souvenir.visibilite !== "public") {
                        setToast("Passez ce souvenir en public pour voir les commentaires.");
                        return;
                      }
                      window.open(`/souvenirs-public/${selectedPost.souvenir._id}`, "_blank", "noopener,noreferrer");
                    }}
                  >
                    Voir les commentaires
                  </button>
                </div>
                <div className="souvenir-faux-comment">
                  <div className="souvenir-faux-avatar">
                    {avatarUrl ? <img src={avatarUrl} alt={displayName} /> : <span>{avatarLetter}</span>}
                  </div>
                  <input className="form-control" placeholder="Ecrire un commentaire..." readOnly />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateForm && (
        <div
          className="sitoumen-modal-backdrop"
          onClick={() => {
            if (!saving) setShowCreateForm(false);
          }}
        >
          <div className="sitoumen-modal souvenir-create-modal" onClick={(event) => event.stopPropagation()}>
            <h5 className="mb-3">Nouvelle publication</h5>
            <form className="row g-3" onSubmit={handleCreate}>
              <div className="col-md-6">
                <label className="form-label">Titre</label>
                <input
                  className="form-control"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ex: Découverte du parc national"
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Photos</label>
                <input
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/*"
                  onChange={(event) => setFiles(Array.from(event.target.files || []))}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label">Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={souvenirDate}
                  onChange={(event) => setSouvenirDate(event.target.value)}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label">Lieu</label>
                <input
                  className="form-control"
                  value={souvenirLieu}
                  onChange={(event) => setSouvenirLieu(event.target.value)}
                  placeholder="Ex: Antananarivo"
                />
              </div>
              <div className="col-md-4">
                <label className="form-label">Visibilite</label>
                <select
                  className="form-select"
                  value={visibilite}
                  onChange={(event) => setVisibilite(event.target.value)}
                >
                  <option value="prive">Prive</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="col-12">
                <label className="form-label">Histoire / description</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Racontez votre aventure..."
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowCreateForm(false)}
                  disabled={saving}
                >
                  Annuler
                </button>
                <button className="btn btn-success" disabled={saving}>
                  {saving ? "Publication..." : "Publier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Souvenirs;
