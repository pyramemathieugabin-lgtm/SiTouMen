import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";
import "./css/Circuits.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function buildOsmStaticMapUrl(lat, lng, size = "520x240", zoom = 13) {
  if (lat === "" || lng === "" || lat === null || lng === null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
    return "";
  }
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${safeLat},${safeLng}&zoom=${zoom}&size=${size}&markers=${safeLat},${safeLng},red-pushpin`;
}

function CircuitDetail() {
  const { id } = useParams();
  const [circuit, setCircuit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [visitDate, setVisitDate] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitEndDate, setVisitEndDate] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [toast, setToast] = useState(null);
  const [selectedGalleryIndex, setSelectedGalleryIndex] = useState(-1);

  useEffect(() => {
    const loadCircuit = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/circuits/${id}/`);
        setCircuit(data.circuit || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement du circuit impossible"));
      } finally {
        setLoading(false);
      }
    };
    loadCircuit();
  }, [id]);

  const heroImage = useMemo(() => {
    if (circuit?.photos?.length) return resolvePhotoUrl(circuit.photos[0]);
    return "/images/img (72).jpg";
  }, [circuit]);
  const gallery = Array.isArray(circuit?.photos) ? circuit.photos : [];
  const computeEndDate = (startDate, durationDays) => {
    if (!startDate || !durationDays) return "";
    const value = Number(durationDays);
    if (Number.isNaN(value)) return "";
    const base = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(base.getTime())) return "";
    base.setDate(base.getDate() + value);
    return base.toISOString().slice(0, 10);
  };

  useEffect(() => {
    setVisitEndDate(computeEndDate(visitDate, visitDuration));
  }, [visitDate, visitDuration]);

  useEffect(() => {
    if (selectedGalleryIndex < 0) return;
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setSelectedGalleryIndex(-1);
      }
      if (event.key === "ArrowLeft") {
        setSelectedGalleryIndex((prev) => (prev > 0 ? prev - 1 : gallery.length - 1));
      }
      if (event.key === "ArrowRight") {
        setSelectedGalleryIndex((prev) => (prev < gallery.length - 1 ? prev + 1 : 0));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedGalleryIndex, gallery.length]);

  if (loading) {
    return <div className="container py-5 text-muted">Chargement du circuit...</div>;
  }

  if (!circuit) {
    return <div className="container py-5 text-muted">{feedback || "Circuit introuvable."}</div>;
  }

  const guideName = `${circuit.guide_prenom || ""} ${circuit.guide_nom || ""}`.trim() || "Guide local";
  const isActive = circuit.statut === "actif" || circuit.disponible;
  const sites = Array.isArray(circuit.sites) ? circuit.sites : [];

  const submitVisitRequest = async (event) => {
    event.preventDefault();
    if (!visitDate || !visitDuration || !visitReason.trim()) {
      setToast({ message: "Veuillez renseigner la date, la duree et la raison.", type: "error" });
      return;
    }
    try {
      await api.post("/visits/", {
        guide_id: circuit.guide_id,
        date_visite: visitDate,
        duree_visite: visitDuration,
        duree_unite: "jours",
        raison_visite: visitReason,
        circuit_nom: circuit.nom,
        circuit_id: circuit._id || circuit.id,
      });
      setVisitDate("");
      setVisitDuration("");
      setVisitEndDate("");
      setVisitReason("");
      setShowRequestModal(false);
      setToast({ message: "Demande envoyee avec succes.", type: "success" });
    } catch (error) {
      setToast({ message: extractErrorMessage(error, "Impossible d'envoyer la demande"), type: "error" });
    }
  };

  return (
    <div className="bg-light min-vh-100">
      <div className="container py-5">
        {toast && (
          <div className={`sitoumen-toast ${toast.type === "error" ? "error" : "success"} toast-animate`}>
            <div>{toast.message}</div>
            <button type="button" onClick={() => setToast(null)}>×</button>
          </div>
        )}
        <div className="circuit-detail-hero">
          <div className="circuit-detail-image">
            <img src={heroImage} alt={circuit.nom} />
            {!isActive && <span className="circuit-detail-badge">Non disponible</span>}
          </div>
          <div className="circuit-detail-summary">
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
              <h1 className="h3 fw-bold mb-0">{circuit.nom}</h1>
              {isActive && <span className="badge bg-success">Disponible</span>}
            </div>
            <p className="text-muted mt-2">{circuit.description || "Aucune description pour ce circuit."}</p>
            <div className="circuit-detail-meta">
              <div>
                <span>Durée totale</span>
                <strong>{circuit.duree_totale || "—"}</strong>
              </div>
              <div>
                <span>Prix</span>
                <strong>{Number(circuit.prix || 0).toLocaleString()} Ar</strong>
              </div>
              <div>
                <span>Guide</span>
                <strong>{guideName}</strong>
              </div>
              <div>
                <span>Date de création</span>
                <strong>{circuit.date_creation || "—"}</strong>
              </div>
            </div>
            <div className="d-flex gap-2 mt-3">
              {circuit.guide_id && (
                <Link className="btn btn-outline-primary" to={`/guides/${circuit.guide_id}`}>
                  Voir le guide
                </Link>
              )}
              {isActive && (
                <button type="button" className="btn btn-success" onClick={() => setShowRequestModal(true)}>
                  Demander une visite
                </button>
              )}
              <Link className="btn btn-outline-secondary" to="/circuits">
                Retour
              </Link>
            </div>
          </div>
        </div>

        <div className="card mt-4">
          <div className="card-body">
            <h5 className="mb-3">Programme / itinéraire</h5>
            <p className="mb-0">{circuit.programme || "Programme non renseigné."}</p>
          </div>
        </div>

        <div className="card mt-4">
          <div className="card-body">
            <h5 className="mb-3">Étapes et sites touristiques</h5>
            {sites.length === 0 && <div className="text-muted">Aucun site renseigné.</div>}
            <div className="row g-4">
              {sites.map((site, index) => {
                const mapUrl = buildOsmStaticMapUrl(site.localisation_lat, site.localisation_lng);
                return (
                  <div className="col-12 col-lg-6" key={`${site.nom}-${index}`}>
                    <div className="circuit-site-card">
                      <div className="circuit-site-header">
                        <div>
                          <div className="circuit-site-step">Étape {index + 1}</div>
                          <h6 className="mb-1">{site.nom}</h6>
                          <p className="text-muted mb-2">{site.localisation}</p>
                        </div>
                        <div className="text-end">
                          <div className="circuit-site-label">Durée</div>
                          <div className="fw-bold">{site.duree_visite}</div>
                          <div className="circuit-site-label mt-2">Prix</div>
                          <div className="fw-bold">{Number(site.prix_visite || 0).toLocaleString()} Ar</div>
                        </div>
                      </div>
                      {mapUrl && (
                        <div className="circuit-site-map">
                          <img src={mapUrl} alt={`Carte ${site.nom}`} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {Array.isArray(circuit.photos) && circuit.photos.length > 1 && (
          <div className="card mt-4">
            <div className="card-body">
              <h5 className="mb-3">Galerie</h5>
              <div className="circuit-gallery">
                {circuit.photos.map((photo, index) => (
                  <button
                    key={photo}
                    type="button"
                    className="circuit-gallery-item"
                    onClick={() => setSelectedGalleryIndex(index)}
                  >
                    <img src={resolvePhotoUrl(photo)} alt="Circuit" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {showRequestModal && (
        <div className="sitoumen-modal-backdrop">
          <div className="sitoumen-modal">
            <h5>Demander une visite</h5>
            <form onSubmit={submitVisitRequest} className="row g-3 mt-2">
              <div className="col-12">
                <label className="form-label">Date de visite</label>
                <input
                  type="date"
                  className="form-control"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
              <div className="col-12">
                <label className="form-label">Duree (jours)</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={visitDuration}
                  onChange={(e) => setVisitDuration(e.target.value)}
                />
              </div>
              <div className="col-12">
                <label className="form-label">Date de fin</label>
                <input
                  type="date"
                  className="form-control"
                  value={visitEndDate}
                  readOnly
                />
              </div>
              <div className="col-12">
                <label className="form-label">Raison de la visite</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Decrivez la raison de votre visite"
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowRequestModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-success">
                  Envoyer la demande
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedGalleryIndex >= 0 && (
        <div className="sitoumen-modal-backdrop" onClick={() => setSelectedGalleryIndex(-1)}>
          <div className="gallery-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gallery-counter">
              {selectedGalleryIndex + 1}/{gallery.length}
            </div>
            <img
              key={gallery[selectedGalleryIndex]}
              className="gallery-image"
              src={resolvePhotoUrl(gallery[selectedGalleryIndex])}
              alt="Circuit"
            />
            <button type="button" className="gallery-close" onClick={() => setSelectedGalleryIndex(-1)}>
              ×
            </button>
            <button
              type="button"
              className="gallery-nav prev"
              onClick={() => setSelectedGalleryIndex((prev) => (prev > 0 ? prev - 1 : gallery.length - 1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="gallery-nav next"
              onClick={() => setSelectedGalleryIndex((prev) => (prev < gallery.length - 1 ? prev + 1 : 0))}
            >
              ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CircuitDetail;
