import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, extractErrorMessage } from "../services/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function TouristPublicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tourist, setTourist] = useState(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const load = async () => {
      setFeedback("");
      try {
        const { data } = await api.get(`/tourists/${id}/`);
        setTourist(data.tourist || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Profil touriste introuvable"));
      }
    };
    load();
  }, [id]);

  if (!tourist) {
    return <div className="container py-5 text-muted">{feedback || "Chargement du profil..."}</div>;
  }

  const fullName = `${tourist.prenom || ""} ${tourist.nom || ""}`.trim() || "Touriste";
  const avatar = resolvePhotoUrl(tourist.photo_profil);

  return (
    <div className="container py-4">
      <div className="card border-0 shadow-sm">
        <div className="card-body p-4 p-md-5">
          <div className="d-flex flex-column flex-md-row align-items-md-center gap-4">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden bg-light"
              style={{ width: 110, height: 110, border: "2px solid #e3ece8" }}
            >
              {avatar ? (
                <img src={avatar} alt={fullName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <span className="fs-3 fw-bold text-muted">{fullName.charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div className="flex-grow-1">
              <p className="text-uppercase fw-bold text-success mb-2" style={{ letterSpacing: "0.08em", fontSize: "0.78rem" }}>
                Profil public
              </p>
              <h2 className="mb-2">{fullName}</h2>
              <div className="d-flex flex-wrap gap-2">
                {tourist.nationalite && <span className="badge text-bg-light">{tourist.nationalite}</span>}
                {tourist.pays_residence && <span className="badge text-bg-light">{tourist.pays_residence}</span>}
                {tourist.langue_preferee && <span className="badge text-bg-light">Langue: {tourist.langue_preferee}</span>}
              </div>
            </div>
          </div>

          <div className="mt-4 d-flex flex-wrap gap-2">
            <Link className="btn btn-success" to={`/messages-directs?user=${tourist.id}`}>
              Envoyer un message
            </Link>
            <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
              Retour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TouristPublicProfile;
