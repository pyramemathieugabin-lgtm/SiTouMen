import React, { useEffect, useState } from "react";
import { api, extractErrorMessage } from "../services/api";
import { interestOptions, languageOptions } from "../data/platformData";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function TouristProfile() {
  const [profile, setProfile] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data } = await api.get("/tourists/me/");
        setProfile(data.tourist || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement du profil impossible"));
      }
    };
    loadProfile();
  }, []);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const updateField = (name, value) => {
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const toggleInterest = (interest) => {
    setProfile((prev) => {
      const current = prev?.centres_interet || [];
      return {
        ...prev,
        centres_interet: current.includes(interest)
          ? current.filter((item) => item !== interest)
          : [...current, interest],
      };
    });
  };

  const saveProfile = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      if (photoFile) {
        const payload = new FormData();
        payload.append("nom", profile.nom || "");
        payload.append("prenom", profile.prenom || "");
        payload.append("nationalite", profile.nationalite || "");
        payload.append("sexe", profile.sexe || "");
        payload.append("telephone", profile.telephone || "");
        payload.append("langue_preferee", profile.langue_preferee || "");
        payload.append("pays_residence", profile.pays_residence || "");
        (profile.centres_interet || []).forEach((item) => payload.append("centres_interet", item));
        payload.append("photo_profil", photoFile);
        const { data } = await api.patch("/tourists/me/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setProfile(data.tourist || null);
      } else {
        const payload = {
          nom: profile.nom || "",
          prenom: profile.prenom || "",
          nationalite: profile.nationalite || "",
          sexe: profile.sexe || "",
          telephone: profile.telephone || "",
          langue_preferee: profile.langue_preferee || "",
          pays_residence: profile.pays_residence || "",
          centres_interet: profile.centres_interet || [],
        };
        const { data } = await api.patch("/tourists/me/", payload);
        setProfile(data.tourist || null);
      }
      setPhotoFile(null);
      setFeedback("Profil mis a jour.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour impossible"));
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return <div className="text-muted">Chargement du profil...</div>;
  }

  const displayName = `${profile.prenom || ""} ${profile.nom || ""}`.trim() || "Touriste";
  const photoUrl = photoPreview || resolvePhotoUrl(profile.photo_profil);

  return (
    <div className="tourist-profile">
      {feedback && <div className="alert alert-info">{feedback}</div>}
      <div className="tourist-hero">
        <div className="tourist-card">
          <div className="tourist-photo">
            {photoUrl ? <img src={photoUrl} alt="Profil" /> : <span>{displayName.charAt(0)}</span>}
          </div>
          <div>
            <h2>{displayName}</h2>
            <div className="text-muted">{profile.email}</div>
          </div>
          <div className="ms-auto">
            <label className="btn btn-outline-success btn-sm">
              Changer photo
              <input type="file" hidden accept="image/*" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
            </label>
          </div>
        </div>
      </div>

      <div className="row g-4 mt-3">
        <div className="col-lg-7">
          <div className="card guide-panel">
            <div className="card-body">
              <h5>Informations personnelles</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Nom</label>
                  <input className="form-control" value={profile.nom || ""} onChange={(e) => updateField("nom", e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Prenom</label>
                  <input className="form-control" value={profile.prenom || ""} onChange={(e) => updateField("prenom", e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Nationalite</label>
                  <input className="form-control" value={profile.nationalite || ""} onChange={(e) => updateField("nationalite", e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Sexe</label>
                  <input className="form-control" value={profile.sexe || ""} onChange={(e) => updateField("sexe", e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Telephone</label>
                  <input className="form-control" value={profile.telephone || ""} onChange={(e) => updateField("telephone", e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Pays de residence</label>
                  <input className="form-control" value={profile.pays_residence || ""} onChange={(e) => updateField("pays_residence", e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card guide-panel">
            <div className="card-body">
              <h5>Langue preferee</h5>
              <select
                className="form-select"
                value={profile.langue_preferee || ""}
                onChange={(e) => updateField("langue_preferee", e.target.value)}
              >
                <option value="">Choisir</option>
                {languageOptions.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="card guide-panel mt-4">
            <div className="card-body">
              <h5>Centres d'interet</h5>
              <div className="d-flex flex-wrap gap-2">
                {interestOptions.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={`btn btn-sm ${profile.centres_interet?.includes(item) ? "btn-success" : "btn-outline-success"}`}
                    onClick={() => toggleInterest(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 d-flex justify-content-end">
        <button className="btn btn-success" type="button" onClick={saveProfile} disabled={saving}>
          {saving ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}

export default TouristProfile;
