import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";
import { specialties } from "../data/platformData";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function renderRatingStars(value) {
  const ratingValue = Number(value || 0);
  const full = Math.floor(ratingValue);
  const hasHalf = ratingValue - full >= 0.5;
  const empty = Math.max(0, 5 - full - (hasHalf ? 1 : 0));
  return (
    <span className="rating-stars" aria-label={`Note ${ratingValue.toFixed(1)} sur 5`}>
      {Array.from({ length: full }).map((_, index) => (
        <span key={`full-${index}`} className="rating-star filled">★</span>
      ))}
      {hasHalf && <span key="half" className="rating-star half">★</span>}
      {Array.from({ length: empty }).map((_, index) => (
        <span key={`empty-${index}`} className="rating-star empty">★</span>
      ))}
    </span>
  );
}

const LANGUAGE_META = {
  FR: { flag: "🇫🇷", label: "Français" },
  EN: { flag: "🇬🇧", label: "Anglais" },
  GB: { flag: "🇬🇧", label: "Anglais" },
  US: { flag: "🇺🇸", label: "Anglais" },
  MG: { flag: "🇲🇬", label: "Malagasy" },
  IT: { flag: "🇮🇹", label: "Italien" },
  DE: { flag: "🇩🇪", label: "Allemand" },
  ES: { flag: "🇪🇸", label: "Espagnol" },
  PT: { flag: "🇵🇹", label: "Portugais" },
};

const toLangCode = (value) => String(value || "").trim().toUpperCase();

function RechercheGuide() {
  const { guides, fetchGuides, createVisitRequest } = useAuth();
  const [filters, setFilters] = useState({
    query: "",
    localisation: "",
    langue: "",
    specialite: "",
    disponibilite: "",
  });
  const [selectedGuideId, setSelectedGuideId] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [dateVisite, setDateVisite] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [feedback, setFeedback] = useState("");

  const [reviewGuideId, setReviewGuideId] = useState("");
  const [reviewNote, setReviewNote] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewFeedback, setReviewFeedback] = useState("");

  const loadGuides = async () => {
    const result = await fetchGuides({
      localisation: filters.localisation,
      langue: filters.langue,
      specialite: filters.specialite,
      disponibilite: filters.disponibilite || "",
    });
    if (!result.success) {
      setFeedback(result.error);
    } else {
      setFeedback("");
    }
  };

  useEffect(() => {
    loadGuides();
  }, []);

  const locations = useMemo(() => {
    const values = guides.map((g) => g.localisation).filter(Boolean);
    return Array.from(new Set(values));
  }, [guides]);

  const availableLangues = useMemo(() => {
    const langs = new Set();
    guides.forEach((guide) => {
      (guide.langues || []).forEach((lang) => {
        const code = toLangCode(lang);
        if (code) langs.add(code);
      });
    });
    return Array.from(langs);
  }, [guides]);

  const filteredGuides = useMemo(() => {
    const term = filters.query.trim().toLowerCase();
    const selectedLangue = String(filters.langue || "").toLowerCase();
    const selectedSpecialite = String(filters.specialite || "").toLowerCase();
    return guides.filter((guide) => {
      if (filters.localisation && guide.localisation !== filters.localisation) {
        return false;
      }
      if (selectedLangue) {
        const langs = (guide.langues || []).map((l) => String(l).toLowerCase());
        if (!langs.includes(selectedLangue)) return false;
      }
      if (selectedSpecialite) {
        const spec = String(guide.specialite || "").toLowerCase();
        if (spec !== selectedSpecialite) return false;
      }
      if (!term) return true;
      const haystack = [
        guide.nom,
        guide.prenom,
        guide.localisation,
        guide.specialite,
        (guide.competences || []).join(" "),
        (guide.langues || []).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [guides, filters]);

  const submitRequest = async (e) => {
    e.preventDefault();
    if (!selectedGuideId || !dateVisite || !visitDuration || !visitReason) {
      setFeedback("Veuillez renseigner guide, date, duree et raison.");
      return;
    }

    const result = await createVisitRequest({
      guideId: selectedGuideId,
      dateVisite,
      dureeVisite: visitDuration,
      raisonVisite: visitReason,
    });
    if (!result.success) {
      setFeedback(result.error);
      return;
    }

    setVisitReason("");
    setDateVisite("");
    setVisitDuration("");
    setFeedback("Demande envoyee avec succes.");
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewGuideId || !reviewComment.trim()) {
      setReviewFeedback("Veuillez choisir un guide et ecrire un commentaire.");
      return;
    }

    try {
      await api.post("/reviews/", {
        guide_id: reviewGuideId,
        note: Number(reviewNote),
        commentaire: reviewComment,
      });
      setReviewComment("");
      setReviewFeedback("Avis enregistre. Merci !");
    } catch (error) {
      setReviewFeedback(extractErrorMessage(error, "Impossible d'envoyer l'avis"));
    }
  };

  return (
    <div className="container-fluid py-4 search-page">
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="search-content">
        <div className="search-panel">
          <div className="search-panel-title">Barre de Recherche et Filtres</div>
          <div className="search-bar">
            <input
              className="search-input"
              placeholder="Rechercher un guide par nom, competence, lieu, langue..."
              value={filters.query}
              onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
            />
            <button className="search-btn" type="button" onClick={loadGuides}>
              Rechercher
            </button>
          </div>
          <div className="search-filters">
            <div className="filter-block">
              <label>Langues Parlees</label>
              <select
                className="filter-select"
                value={filters.langue}
                onChange={(e) => setFilters((p) => ({ ...p, langue: e.target.value }))}
              >
                <option value="">Selectionner</option>
                {availableLangues.map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_META[lang]
                      ? `${LANGUAGE_META[lang].flag} ${LANGUAGE_META[lang].label}`
                      : lang}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-block">
              <label>Competences</label>
              <select
                className="filter-select"
                value={filters.specialite}
                onChange={(e) => setFilters((p) => ({ ...p, specialite: e.target.value }))}
              >
                <option value="">Selectionner</option>
                {specialties.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-block">
              <label>Lieu</label>
              <select
                className="filter-select"
                value={filters.localisation}
                onChange={(e) => setFilters((p) => ({ ...p, localisation: e.target.value }))}
              >
                <option value="">Selectionner</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-block">
              <label>Disponibilite</label>
              <input
                type="date"
                className="filter-select"
                value={filters.disponibilite}
                onChange={(e) => setFilters((p) => ({ ...p, disponibilite: e.target.value }))}
              />
            </div>
          </div>
        </div>

        <h4 className="search-section-title">Liste des Guides Recemment Trouves</h4>
        <div className="guide-grid">
          {filteredGuides.map((guide) => {
            const rating = Number(guide.rating || 0);
            const ratingDisplay = rating > 0 ? rating.toFixed(1) : "N/A";
            const reviewsCount = guide.reviewsCount || 0;
            const photoUrl = resolvePhotoUrl(guide.photoProfil);
            return (
              <div className="guide-card" key={guide.id}>
                <div className="guide-card-header">
                  <div className="guide-card-photo">
                    {photoUrl ? <img src={photoUrl} alt={guide.nom} /> : <span>{guide.prenom?.[0] || "?"}</span>}
                  </div>
                  <div>
                    <div className="guide-card-name">{guide.prenom} {guide.nom}</div>
                    <div className="guide-card-rating">
                      <span>{ratingDisplay}</span>
                      {renderRatingStars(rating)}
                      <span>({reviewsCount} Avis)</span>
                    </div>
                  </div>
                </div>
                <Link className="guide-card-btn" to={`/guides/${guide.id}`}>
                  Voir le profil
                </Link>
                <div className="guide-card-body">
                  <div><strong>Competences:</strong> {guide.specialite || "—"}</div>
                  <div>
                    <strong>Langues:</strong>{" "}
                    {(guide.langues || []).length
                      ? (guide.langues || [])
                          .map((lang) => {
                            const code = toLangCode(lang);
                            const meta = LANGUAGE_META[code];
                            if (meta) return `${meta.flag} ${meta.label}`;
                            return code;
                          })
                          .join(", ")
                      : "—"}
                  </div>
                </div>
              </div>
            );
          })}
          {filteredGuides.length === 0 && <div className="text-muted">Aucun guide trouve.</div>}
        </div>
      </section>
    </div>
  );
}

export default RechercheGuide;
