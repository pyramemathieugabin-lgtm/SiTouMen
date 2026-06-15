import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";
import "./css/SouvenirsPublicList.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function truncate(text, max = 130) {
  const value = String(text || "").trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max).trim()}...`;
}

function SouvenirsPublicList() {
  const [souvenirs, setSouvenirs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setFeedback("");
      try {
        const { data } = await api.get("/souvenirs/public/");
        setSouvenirs(Array.isArray(data.souvenirs) ? data.souvenirs : []);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement des souvenirs publics impossible"));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll(".souvenir-public-reveal");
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
  }, [souvenirs, loading]);

  return (
    <div className="souvenirs-public-page">
      <section className="souvenirs-public-hero souvenir-public-reveal" style={{ "--delay": "40ms" }}>
        <div className="container">
          <p className="souvenirs-public-kicker">SI.TOU.MEN • Communaute voyageurs</p>
          <h1>Souvenirs publies par les touristes</h1>
          <p>
            Inspirez-vous d'experiences reelles vecues dans le Menabe et decouvrez les recits les plus recents.
          </p>
        </div>
      </section>

      <section className="souvenirs-public-content">
        <div className="container">
          {feedback && <div className="alert alert-info">{feedback}</div>}

          {loading && (
            <div className="row g-4">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="col-12 col-md-6 col-xl-4">
                  <div className="souvenir-public-skeleton" />
                </div>
              ))}
            </div>
          )}

          {!loading && souvenirs.length === 0 && (
            <div className="souvenir-public-empty">
              <h4>Aucun souvenir public pour le moment.</h4>
              <p>Les prochaines publications des touristes apparaitront ici.</p>
            </div>
          )}

          {!loading && souvenirs.length > 0 && (
            <div className="row g-4">
              {souvenirs.map((souvenir, index) => {
                const cover = Array.isArray(souvenir.photos) && souvenir.photos.length > 0 ? souvenir.photos[0] : "";
                const authorName = souvenir.author
                  ? `${souvenir.author.prenom || ""} ${souvenir.author.nom || ""}`.trim()
                  : "Touriste";
                const authorPhoto = resolvePhotoUrl(souvenir.author?.photo_profil);
                return (
                  <div
                    key={souvenir._id}
                    className="col-12 col-md-6 col-xl-4 souvenir-public-reveal"
                    style={{ "--delay": `${80 + index * 60}ms` }}
                  >
                    <article className="souvenir-public-card h-100">
                      <div className="souvenir-public-media">
                        <img
                          src={cover ? resolvePhotoUrl(cover) : "/images/img (72).jpg"}
                          alt={souvenir.titre || "Souvenir"}
                          loading="lazy"
                        />
                      </div>
                      <div className="souvenir-public-body">
                        <div className="souvenir-public-list-author">
                          {souvenir.author?.id ? (
                            <Link className="souvenir-public-list-author-link" to={`/touristes/${souvenir.author.id}`}>
                              <span className="souvenir-public-list-author-avatar">
                                {authorPhoto ? <img src={authorPhoto} alt={authorName} /> : <span>{authorName.charAt(0).toUpperCase()}</span>}
                              </span>
                              <span>{authorName || "Touriste"}</span>
                            </Link>
                          ) : (
                            <span className="souvenir-public-list-author-link">{authorName || "Touriste"}</span>
                          )}
                        </div>
                        <h3>{souvenir.titre || "Souvenir sans titre"}</h3>
                        <p>{truncate(souvenir.description, 150) || "Aucune description disponible."}</p>
                        <div className="souvenir-public-meta">
                          {souvenir.lieu && <span>{souvenir.lieu}</span>}
                          {souvenir.date_souvenir && <span>{souvenir.date_souvenir}</span>}
                        </div>
                        <div className="souvenir-public-stats">
                          <span>👍 {Number(souvenir.likes_count || 0)}</span>
                          <span>💬 {Number(souvenir.comments_count || 0)}</span>
                        </div>
                        <Link className="btn btn-outline-primary w-100" to={`/souvenirs-public/${souvenir._id}`}>
                          Voir le souvenir
                        </Link>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default SouvenirsPublicList;
