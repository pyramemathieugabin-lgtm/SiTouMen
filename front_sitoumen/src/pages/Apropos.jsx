import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import "./css/Apropos.css";

const values = [
  {
    title: "Authenticite locale",
    text: "Nous mettons en avant les richesses naturelles, culturelles et humaines du Menabe.",
    icon: "bi-geo-alt",
  },
  {
    title: "Confiance et professionnalisme",
    text: "Guides et services verifies pour garantir une experience sereine a chaque voyageur.",
    icon: "bi-patch-check",
  },
  {
    title: "Impact responsable",
    text: "Chaque circuit est pense pour valoriser les communautes locales et proteger l'environnement.",
    icon: "bi-tree",
  },
];

const milestones = [
  { number: "+98", label: "sites touristiques references" },
  { number: "100%", label: "focus sur le Menabe authentique" },
  { number: "24/7", label: "plateforme accessible en continu" },
  { number: "1", label: "ecosysteme unique voyageurs-guides" },
];

function Apropos() {
  useEffect(() => {
    const nodes = document.querySelectorAll(".apropos-reveal");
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
        threshold: 0.16,
        rootMargin: "0px 0px -12% 0px",
      }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="apropos-page">
      <section className="apropos-hero">
        <div className="apropos-hero-glow apropos-hero-glow-a" />
        <div className="apropos-hero-glow apropos-hero-glow-b" />

        <div className="container apropos-hero-inner">
          <p className="apropos-kicker">SI.TOU.MEN • A propos</p>
          <h1>Construire un tourisme plus humain, plus fluide, plus inspire dans le Menabe</h1>
          <p>
            SI.TOU.MEN connecte les touristes et les guides locaux sur une plateforme moderne, intuitive et
            professionnelle.
          </p>
          <div className="apropos-hero-actions">
            <Link to="/circuits" className="btn apropos-btn-main">
              Decouvrir les circuits
            </Link>
            <Link to="/connexion" className="btn apropos-btn-ghost">
              Rejoindre la plateforme
            </Link>
          </div>
        </div>
      </section>

      <section className="apropos-section">
        <div className="container">
          <div className="apropos-block apropos-reveal" style={{ "--delay": "60ms" }}>
            <p className="apropos-tag">Notre mission</p>
            <h2>Digitaliser l'experience touristique du Menabe sans perdre son authenticite</h2>
            <p>
              Nous avons cree SI.TOU.MEN pour faciliter la rencontre entre les voyageurs et les acteurs locaux.
              L'objectif est simple: offrir des experiences de qualite, encourager les guides professionnels et
              rendre la planification de sejour plus claire du premier clic jusqu'au retour de voyage.
            </p>
          </div>

          <div className="row g-4 apropos-values">
            {values.map((item, index) => (
              <div
                className="col-12 col-md-6 col-xl-4 apropos-reveal"
                key={item.title}
                style={{ "--delay": `${120 + index * 90}ms` }}
              >
                <article className="apropos-card">
                  <div className="apropos-icon">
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

      <section className="apropos-section apropos-stats-wrap">
        <div className="container">
          <div className="apropos-stats apropos-reveal" style={{ "--delay": "80ms" }}>
            {milestones.map((item) => (
              <article key={item.label}>
                <strong>{item.number}</strong>
                <span>{item.label}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="apropos-section">
        <div className="container">
          <div className="apropos-cta apropos-reveal" style={{ "--delay": "90ms" }}>
            <div>
              <p className="apropos-tag">Allons plus loin</p>
              <h2>Pret a vivre votre prochaine aventure dans le Menabe ?</h2>
              <p>
                Accedez aux circuits, contactez un guide certifie et transformez votre visite en experience memorable.
              </p>
            </div>
            <div className="apropos-cta-actions">
              <Link to="/sites-touristiques" className="btn apropos-btn-main">
                Voir les sites
              </Link>
              <Link to="/recherche-guide" className="btn apropos-btn-ghost-dark">
                Rechercher un guide
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Apropos;
