import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function SiteTouristiqueDetail() {
  const { isTouriste } = useAuth();
  const { id } = useParams();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [previewImage, setPreviewImage] = useState("");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [visitDate, setVisitDate] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitEndDate, setVisitEndDate] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!id) return;
      setLoading(true);
      setFeedback("");
      try {
        const { data } = await api.get(`/sites-touristiques/public/${id}/`);
        setSite(data.site_touristique || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement du site touristique impossible"));
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [id]);

  useEffect(() => {
    if (!visitDate || !visitDuration) {
      setVisitEndDate("");
      return;
    }
    const value = Number(visitDuration);
    if (Number.isNaN(value) || value < 1) {
      setVisitEndDate("");
      return;
    }
    const start = new Date(`${visitDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) {
      setVisitEndDate("");
      return;
    }
    start.setDate(start.getDate() + value);
    setVisitEndDate(start.toISOString().slice(0, 10));
  }, [visitDate, visitDuration]);

  const openReservationModal = () => {
    if (!site?.guide_id) {
      setFeedback("Guide indisponible pour ce site.");
      return;
    }
    if (!isTouriste()) {
      setFeedback("Seuls les comptes touristes peuvent reserver ce site.");
      return;
    }
    setVisitDate("");
    setVisitDuration("");
    setVisitEndDate("");
    setVisitReason("");
    setRequestModalOpen(true);
  };

  const closeReservationModal = () => {
    if (submitLoading) return;
    setRequestModalOpen(false);
  };

  const submitVisitRequest = async (event) => {
    event.preventDefault();
    if (!site?.guide_id) return;
    if (!visitDate || !visitDuration || !visitReason.trim()) {
      setFeedback("Veuillez completer la date, la duree et la raison de votre visite.");
      return;
    }

    setSubmitLoading(true);
    try {
      await api.post("/visits/", {
        guide_id: site.guide_id,
        date_visite: visitDate,
        duree_visite: Number(visitDuration),
        duree_unite: "jours",
        raison_visite: `Site: ${site.nom || "Site touristique"}. ${visitReason.trim()}`,
        circuit_nom: site.nom || "Site touristique",
      });
      setRequestModalOpen(false);
      setFeedback("Demande envoyee avec succes au guide.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Impossible d'envoyer la demande de visite"));
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="mb-0">Detail du site touristique</h2>
        <Link className="btn btn-outline-secondary" to="/sites-touristiques">Retour</Link>
      </div>

      {loading && <div className="alert alert-info">Chargement...</div>}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      {!loading && !feedback && site && (
        <div className="card shadow-sm">
          <div className="card-body">
            {site.photo_site && (
              <img
                src={resolvePhotoUrl(site.photo_site)}
                alt={site.nom || "Site touristique"}
                className="img-fluid rounded mb-3"
                style={{ maxHeight: 360, width: "100%", objectFit: "cover", cursor: "zoom-in" }}
                onClick={() => setPreviewImage(resolvePhotoUrl(site.photo_site))}
              />
            )}
            <h3>{site.nom || "Site touristique"}</h3>
            <p className="text-muted mb-1">{site.localisation || "Menabe"}</p>
            <p>{site.description || "Aucune description."}</p>

            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <div className="border rounded p-2 h-100">
                  <small className="text-muted d-block">Prix</small>
                  <strong>{Number(site.prix_visite || 0).toLocaleString()} Ar</strong>
                </div>
              </div>
              <div className="col-md-4">
                <div className="border rounded p-2 h-100">
                  <small className="text-muted d-block">Duree</small>
                  <strong>{site.duree_visite || "A preciser"}</strong>
                </div>
              </div>
              <div className="col-md-4">
                <div className="border rounded p-2 h-100">
                  <small className="text-muted d-block">Guide</small>
                  <Link
                    to={site.guide_id ? `/guides/${site.guide_id}` : "#"}
                    className="text-decoration-none"
                    style={{ pointerEvents: site.guide_id ? "auto" : "none" }}
                  >
                    <div className="d-flex align-items-center gap-2">
                      {site.guide_photo_profil ? (
                        <img
                          src={resolvePhotoUrl(site.guide_photo_profil)}
                          alt={`${site.guide_prenom || ""} ${site.guide_nom || ""}`.trim() || "Guide"}
                          style={{ width: 42, height: 42, borderRadius: 999, objectFit: "cover", border: "1px solid #dee2e6" }}
                        />
                      ) : (
                        <div style={{ width: 42, height: 42, borderRadius: 999, border: "1px solid #dee2e6", background: "#f8f9fa" }} />
                      )}
                      <strong>{`${site.guide_prenom || ""} ${site.guide_nom || ""}`.trim() || "Guide local"}</strong>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            <div className="mb-3">
              <button type="button" className="btn btn-success" onClick={openReservationModal}>
                Visiter
              </button>
            </div>

            {Array.isArray(site.lieux_visite) && site.lieux_visite.length > 0 && (
              <div>
                <h5>Choses a visiter</h5>
                <div className="row g-3">
                  {site.lieux_visite.map((item, index) => (
                    <div key={`${item.nom || "item"}-${index}`} className="col-12 col-md-6">
                      <div className="border rounded p-3 h-100">
                        <h6 className="mb-1">{item.nom || "Sans nom"}</h6>
                        <p className="text-muted mb-2">{item.description || "Aucune description."}</p>
                        {Array.isArray(item.photos) && item.photos.length > 0 && (
                          <div className="row g-2">
                            {item.photos.map((photo, photoIndex) => (
                              <div key={`${item.nom || "photo"}-${photoIndex}`} className="col-6">
                                <img
                                  src={resolvePhotoUrl(photo)}
                                  alt={item.nom || "Photo"}
                                  className="img-fluid rounded"
                                  style={{ height: 120, width: "100%", objectFit: "cover", cursor: "zoom-in" }}
                                  onClick={() => setPreviewImage(resolvePhotoUrl(photo))}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {previewImage && (
        <div className="sitoumen-modal-backdrop" onClick={() => setPreviewImage("")}>
          <div className="sitoumen-modal p-2" style={{ maxWidth: 980, width: "96vw" }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-end mb-2">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setPreviewImage("")}>
                Fermer
              </button>
            </div>
            <img
              src={previewImage}
              alt="Apercu"
              className="img-fluid rounded"
              style={{ width: "100%", maxHeight: "80vh", objectFit: "contain", background: "#0f172a" }}
            />
          </div>
        </div>
      )}

      {requestModalOpen && site && (
        <div className="sitoumen-modal-backdrop" onClick={closeReservationModal}>
          <div className="sitoumen-modal sites-booking-modal" onClick={(e) => e.stopPropagation()}>
            <h5>Reserver: {site.nom}</h5>
            <p className="text-muted mb-3">Envoyez votre demande directement au guide de ce site.</p>
            <form onSubmit={submitVisitRequest} className="row g-3">
              <div className="col-12">
                <label className="form-label">Date de visite</label>
                <input type="date" className="form-control" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
              </div>
              <div className="col-12">
                <label className="form-label">Duree (jours)</label>
                <input type="number" min="1" className="form-control" value={visitDuration} onChange={(e) => setVisitDuration(e.target.value)} />
              </div>
              <div className="col-12">
                <label className="form-label">Date de fin (auto)</label>
                <input type="date" className="form-control" value={visitEndDate} readOnly />
              </div>
              <div className="col-12">
                <label className="form-label">Raison de la visite</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Decrivez votre besoin (date, objectifs, preferences...)."
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={closeReservationModal} disabled={submitLoading}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-success" disabled={submitLoading}>
                  {submitLoading ? "Envoi..." : "Envoyer la demande"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SiteTouristiqueDetail;
