import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./css/Circuits.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function Circuits() {
  const { isAuthenticated, isTouriste } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [priceRange, setPriceRange] = useState(0);
  const [circuits, setCircuits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestCircuit, setRequestCircuit] = useState(null);
  const [visitDate, setVisitDate] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitEndDate, setVisitEndDate] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const loadCircuits = async () => {
      setLoading(true);
      setFeedback("");
      try {
        const { data } = await api.get("/circuits/");
        const incoming = Array.isArray(data.circuits) ? data.circuits : [];
        setCircuits(incoming);
        const maxPrice = incoming.reduce((max, circuit) => Math.max(max, Number(circuit.prix || 0)), 0);
        setPriceRange(maxPrice || 100000);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement des circuits impossible"));
      } finally {
        setLoading(false);
      }
    };

    loadCircuits();
  }, []);

  useEffect(() => {
    const revealItems = document.querySelectorAll(".circuit-reveal");
    if (!revealItems.length) return;

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      {
        threshold: 0.14,
        rootMargin: "0px 0px -12% 0px",
      }
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [circuits, loading]);

  const activeCircuits = useMemo(
    () => circuits.filter((circuit) => circuit.statut === "actif" || circuit.disponible),
    [circuits]
  );

  const locations = useMemo(() => {
    const values = new Set();
    activeCircuits.forEach((circuit) => {
      const location = (circuit.localisation || circuit.location || "").trim();
      if (location) values.add(location);
    });
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [activeCircuits]);

  const maxDetectedPrice = useMemo(
    () => activeCircuits.reduce((max, circuit) => Math.max(max, Number(circuit.prix || 0)), 0),
    [activeCircuits]
  );

  const effectivePriceRange = priceRange || maxDetectedPrice || 100000;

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

  const filteredCircuits = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return activeCircuits.filter((circuit) => {
      const name = (circuit.nom || "").toLowerCase();
      const description = (circuit.description || "").toLowerCase();
      const circuitLocation = circuit.localisation || circuit.location || "";
      const guideName = `${circuit.guide_prenom || ""} ${circuit.guide_nom || ""}`.trim().toLowerCase();
      const price = Number(circuit.prix || 0);

      const matchesSearch =
        !normalizedSearch ||
        name.includes(normalizedSearch) ||
        description.includes(normalizedSearch) ||
        guideName.includes(normalizedSearch);
      const matchesLocation = !selectedLocation || circuitLocation === selectedLocation;
      const matchesPrice = price <= effectivePriceRange;

      return matchesSearch && matchesLocation && matchesPrice;
    });
  }, [activeCircuits, searchTerm, selectedLocation, effectivePriceRange]);

  const averagePrice = useMemo(() => {
    if (!activeCircuits.length) return 0;
    const sum = activeCircuits.reduce((total, circuit) => total + Number(circuit.prix || 0), 0);
    return Math.round(sum / activeCircuits.length);
  }, [activeCircuits]);

  const openReservationModal = (circuit) => {
    if (!isAuthenticated) {
      setToast({ type: "info", message: "Connectez-vous en tant que touriste pour reserver ce circuit." });
      return;
    }
    if (!isTouriste()) {
      setToast({ type: "error", message: "Seuls les comptes touristes peuvent reserver un circuit." });
      return;
    }
    setRequestCircuit(circuit);
    setVisitDate("");
    setVisitDuration("");
    setVisitEndDate("");
    setVisitReason("");
    setRequestModalOpen(true);
  };

  const closeReservationModal = () => {
    if (submitLoading) return;
    setRequestModalOpen(false);
    setRequestCircuit(null);
  };

  const submitVisitRequest = async (event) => {
    event.preventDefault();
    if (!requestCircuit) return;
    if (!visitDate || !visitDuration || !visitReason.trim()) {
      setToast({ type: "error", message: "Veuillez completer la date, la duree et la raison de votre visite." });
      return;
    }

    setSubmitLoading(true);
    try {
      await api.post("/visits/", {
        guide_id: requestCircuit.guide_id,
        date_visite: visitDate,
        duree_visite: Number(visitDuration),
        duree_unite: "jours",
        raison_visite: visitReason.trim(),
        circuit_nom: requestCircuit.nom,
        circuit_id: requestCircuit._id || requestCircuit.id,
      });
      setRequestModalOpen(false);
      setRequestCircuit(null);
      setToast({ type: "success", message: "Demande envoyee avec succes au guide." });
    } catch (error) {
      setToast({ type: "error", message: extractErrorMessage(error, "Impossible d'envoyer la demande de visite") });
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="circuits-page-v2">
      <section className="circuits-hero-v2">
        <div className="circuits-hero-glow circuits-hero-glow-a" />
        <div className="circuits-hero-glow circuits-hero-glow-b" />
        <div className="container circuits-hero-inner">
          <p className="circuits-kicker">SI.TOU.MEN • Circuits du Menabe</p>
          <h1>Les circuits publies par les guides locaux, prets a etre decouverts</h1>
          <p>
            Explorez une selection professionnelle de parcours actifs: nature, culture et aventure, proposes par des
            guides verifies.
          </p>
          <div className="circuits-stats">
            <article>
              <strong>{activeCircuits.length}</strong>
              <span>circuits actifs</span>
            </article>
            <article>
              <strong>{locations.length}</strong>
              <span>zones couvertes</span>
            </article>
            <article>
              <strong>{averagePrice.toLocaleString()} Ar</strong>
              <span>prix moyen</span>
            </article>
          </div>
        </div>
      </section>

      <section className="circuits-content-v2">
        <div className="container">
          {toast && (
            <div className={`circuits-toast circuits-toast-${toast.type || "info"}`}>
              <span>{toast.message}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Fermer">
                ×
              </button>
            </div>
          )}

          <div className="circuits-filter-panel circuit-reveal" style={{ "--delay": "40ms" }}>
            <div className="row g-3 align-items-end">
              <div className="col-12 col-lg-5">
                <label className="form-label">Recherche</label>
                <input
                  type="text"
                  className="form-control form-control-lg"
                  placeholder="Nom du circuit, guide ou mot-cle..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Localisation</label>
                <select
                  className="form-select form-select-lg"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                >
                  <option value="">Tous les lieux</option>
                  {locations.map((location) => (
                    <option key={location} value={location}>
                      {location}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label">Budget max: {effectivePriceRange.toLocaleString()} Ar</label>
                <input
                  type="range"
                  className="form-range"
                  min="0"
                  max={Math.max(maxDetectedPrice, 100000)}
                  step="5000"
                  value={effectivePriceRange}
                  onChange={(e) => setPriceRange(parseInt(e.target.value, 10))}
                />
              </div>
            </div>
          </div>

          {feedback && <div className="alert alert-info mt-4">{feedback}</div>}

          {loading && (
            <div className="row g-4 mt-1">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div className="col-12 col-md-6 col-xl-4" key={item}>
                  <div className="circuit-skeleton" />
                </div>
              ))}
            </div>
          )}

          {!loading && (
            <div className="row g-4 mt-1">
              {filteredCircuits.length > 0 ? (
                filteredCircuits.map((circuit, index) => {
                  const image =
                    circuit.photos && circuit.photos.length > 0
                      ? resolvePhotoUrl(circuit.photos[0])
                      : circuit.image || "/images/img (72).jpg";
                  const guideName = `${circuit.guide_prenom || ""} ${circuit.guide_nom || ""}`.trim() || "Guide local";

                  return (
                    <div
                      key={circuit._id || circuit.id}
                      className="col-12 col-md-6 col-xl-4 circuit-reveal"
                      style={{ "--delay": `${80 + index * 70}ms` }}
                    >
                      <article
                        className="circuit-card-v2 h-100"
                        role="button"
                        tabIndex={0}
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate(`/circuits/${circuit._id || circuit.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            navigate(`/circuits/${circuit._id || circuit.id}`);
                          }
                        }}
                      >
                        <div className="circuit-media-v2">
                          <img src={image} alt={circuit.nom} className="circuit-image-v2" loading="lazy" />
                          <span className="circuit-pill">Guide valide</span>
                        </div>
                        <div className="circuit-body-v2">
                          <div className="d-flex align-items-start justify-content-between gap-2">
                            <h3>{circuit.nom}</h3>
                            <span className="circuit-price">{Number(circuit.prix || 0).toLocaleString()} Ar</span>
                          </div>
                          <p>{circuit.description || "Circuit sans description."}</p>

                          <div className="circuit-meta-v2">
                            <div>
                              <span>Localisation</span>
                              <strong>{circuit.localisation || "Menabe"}</strong>
                            </div>
                            <div>
                              <span>Duree</span>
                              <strong>{circuit.duree_totale || circuit.duree || "A preciser"}</strong>
                            </div>
                            <div>
                              <span>Guide</span>
                              <strong>{guideName}</strong>
                            </div>
                          </div>

                          <div className="circuit-actions-v2">
                            <Link className="btn btn-outline-primary" to={`/circuits/${circuit._id || circuit.id}`} onClick={(e) => e.stopPropagation()}>
                              Voir le circuit
                            </Link>
                            <button
                              type="button"
                              className="btn btn-success"
                              onClick={(e) => {
                                e.stopPropagation();
                                openReservationModal(circuit);
                              }}
                            >
                              Reserver
                            </button>
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })
              ) : (
                <div className="col-12">
                  <div className="circuits-empty-v2">
                    <h4>Aucun circuit ne correspond a vos criteres.</h4>
                    <p>Essayez une autre localisation, augmentez le budget max ou retirez un filtre.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {requestModalOpen && requestCircuit && (
        <div className="sitoumen-modal-backdrop" onClick={closeReservationModal}>
          <div className="sitoumen-modal circuits-booking-modal" onClick={(e) => e.stopPropagation()}>
            <h5>Reserver: {requestCircuit.nom}</h5>
            <p className="text-muted mb-3">
              Envoyez votre demande directement au guide de ce circuit.
            </p>
            <form onSubmit={submitVisitRequest} className="row g-3">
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
              <div className="circuits-booking-actions">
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

export default Circuits;
