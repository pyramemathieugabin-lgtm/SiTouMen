import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";
import "./css/Accueil.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const highlights = [
  {
    title: "Guides locaux de confiance",
    text: "Profils vérifiés, expertise terrain et accompagnement humain du début à la fin.",
    icon: "bi-person-check",
  },
  {
    title: "Circuits publiés par des guides validés",
    text: "Des itinéraires conçus pour valoriser la culture locale et préserver les écosystèmes.",
    icon: "bi-compass",
  },
  {
    title: "Assistance et suivi en temps réel",
    text: "Messagerie intégrée, demandes de visite centralisées et expérience fluide sur mobile.",
    icon: "bi-chat-dots",
  },
];

const premiumSteps = [
  {
    title: "Réservez votre expérience",
    text: "Sélectionnez votre circuit, la date et le niveau d’accompagnement souhaité.",
  },
  {
    title: "Confirmez avec un guide certifié",
    text: "Recevez une proposition claire avec itinéraire, tarif et recommandations pratiques.",
  },
  {
    title: "Vivez et partagez votre séjour",
    text: "Voyagez sereinement puis publiez vos souvenirs pour inspirer la communauté.",
  },
];

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function truncate(text, max = 120) {
  const value = String(text || "").trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max).trim()}...`;
}

function Accueil() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [circuits, setCircuits] = useState([]);
  const [sites, setSites] = useState([]);
  const [souvenirs, setSouvenirs] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewFeedback, setPreviewFeedback] = useState("");

  const authGateLink = "/connexion";
  const circuitsMoreLink = isAuthenticated ? "/circuits" : authGateLink;
  const sitesMoreLink = isAuthenticated ? "/sites-touristiques" : authGateLink;
  const souvenirsMoreLink = isAuthenticated ? "/souvenirs-public" : authGateLink;
  const openDetail = (path) => navigate(isAuthenticated ? path : authGateLink);

  useEffect(() => {
    const loadPreviewData = async () => {
      setLoadingPreview(true);
      setPreviewFeedback("");
      try {
        const [circuitsRes, sitesRes, souvenirsRes] = await Promise.all([
          api.get("/circuits/", { params: { limit: 3 } }),
          api.get("/sites-touristiques/public/", { params: { limit: 3 } }),
          api.get("/souvenirs/public/", { params: { limit: 3 } }),
        ]);

        const incomingCircuits = Array.isArray(circuitsRes.data?.circuits) ? circuitsRes.data.circuits : [];
        const incomingSites = Array.isArray(sitesRes.data?.sites_touristiques) ? sitesRes.data.sites_touristiques : [];
        const incomingSouvenirs = Array.isArray(souvenirsRes.data?.souvenirs) ? souvenirsRes.data.souvenirs : [];
        setCircuits(incomingCircuits);
        setSouvenirs(incomingSouvenirs.slice(0, 3));
        setSites(
          incomingSites.slice(0, 3).map((site, index) => ({
            id: site._id || `site-${index}`,
            nom: site.nom || "Site touristique",
            description: site.description || "Description non disponible.",
            localisation: site.localisation || "Menabe",
            prix: Number(site.prix_visite || 0),
            image: site.photo_site ? resolvePhotoUrl(site.photo_site) : "/images/img (72).jpg",
          }))
        );
      } catch (error) {
        setPreviewFeedback(extractErrorMessage(error, "Chargement des apercus impossible"));
      } finally {
        setLoadingPreview(false);
      }
    };

    loadPreviewData();
  }, []);

  useEffect(() => {
    const items = document.querySelectorAll(".js-reveal");
    if (!items.length) return;

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      {
        threshold: 0.16,
        rootMargin: "0px 0px -10% 0px",
      }
    );

    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [circuits.length, sites.length, souvenirs.length, loadingPreview]);

  const hasAnyPreview = useMemo(
    () => circuits.length > 0 || sites.length > 0 || souvenirs.length > 0,
    [circuits.length, sites.length, souvenirs.length]
  );

  return (
    <div className="accueil-v2">
      <section className="hero-v2">
        <video autoPlay muted loop playsInline className="hero-video" src="/videos/teste.mp4">
          Votre navigateur ne supporte pas la vidéo.
        </video>
        <div className="hero-overlay" />
        <div className="hero-glow hero-glow-a" />
        <div className="hero-glow hero-glow-b" />

        <div className="container hero-inner">
          <p className="hero-kicker reveal">SI.TOU.MEN • Site Touristique du Menabe</p>
          <h1 className="hero-title reveal reveal-delay-1">
            Explorez le Menabe avec élégance, sécurité et authenticité
          </h1>
          <p className="hero-subtitle reveal reveal-delay-2">
            SI.TOU.MEN met en relation les touristes et les guides professionnels pour créer des experiences premium,
            locales et memorables.
          </p>

          <div className="hero-actions reveal reveal-delay-3">
            <Link to="/circuits" className="btn btn-lg btn-hero-primary">
              Réserver un circuit
            </Link>
            <Link to="/connexion" className="btn btn-lg btn-hero-secondary">
              Créer mon compte
            </Link>
          </div>

          <div className="hero-metrics reveal reveal-delay-4">
            <article>
              <strong>+98</strong>
              <span>Sites touristiques valorisés</span>
            </article>
            <article>
              <strong>Guides certifiés</strong>
              <span>Qualité de service vérifiée</span>
            </article>
            <article>
              <strong>Parcours fluide</strong>
              <span>De l’inscription à la réservation</span>
            </article>
          </div>
        </div>
      </section>

      <section className="section-v2 highlights-section js-reveal" style={{ "--reveal-delay": "80ms" }}>
        <div className="container">
          <div className="section-head">
            <p className="section-tag">Notre signature</p>
            <h2>Une plateforme professionnelle qui respecte le territoire et sublime l’expérience voyageur</h2>
          </div>
          <div className="row g-4">
            {highlights.map((item, index) => (
              <div
                className="col-12 col-md-6 col-xl-4 js-reveal"
                key={item.title}
                style={{ "--reveal-delay": `${130 + index * 100}ms` }}
              >
                <article className="feature-card">
                  <div className="feature-icon">
                    <i className={`bi ${item.icon}`} aria-hidden="true" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-v2 catalog-section js-reveal" style={{ "--reveal-delay": "80ms" }}>
        <div className="container">
          <div className="section-head">
            <p className="section-tag">Aperçu des publications</p>
            <h2>Partagez vos expérience avec Si.Tou.Men</h2>
          </div>

          <div className="section-head split">
            <div>
              <p className="section-tag">Souvenirs des touristes</p>
            </div>
            <Link to={souvenirsMoreLink} className="btn btn-destination-link">
              Voir plus
            </Link>
          </div>
          <div className="row g-4 mb-4">
            {(loadingPreview ? [1, 2, 3] : souvenirs).map((item, index) => (
              <div
                className="col-12 col-md-6 col-lg-4 js-reveal"
                key={item?._id || `souvenir-${index}`}
                style={{ "--reveal-delay": `${110 + index * 80}ms` }}
              >
                {loadingPreview ? (
                  <div className="home-skeleton" />
                ) : (
                  <article className="home-showcase-card">
                    <img
                      src={
                        Array.isArray(item.photos) && item.photos.length > 0
                          ? resolvePhotoUrl(item.photos[0])
                          : "/images/img (97).jpg"
                      }
                      alt={item.titre || "Souvenir"}
                      loading="lazy"
                    />
                    <div className="home-showcase-body">
                      <h3>{item.titre || "Souvenir de voyage"}</h3>
                      <p>{truncate(item.description) || "Aucune description."}</p>
                    </div>
                  </article>
                )}
              </div>
            ))}
          </div>

          <div className="section-head split">
            <div>
              <h2>Découvrer la beauté authentique de Menabe</h2>
              <p className="section-tag">Visiter nos Site touristiques</p>
            </div>
            <Link to={sitesMoreLink} className="btn btn-destination-link">
              Voir plus
            </Link>
          </div>
          <div className="row g-4 mb-4">
            {(loadingPreview ? [1, 2, 3] : sites).map((item, index) => (
              <div
                className="col-12 col-md-6 col-lg-4 js-reveal"
                key={item?.id || `site-${index}`}
                style={{ "--reveal-delay": `${120 + index * 80}ms` }}
              >
                {loadingPreview ? (
                  <div className="home-skeleton" />
                ) : (
                  <article
                    className="home-showcase-card"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: "pointer" }}
                    onClick={() => item?.id && openDetail(`/sites-touristiques/${item.id}`)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && item?.id) {
                        e.preventDefault();
                        openDetail(`/sites-touristiques/${item.id}`);
                      }
                    }}
                  >
                    <img src={item.image || "/images/img (72).jpg"} alt={item.nom || "Site touristique"} loading="lazy" />
                    <div className="home-showcase-body">
                      <h3>{item.nom || "Site touristique"}</h3>
                      <p>{truncate(item.description) || "Aucune description."}</p>
                    </div>
                  </article>
                )}
              </div>
            ))}
          </div>

          <div className="section-head split">
            <div>
              <p className="section-tag">Voir les parcours que vous préférer</p>
            </div>
            <Link to={circuitsMoreLink} className="btn btn-destination-link">
              Voir plus
            </Link>
          </div>
          <div className="row g-4">
            {(loadingPreview ? [1, 2, 3] : circuits).map((item, index) => (
              <div
                className="col-12 col-md-6 col-lg-4 js-reveal"
                key={item?._id || item?.id || `circuit-${index}`}
                style={{ "--reveal-delay": `${130 + index * 80}ms` }}
              >
                {loadingPreview ? (
                  <div className="home-skeleton" />
                ) : (
                  <article
                    className="home-showcase-card"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: "pointer" }}
                    onClick={() => (item?._id || item?.id) && openDetail(`/circuits/${item._id || item.id}`)}
                    onKeyDown={(e) => {
                      const circuitId = item?._id || item?.id;
                      if ((e.key === "Enter" || e.key === " ") && circuitId) {
                        e.preventDefault();
                        openDetail(`/circuits/${circuitId}`);
                      }
                    }}
                  >
                    <img
                      src={
                        Array.isArray(item.photos) && item.photos.length > 0
                          ? resolvePhotoUrl(item.photos[0])
                          : "/images/img (86).jpg"
                      }
                      alt={item.nom || "Circuit"}
                      loading="lazy"
                    />
                    <div className="home-showcase-body">
                      <h3>{item.nom || "Circuit"}</h3>
                      <p>{truncate(item.description) || "Aucune description."}</p>
                    </div>
                  </article>
                )}
              </div>
            ))}
          </div>

          {!loadingPreview && !hasAnyPreview && (
            <div className="alert alert-info mt-4 mb-0">Aucun exemple disponible pour le moment.</div>
          )}
          {previewFeedback && <div className="alert alert-info mt-4 mb-0">{previewFeedback}</div>}
        </div>
      </section>

      <section className="section-v2 premium-conversion js-reveal" style={{ "--reveal-delay": "80ms" }}>
        <div className="container">
          <div className="premium-shell">
            <div className="premium-left">
              <p className="section-tag">Offre premium</p>
              <h2>Une expérience orientée réservation, sans friction</h2>
              <p>
                Transformez l’inspiration en action: choisissez votre parcours, échangez avec un guide certifié et
                finalisez votre inscription en quelques étapes.
              </p>
              <div className="premium-actions">
                <Link to="/circuits" className="btn btn-premium-main">
                  Commencer une réservation
                </Link>
                <Link to="/connexion" className="btn btn-premium-ghost">
                  S’inscrire maintenant
                </Link>
              </div>
            </div>

            <div className="premium-right js-reveal" style={{ "--reveal-delay": "190ms" }}>
              <h3>Parcours conversion SI.TOU.MEN</h3>
              <div className="premium-steps">
                {premiumSteps.map((step, index) => (
                  <article key={step.title}>
                    <span>{index + 1}</span>
                    <div>
                      <h4>{step.title}</h4>
                      <p>{step.text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Accueil;
