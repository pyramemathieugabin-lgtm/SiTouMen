import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";
import "./css/SitesTouristiques.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function SitesTouristiques() {
  const { isAuthenticated, isTouriste } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRegion, setSelectedRegion] = useState("");
  const [priceRange, setPriceRange] = useState(0);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestSite, setRequestSite] = useState(null);
  const [visitDate, setVisitDate] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitEndDate, setVisitEndDate] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const loadSites = async () => {
      setLoading(true);
      setFeedback("");
      try {
        const [circuitsRes, directSitesRes] = await Promise.allSettled([
          api.get("/circuits/"),
          api.get("/sites-touristiques/public/"),
        ]);
        const circuits = circuitsRes.status === "fulfilled" && Array.isArray(circuitsRes.value?.data?.circuits)
          ? circuitsRes.value.data.circuits
          : [];
        const directSites = directSitesRes.status === "fulfilled" && Array.isArray(directSitesRes.value?.data?.sites_touristiques)
          ? directSitesRes.value.data.sites_touristiques
          : [];

        const allSites = [];
        circuits.forEach((circuit) => {
          const circuitSites = Array.isArray(circuit.sites) ? circuit.sites : [];
          circuitSites.forEach((site, index) => {
            allSites.push({
              id: `${circuit._id || circuit.id}-${site.site_id || site.nom || index}`,
              siteId: site.site_id || "",
              nom: site.nom || "Site touristique",
              region: site.localisation || circuit.localisation || "Menabe",
              description: site.description || circuit.description || "Description non disponible.",
              image:
                circuit.photos && circuit.photos.length > 0
                  ? resolvePhotoUrl(circuit.photos[0])
                  : "/images/img (72).jpg",
              prix: Number(site.prix_visite || circuit.prix || 0),
              duree: site.duree_visite || "A preciser",
              guide: `${circuit.guide_prenom || ""} ${circuit.guide_nom || ""}`.trim() || "Guide local",
              guideId: circuit.guide_id || "",
              circuitId: circuit._id || circuit.id,
              circuitNom: circuit.nom || "",
              mapsUrl: site.maps_url || site.localisation_url || "",
            });
          });
        });

        directSites.forEach((site, index) => {
          allSites.push({
            id: `${site._id || index}`,
            siteId: site._id || "",
            nom: site.nom || "Site touristique",
            region: site.localisation || "Menabe",
            description: site.description || "Description non disponible.",
            image: site.photo_site ? resolvePhotoUrl(site.photo_site) : "/images/img (72).jpg",
            prix: Number(site.prix_visite || 0),
            duree: site.duree_visite || "A preciser",
            guide: `${site.guide_prenom || ""} ${site.guide_nom || ""}`.trim() || "Guide local",
            guideId: site.guide_id || "",
            circuitId: "",
            circuitNom: "",
            mapsUrl: site.maps_url || site.localisation_url || "",
          });
        });

        const dedup = [];
        const seen = new Set();
        allSites.forEach((site) => {
          const key = site.siteId
            ? `siteid::${site.siteId}`
            : `${site.guideId}::${site.nom.toLowerCase()}::${site.region.toLowerCase()}`;
          if (seen.has(key)) return;
          seen.add(key);
          dedup.push(site);
        });

        dedup.sort((a, b) => a.nom.localeCompare(b.nom));
        setSites(dedup);
        const maxPrice = dedup.reduce((max, site) => Math.max(max, Number(site.prix || 0)), 0);
        setPriceRange(maxPrice);
        if (circuitsRes.status === "rejected" && directSitesRes.status === "rejected") {
          const firstError = circuitsRes.reason || directSitesRes.reason;
          setFeedback(extractErrorMessage(firstError, "Chargement des sites touristiques impossible"));
        } else if (circuitsRes.status === "rejected" || directSitesRes.status === "rejected") {
          setFeedback("Certaines sources de sites n'ont pas pu etre chargees, affichage partiel.");
        }
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement des sites touristiques impossible"));
      } finally {
        setLoading(false);
      }
    };

    loadSites();
  }, []);

  useEffect(() => {
    const revealItems = document.querySelectorAll(".site-reveal");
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
  }, [sites, loading]);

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

  const regions = useMemo(() => {
    const set = new Set();
    sites.forEach((site) => {
      if (site.region) set.add(site.region);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sites]);

  const maxDetectedPrice = useMemo(
    () => sites.reduce((max, site) => Math.max(max, Number(site.prix || 0)), 0),
    [sites]
  );

  const effectivePriceRange = Math.min(
    Number(priceRange || 0),
    Number(maxDetectedPrice || 0)
  );

  const filteredSites = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return sites.filter((site) => {
      const matchesSearch =
        !normalizedSearch ||
        site.nom.toLowerCase().includes(normalizedSearch) ||
        site.description.toLowerCase().includes(normalizedSearch) ||
        site.guide.toLowerCase().includes(normalizedSearch);
      const matchesRegion = !selectedRegion || site.region === selectedRegion;
      const matchesPrice = Number(site.prix || 0) <= effectivePriceRange;
      return matchesSearch && matchesRegion && matchesPrice;
    });
  }, [sites, searchTerm, selectedRegion, effectivePriceRange]);

  const averagePrice = useMemo(() => {
    if (!sites.length) return 0;
    const sum = sites.reduce((total, site) => total + Number(site.prix || 0), 0);
    return Math.round(sum / sites.length);
  }, [sites]);

  const openReservationModal = (site) => {
    if (!isAuthenticated) {
      setToast({ type: "info", message: "Connectez-vous en tant que touriste pour reserver ce site." });
      return;
    }
    if (!isTouriste()) {
      setToast({ type: "error", message: "Seuls les comptes touristes peuvent reserver une visite." });
      return;
    }
    if (!site.guideId) {
      setToast({ type: "error", message: "Guide introuvable pour ce site." });
      return;
    }
    setRequestSite(site);
    setVisitDate("");
    setVisitDuration("");
    setVisitEndDate("");
    setVisitReason("");
    setRequestModalOpen(true);
  };

  const closeReservationModal = () => {
    if (submitLoading) return;
    setRequestModalOpen(false);
    setRequestSite(null);
  };

  const submitVisitRequest = async (event) => {
    event.preventDefault();
    if (!requestSite) return;
    if (!visitDate || !visitDuration || !visitReason.trim()) {
      setToast({ type: "error", message: "Veuillez completer la date, la duree et la raison de votre visite." });
      return;
    }

    setSubmitLoading(true);
    try {
      const reason = `Site: ${requestSite.nom}. ${visitReason.trim()}`;
      await api.post("/visits/", {
        guide_id: requestSite.guideId,
        date_visite: visitDate,
        duree_visite: Number(visitDuration),
        duree_unite: "jours",
        raison_visite: reason,
        circuit_nom: requestSite.circuitNom || requestSite.nom,
        circuit_id: requestSite.circuitId || undefined,
      });
      setRequestModalOpen(false);
      setRequestSite(null);
      setToast({ type: "success", message: "Demande envoyee avec succes au guide." });
    } catch (error) {
      setToast({ type: "error", message: extractErrorMessage(error, "Impossible d'envoyer la demande de visite") });
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="sites-page-v2">
      <section className="sites-hero-v2">
        <div className="sites-hero-glow sites-hero-glow-a" />
        <div className="sites-hero-glow sites-hero-glow-b" />

        <div className="container sites-hero-inner">
          <p className="sites-kicker">SI.TOU.MEN • Sites touristiques</p>
          <h1>Des lieux emblematiques du Menabe, proposes par des guides locaux verifies</h1>
          <p>
            Explorez les sites incontournables, comparez les experiences et envoyez une demande de visite en quelques
            clics.
          </p>
          <div className="sites-stats">
            <article>
              <strong>{sites.length}</strong>
              <span>sites disponibles</span>
            </article>
            <article>
              <strong>{regions.length}</strong>
              <span>zones couvertes</span>
            </article>
            <article>
              <strong>{averagePrice.toLocaleString()} Ar</strong>
              <span>prix moyen par site</span>
            </article>
          </div>
        </div>
      </section>

      <section className="sites-content-v2">
        <div className="container">
          {toast && (
            <div className={`sites-toast sites-toast-${toast.type || "info"}`}>
              <span>{toast.message}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Fermer">
                ×
              </button>
            </div>
          )}

          <div className="sites-filter-panel site-reveal" style={{ "--delay": "40ms" }}>
            <div className="row g-3 align-items-end">
              <div className="col-12 col-lg-5">
                <label className="form-label">Recherche</label>
                <input
                  type="text"
                  className="form-control form-control-lg"
                  placeholder="Nom du site, guide ou mot-cle..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Region</label>
                <select
                  className="form-select form-select-lg"
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                >
                  <option value="">Toutes les regions</option>
                  {regions.map((region) => (
                    <option key={region} value={region}>
                      {region}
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
                  max={Math.max(1, maxDetectedPrice)}
                  step="5000"
                  value={effectivePriceRange}
                  onChange={(e) => setPriceRange(parseInt(e.target.value, 10))}
                  disabled={maxDetectedPrice <= 0}
                />
              </div>
            </div>
          </div>

          {feedback && <div className="alert alert-info mt-4">{feedback}</div>}

          {loading && (
            <div className="row g-4 mt-1">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div className="col-12 col-md-6 col-xl-4" key={item}>
                  <div className="site-skeleton" />
                </div>
              ))}
            </div>
          )}

          {!loading && (
            <div className="row g-4 mt-1">
              {filteredSites.length > 0 ? (
                filteredSites.map((site, index) => (
                  <div
                    key={site.id}
                    className="col-12 col-md-6 col-xl-4 site-reveal"
                    style={{ "--delay": `${80 + index * 70}ms` }}
                  >
                    <article
                      className="site-card-v2 h-100"
                      role="button"
                      tabIndex={0}
                      style={{ cursor: site.siteId ? "pointer" : "default" }}
                      onClick={() => site.siteId && navigate(`/sites-touristiques/${site.siteId}`)}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && site.siteId) {
                          e.preventDefault();
                          navigate(`/sites-touristiques/${site.siteId}`);
                        }
                      }}
                    >
                      <div className="site-media-v2">
                        <img src={site.image} alt={site.nom} className="site-image-v2" loading="lazy" />
                        <span className="site-pill">Guide valide</span>
                      </div>
                      <div className="site-body-v2">
                        <div className="d-flex align-items-start justify-content-between gap-2">
                          <h3>{site.nom}</h3>
                          <span className="site-price">{Number(site.prix || 0).toLocaleString()} Ar</span>
                        </div>
                        <p>{site.description}</p>

                        <div className="site-meta-v2">
                          <div>
                            <span>Region</span>
                            <strong>{site.region || "Menabe"}</strong>
                          </div>
                          <div>
                            <span>Duree</span>
                            <strong>{site.duree || "A preciser"}</strong>
                          </div>
                          <div>
                            <span>Guide</span>
                            <strong>{site.guide}</strong>
                          </div>
                        </div>

                        <div className="site-actions-v2">
                          {site.guideId ? (
                            <Link className="btn btn-outline-primary" to={`/guides/${site.guideId}`} onClick={(e) => e.stopPropagation()}>
                              Voir le guide
                            </Link>
                          ) : (
                            <button type="button" className="btn btn-outline-secondary" disabled>
                              Guide indisponible
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-success"
                            onClick={(e) => {
                              e.stopPropagation();
                              openReservationModal(site);
                            }}
                          >
                            Reserver
                          </button>
                        </div>

                        {site.mapsUrl && (
                          <a
                            href={site.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="site-map-link"
                          >
                            Voir la localisation
                          </a>
                        )}
                      </div>
                    </article>
                  </div>
                ))
              ) : (
                <div className="col-12">
                  <div className="sites-empty-v2">
                    <h4>Aucun site ne correspond a vos criteres.</h4>
                    <p>Essayez une autre region, augmentez le budget max ou retirez un filtre.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {requestModalOpen && requestSite && (
        <div className="sitoumen-modal-backdrop" onClick={closeReservationModal}>
          <div className="sitoumen-modal sites-booking-modal" onClick={(e) => e.stopPropagation()}>
            <h5>Reserver: {requestSite.nom}</h5>
            <p className="text-muted mb-3">Envoyez votre demande directement au guide de ce site.</p>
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
              <div className="sites-booking-actions">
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

export default SitesTouristiques;
