import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";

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

function buildWhatsAppUrl(rawPhone, text = "Bonjour, je souhaite reserver une visite.") {
  const normalized = String(rawPhone || "").replace(/[^\d+]/g, "");
  if (!normalized) return "";
  const phone = normalized.startsWith("+") ? normalized.slice(1) : normalized;
  if (!phone) return "";
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function GuidePublicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [guide, setGuide] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitEndDate, setVisitEndDate] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [reviews, setReviews] = useState([]);
  const [reviewsSummary, setReviewsSummary] = useState({ count: 0, average: 0 });
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewNote, setReviewNote] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [selectedGalleryIndex, setSelectedGalleryIndex] = useState(-1);
  const [publicTab, setPublicTab] = useState("publication");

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
    const loadProfile = async () => {
      try {
        const { data } = await api.get(`/guides/${id}/`);
        setGuide(data.guide || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Impossible de charger le profil guide"));
      }
    };
    loadProfile();
  }, [id]);

  useEffect(() => {
    const loadReviews = async () => {
      try {
        const { data } = await api.get(`/reviews/guide/${id}/`);
        setReviews(data.reviews || []);
        setReviewsSummary({
          count: data.count || 0,
          average: data.average || 0,
        });
      } catch {
        // ignore
      }
    };
    loadReviews();
  }, [id]);

  const photoUrl = resolvePhotoUrl(guide?.photo_profil);
  const displayName = `${guide?.prenom || ""} ${guide?.nom || ""}`.trim() || "Guide";
  const rating = Number(guide?.rating || 0);
  const ratingDisplay = rating > 0 ? rating.toFixed(1) : "N/A";
  const languages = Array.isArray(guide?.langues_parlees) ? guide.langues_parlees : [];
  const competences = Array.isArray(guide?.competences) ? guide.competences : [];
  const gallery = Array.isArray(guide?.gallery) ? guide.gallery : [];
  const whatsappNumber = guide?.telephone_whatsapp || guide?.telephone || "";
  const whatsappLink = buildWhatsAppUrl(
    whatsappNumber,
    `Bonjour ${displayName}, je suis interesse(e) par vos services de guide.`
  );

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

  if (!guide) {
    return <div className="text-muted">{feedback || "Chargement du profil..."}</div>;
  }

  const submitVisitRequest = async (e) => {
    e.preventDefault();
    if (!visitDate || !visitDuration || !visitReason.trim()) {
      setFeedback("Veuillez renseigner la date, la duree et la raison.");
      return;
    }
    try {
      await api.post("/visits/", {
        guide_id: guide._id,
        date_visite: visitDate,
        duree_visite: visitDuration,
        duree_unite: "jours",
        raison_visite: visitReason,
      });
      setVisitDate("");
      setVisitDuration("");
      setVisitEndDate("");
      setVisitReason("");
      setToast({ message: "Demande envoyee avec succes.", type: "success" });
    } catch (error) {
      setToast({ message: extractErrorMessage(error, "Impossible d'envoyer la demande"), type: "error" });
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      setFeedback("Veuillez saisir un commentaire.");
      return;
    }
    try {
      await api.post("/reviews/", {
        guide_id: guide._id,
        note: Number(reviewNote),
        commentaire: reviewComment,
      });
      setReviewComment("");
      setReviewNote(5);
      setShowReviewForm(false);
      const { data } = await api.get(`/reviews/guide/${id}/`);
      setReviews(data.reviews || []);
      setReviewsSummary({
        count: data.count || 0,
        average: data.average || 0,
      });
      setToast({ message: "Avis enregistre. Merci !", type: "success" });
    } catch (error) {
      setToast({ message: extractErrorMessage(error, "Impossible d'envoyer l'avis"), type: "error" });
    }
  };

  return (
    <div className="guide-public">
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {toast && (
        <div className={`sitoumen-toast ${toast.type === "error" ? "error" : "success"} toast-animate`}>
          <div>{toast.message}</div>
          <button type="button" onClick={() => setToast(null)}>×</button>
        </div>
      )}
      <div className="guide-visit-shell">
        <div className="guide-visit-hero">
          <div className="guide-visit-avatar">
            {photoUrl ? <img src={photoUrl} alt="Profil" /> : <div className="guide-avatar fallback">{displayName.charAt(0)}</div>}
          </div>
          <div className="guide-visit-main">
            <h2 className="mb-0">{displayName}</h2>
            <div className="guide-rating">
              {renderRatingStars(rating)}
              <span className="rating-count">{guide.reviews_count || reviewsSummary.count || 0} avis</span>
            </div>
            <p className="guide-visit-description">
              {guide.description || "Je suis un guide specialise sur le patrimoine culturel de Menabe."}
            </p>
          </div>
          <div className="guide-visit-actions">
            <button
              className="btn btn-success guide-visit-book-btn"
              type="button"
              onClick={() => setShowReservationModal(true)}
            >
              Reserver
            </button>
          </div>
        </div>

        <div className="guide-visit-tabs">
          <button type="button" className={`guide-visit-tab ${publicTab === "publication" ? "active" : ""}`} onClick={() => setPublicTab("publication")}>
            Publication
          </button>
          <button type="button" className={`guide-visit-tab ${publicTab === "profil" ? "active" : ""}`} onClick={() => setPublicTab("profil")}>
            Profil
          </button>
          <button type="button" className={`guide-visit-tab ${publicTab === "photos" ? "active" : ""}`} onClick={() => setPublicTab("photos")}>
            Photos
          </button>
          <button type="button" className={`guide-visit-tab ${publicTab === "site-touristique" ? "active" : ""}`} onClick={() => setPublicTab("site-touristique")}>
            Site touristique
          </button>
          <button type="button" className={`guide-visit-tab ${publicTab === "avis" ? "active" : ""}`} onClick={() => setPublicTab("avis")}>
            Avis
          </button>
        </div>
      </div>

      {publicTab === "publication" && (
        <div className="row g-4 mt-3">
          <div className="col-lg-7">
            <div className="card guide-panel">
              <div className="card-body">
                <h5>Demander une visite</h5>
                <form onSubmit={submitVisitRequest} className="row g-3 mt-1">
                  <div className="col-md-4">
                    <input
                      type="date"
                      className="form-control"
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      placeholder="Duree (jours)"
                      value={visitDuration}
                      onChange={(e) => setVisitDuration(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="date"
                      className="form-control"
                      value={visitEndDate}
                      readOnly
                      placeholder="Date de fin"
                    />
                  </div>
                  <div className="col-12">
                    <input
                      className="form-control"
                      placeholder="Raison de la visite"
                      value={visitReason}
                      onChange={(e) => setVisitReason(e.target.value)}
                    />
                  </div>
                  <div className="col-12 d-flex gap-2">
                    <button className="btn btn-success">Demander une visite</button>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => navigate("/messagerie")}
                    >
                      Envoyer un message
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          <div className="col-lg-5">
            <div className="card guide-panel">
              <div className="card-body">
                <div className="d-flex align-items-center justify-content-between">
                  <h5>Avis clients</h5>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setShowReviewForm(true)}
                  >
                    Laisser un avis
                  </button>
                </div>
                <div className="text-muted mb-2">Moyenne: {reviewsSummary.average.toFixed(1)} ({reviewsSummary.count})</div>
                {reviews.length === 0 && <div className="text-muted">Aucun avis pour le moment.</div>}
                <div className="review-list mt-3">
                  {reviews.slice(0, 4).map((review) => (
                    <div key={review._id} className="review-item">
                      <div className="review-avatar">
                        {(review.touriste_prenom || "C").charAt(0)}
                      </div>
                      <div>
                        <div className="review-name">
                          {`${review.touriste_prenom || ""} ${review.touriste_nom || ""}`.trim() || "Client"}
                        </div>
                        <div className="review-stars">{"★".repeat(review.note || 0)}</div>
                        <div className="review-text">{review.commentaire}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {publicTab === "profil" && (
        <div className="row g-4 mt-3">
          <div className="col-lg-7">
            <div className="card guide-panel">
              <div className="card-body">
                <h5>Informations generales</h5>
                <div className="info-grid">
                  <div><strong>Localisation:</strong> {guide.localisation || "—"}</div>
                  <div><strong>Experience:</strong> {guide.experience ?? "—"} ans</div>
                  <div><strong>Specialite:</strong> {guide.specialite || "—"}</div>
                  <div><strong>Prix:</strong> {guide.prix ? `${guide.prix} EUR` : "—"}</div>
                  <div><strong>Licence:</strong> {guide.licence_guide || "—"}</div>
                  <div><strong>Note:</strong> {ratingDisplay}</div>
                </div>
              </div>
            </div>
            <div className="card guide-panel mt-4">
              <div className="card-body">
                <h5>Competences</h5>
                {competences.length === 0 && <div className="text-muted">Aucune competence renseignee.</div>}
                <div className="skill-list">
                  {competences.map((skill) => (
                    <div key={skill} className="skill-item">{skill}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="col-lg-5">
            <div className="card guide-panel">
              <div className="card-body">
                <h5>Langues parlees</h5>
                {languages.length === 0 && <div className="text-muted">Aucune langue renseignee.</div>}
                <div className="d-grid gap-2">
                  {languages.map((lang) => (
                    <div key={lang} className="language-pill">
                      <span>{lang}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="card guide-panel mt-4">
              <div className="card-body">
                <h5>Contact</h5>
                <div className="info-grid">
                  <div><strong>Telephone:</strong> {guide.telephone || "—"}</div>
                  <div><strong>Email:</strong> {guide.email || "—"}</div>
                  <div><strong>Zone:</strong> {guide.localisation || "—"}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {publicTab === "photos" && (
        <div className="card guide-panel mt-3">
          <div className="card-body">
            <div className="d-flex align-items-center justify-content-between">
              <h5 className="mb-0">Galerie d'experiences</h5>
              <span className="text-muted">{gallery.length} photo(s)</span>
            </div>
            <div className="gallery-grid mt-3">
              {gallery.length === 0 && (
                <div className="text-muted">Aucune photo pour le moment.</div>
              )}
              {gallery.map((item, index) => (
                <button
                  key={item}
                  type="button"
                  className="gallery-item gallery-clickable"
                  onClick={() => setSelectedGalleryIndex(index)}
                >
                  <img src={resolvePhotoUrl(item)} alt="Experience" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {publicTab === "site-touristique" && (
        <div className="card guide-panel mt-3">
          <div className="card-body">
            <h5>Sites touristiques et circuits</h5>
            <p className="text-muted mb-3">
              Decouvrez les circuits proposes par ce guide et les sites touristiques associes.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-success" onClick={() => navigate("/circuits")}>
                Voir les circuits
              </button>
              <button type="button" className="btn btn-outline-success" onClick={() => navigate("/sites-touristiques")}>
                Voir les sites touristiques
              </button>
            </div>
            <div className="info-grid mt-3">
              <div><strong>Localisation du guide:</strong> {guide.localisation || "—"}</div>
              <div><strong>Specialite:</strong> {guide.specialite || "—"}</div>
              <div><strong>Experience:</strong> {guide.experience ?? "—"} ans</div>
            </div>
          </div>
        </div>
      )}

      {publicTab === "avis" && (
        <div className="card guide-panel mt-3">
          <div className="card-body">
            <div className="d-flex align-items-center justify-content-between">
              <h5>Avis clients</h5>
              <div className="d-flex align-items-center gap-2">
                <div className="text-muted">Moyenne: {reviewsSummary.average.toFixed(1)} ({reviewsSummary.count})</div>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => setShowReviewForm(true)}
                >
                  Laisser un avis
                </button>
              </div>
            </div>
            {reviews.length === 0 && <div className="text-muted">Aucun avis pour le moment.</div>}
            <div className="review-list mt-3">
              {reviews.map((review) => (
                <div key={review._id} className="review-item">
                  <div className="review-avatar">
                    {(review.touriste_prenom || "C").charAt(0)}
                  </div>
                  <div>
                    <div className="review-name">
                      {`${review.touriste_prenom || ""} ${review.touriste_nom || ""}`.trim() || "Client"}
                    </div>
                    <div className="review-stars">{"★".repeat(review.note || 0)}</div>
                    <div className="review-text">{review.commentaire}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showReviewForm && (
        <div className="sitoumen-modal-backdrop">
          <div className="sitoumen-modal">
            <h5>Laisser un avis</h5>
            <div className="review-stars-select">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`star-btn ${reviewNote >= star ? "active" : ""}`}
                  onClick={() => setReviewNote(star)}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              className="form-control mt-2"
              rows="3"
              placeholder="Votre avis..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />
            <div className="modal-actions">
              <button className="btn btn-outline-secondary" onClick={() => setShowReviewForm(false)}>
                Annuler
              </button>
              <button className="btn btn-primary" onClick={submitReview}>
                Envoyer
              </button>
            </div>
          </div>
        </div>
      )}

      {showReservationModal && (
        <div className="sitoumen-modal-backdrop">
          <div className="sitoumen-modal">
            <h5>Reserver une visite</h5>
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
                  placeholder="Raison de la visite"
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowReservationModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-success" onClick={() => setShowReservationModal(false)}>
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
              alt="Experience"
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
      {whatsappLink && (
        <a
          href={whatsappLink}
          target="_blank"
          rel="noreferrer"
          className="guide-whatsapp-float"
          aria-label="Contacter le guide sur WhatsApp"
          title="Contacter sur WhatsApp"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="guide-whatsapp-icon">
            <path
              fill="currentColor"
              d="M20.52 3.49A11.86 11.86 0 0012.07.02C5.52.02.19 5.35.19 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.32-1.74a11.78 11.78 0 005.75 1.46h.01c6.55 0 11.88-5.33 11.88-11.88 0-3.17-1.23-6.15-3.44-8.35Zm-8.45 18.2h-.01a9.8 9.8 0 01-4.99-1.36l-.36-.21-3.75 1.03 1-3.66-.23-.38a9.84 9.84 0 01-1.5-5.22c0-5.43 4.42-9.85 9.85-9.85 2.63 0 5.1 1.02 6.95 2.88a9.78 9.78 0 012.9 6.97c0 5.43-4.42 9.84-9.86 9.84Zm5.4-7.39c-.3-.15-1.78-.88-2.05-.98-.27-.1-.47-.15-.67.15-.2.3-.77.98-.95 1.18-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.46-.88-.79-1.47-1.76-1.64-2.06-.17-.3-.02-.47.13-.62.14-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.05 1.02-1.05 2.5 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.2 5.08 4.49.71.31 1.27.5 1.7.64.72.23 1.37.2 1.88.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.07-.12-.27-.2-.57-.35Z"
            />
          </svg>
          <span>WhatsApp</span>
        </a>
      )}
    </div>
  );
}

export default GuidePublicProfile;
