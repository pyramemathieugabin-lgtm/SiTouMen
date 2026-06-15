import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { MapContainer, Marker, TileLayer, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import { useAuth } from "../context/AuthContext";
import { interestOptions, languageOptions, specialties } from "../data/platformData";
import "./css/Connexion.css";

L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const DEFAULT_POSITION = { lat: -18.8792, lng: 47.5079 };
const professionalSkillOptions = [
  "Securite des touristes",
  "Premiers secours",
  "Gestion des risques",
  "Communication multilingue",
  "Animation culturelle",
  "Organisation de circuits",
];

const initialFormState = {
  userType: "touriste",
  nom: "",
  prenom: "",
  sexe: "",
  dateNaissance: "",
  telephone: "",
  email: "",
  password: "",
  photoProfilOriginalFile: null,
  photoProfilFile: null,
  localisation: "",
  localisationLat: DEFAULT_POSITION.lat,
  localisationLng: DEFAULT_POSITION.lng,
  languesParlees: [],
  experience: "",
  specialite: "",
  description: "",
  licenceGuide: "",
  telephoneWhatsapp: "",
  assuranceProfessionnelle: "",
  certificationGuide: "",
  specialisationTouristique: "",
  competencesProfessionnelles: [],
  experiencesProfessionnellesText: "",
  experiencesProfessionnelles: [],
  prix: "",
  nationalite: "",
  languePreferee: "",
  paysResidence: "",
  centresInteret: [],
};

function LocationPicker({ position, onChange }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });

  return (
    <Marker
      position={[position.lat, position.lng]}
      draggable
      eventHandlers={{
        dragend: (event) => {
          const marker = event.target;
          const latlng = marker.getLatLng();
          onChange({ lat: latlng.lat, lng: latlng.lng });
        },
      }}
    />
  );
}

function MapRecenter({ position }) {
  const map = useMap();
  useEffect(() => {
    map.setView([position.lat, position.lng], map.getZoom(), { animate: true });
  }, [map, position.lat, position.lng]);
  return null;
}

function Connexion() {
  const [isLogin, setIsLogin] = useState(true);
  const [registerStep, setRegisterStep] = useState(1);
  const [formData, setFormData] = useState(initialFormState);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [cropState, setCropState] = useState({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    baseScale: 1,
    imgWidth: 0,
    imgHeight: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [locationAddress, setLocationAddress] = useState("");
  const [locationStatus, setLocationStatus] = useState("");

  const navigate = useNavigate();
  const { login, register } = useAuth();

  const isGuide = useMemo(() => formData.userType === "guide", [formData.userType]);
  const totalSteps = 4;
  const cropBoxSize = 200;
  const guideFormalChecklist = [
    !!formData.experience,
    !!formData.specialite,
    !!formData.specialisationTouristique,
    !!formData.licenceGuide,
    !!formData.telephoneWhatsapp,
    !!formData.assuranceProfessionnelle,
    !!formData.certificationGuide,
    (formData.languesParlees || []).length > 0,
    (formData.competencesProfessionnelles || []).length > 0,
    !!formData.description,
    !!(formData.experiencesProfessionnellesText || "").trim(),
  ];
  const guideFormalCompletedCount = guideFormalChecklist.filter(Boolean).length;
  const guideFormalCompletion = Math.round((guideFormalCompletedCount / guideFormalChecklist.length) * 100);

  useEffect(() => {
    if (!formData.photoProfilOriginalFile) {
      setPhotoPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(formData.photoProfilOriginalFile);
    setPhotoPreviewUrl(objectUrl);

    const img = new Image();
    img.onload = () => {
      const baseScale = Math.max(cropBoxSize / img.width, cropBoxSize / img.height);
      setCropState({
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        baseScale,
        imgWidth: img.width,
        imgHeight: img.height,
      });
    };
    img.src = objectUrl;

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [formData.photoProfilOriginalFile]);

  useEffect(() => {
    if (!isGuide) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${formData.localisationLat}&lon=${formData.localisationLng}`,
          {
            signal: controller.signal,
            headers: {
              "Accept": "application/json",
            },
          }
        );
        if (!response.ok) return;
        const data = await response.json();
        const address = data?.display_name || "";
        setLocationAddress(address);
        setFormData((prev) => ({
          ...prev,
          localisation: address,
        }));
      } catch {
        // ignore
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [formData.localisationLat, formData.localisationLng, isGuide]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFormData((prev) => ({
      ...prev,
      photoProfilOriginalFile: file,
      photoProfilFile: null,
    }));
  };

  const onMultiChange = (name, value) => {
    setFormData((prev) => {
      const current = prev[name] || [];
      const exists = current.includes(value);
      return {
        ...prev,
        [name]: exists ? current.filter((item) => item !== value) : [...current, value],
      };
    });
  };

  const handleLocationChange = (position) => {
    setFormData((prev) => ({
      ...prev,
      localisationLat: position.lat,
      localisationLng: position.lng,
    }));
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus("Geolocalisation non disponible sur ce navigateur.");
      return;
    }

    setLocationStatus("Localisation en cours...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleLocationChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationStatus("Position actuelle appliquee.");
      },
      () => {
        setLocationStatus("Impossible de recuperer la position actuelle.");
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
      }
    );
  };

  const validateStep = (step) => {
    if (step === 1) {
      if (!formData.nom || !formData.prenom || !formData.email || !formData.userType) {
        return "Etape 1: nom, prenom, email et type utilisateur sont obligatoires.";
      }
    }

    if (step === 2) {
      if (!formData.telephone || !formData.password || !formData.photoProfilOriginalFile) {
        return "Etape 2: telephone, mot de passe et photo de profil sont obligatoires.";
      }
    }

    if (step === 3) {
      if (isGuide) {
        if (!formData.sexe || !formData.dateNaissance || !formData.localisation) {
          return "Etape 3 (guide): sexe, date de naissance et localisation sont obligatoires.";
        }
      } else if (!formData.nationalite || !formData.languePreferee || !formData.paysResidence) {
        return "Etape 3 (touriste): nationalite, langue preferee et pays de residence sont obligatoires.";
      }
    }

    if (step === 4) {
      if (isGuide) {
        if (
          !formData.experience ||
          !formData.specialite ||
          !formData.specialisationTouristique ||
          !formData.description ||
          !formData.licenceGuide ||
          !formData.telephoneWhatsapp ||
          !formData.assuranceProfessionnelle ||
          !formData.certificationGuide ||
          !formData.languesParlees.length ||
          !formData.competencesProfessionnelles.length ||
          !formData.experiencesProfessionnellesText.trim()
        ) {
          return "Etape 4 (guide): complete toutes les informations professionnelles obligatoires.";
        }
      } else if (!formData.centresInteret.length) {
        return "Etape 4 (touriste): selectionne au moins un centre d'interet.";
      }
    }

    return null;
  };

  const goNextStep = () => {
    const error = validateStep(registerStep);
    if (error) {
      Swal.fire("Erreur", error, "error");
      return;
    }
    setRegisterStep((prev) => Math.min(totalSteps, prev + 1));
  };

  const goPrevStep = () => {
    setRegisterStep((prev) => Math.max(1, prev - 1));
  };

  const clampOffsets = (nextOffsetX, nextOffsetY, nextZoom = cropState.zoom) => {
    const scale = cropState.baseScale * nextZoom;
    const maxX = Math.max(0, (cropState.imgWidth * scale - cropBoxSize) / 2);
    const maxY = Math.max(0, (cropState.imgHeight * scale - cropBoxSize) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffsetX)),
      y: Math.min(maxY, Math.max(-maxY, nextOffsetY)),
    };
  };

  const handleZoomChange = (value) => {
    const zoom = Number(value);
    const clamped = clampOffsets(cropState.offsetX, cropState.offsetY, zoom);
    setCropState((prev) => ({
      ...prev,
      zoom,
      offsetX: clamped.x,
      offsetY: clamped.y,
    }));
  };

  const startDrag = (e) => {
    if (!photoPreviewUrl) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setDragOrigin({ x: cropState.offsetX, y: cropState.offsetY });
  };

  const onDrag = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    const next = clampOffsets(dragOrigin.x + dx, dragOrigin.y + dy);
    setCropState((prev) => ({ ...prev, offsetX: next.x, offsetY: next.y }));
  };

  const stopDrag = () => {
    if (isDragging) {
      setIsDragging(false);
    }
  };

  const createCroppedPhotoFile = async () => {
    if (!formData.photoProfilOriginalFile || !photoPreviewUrl) return null;

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = cropBoxSize;
        canvas.height = cropBoxSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        const scale = cropState.baseScale * cropState.zoom;
        const drawWidth = img.width * scale;
        const drawHeight = img.height * scale;
        const drawX = cropBoxSize / 2 - drawWidth / 2 + cropState.offsetX;
        const drawY = cropBoxSize / 2 - drawHeight / 2 + cropState.offsetY;

        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, cropBoxSize, cropBoxSize);
        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(null);
              return;
            }
            const file = new File([blob], "photo_profil.jpg", { type: "image/jpeg" });
            resolve(file);
          },
          "image/jpeg",
          0.92
        );
      };
      img.src = photoPreviewUrl;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLogin) {
      if (!formData.email || !formData.password) {
        Swal.fire("Erreur", "Email et mot de passe obligatoires.", "error");
        return;
      }

      const result = await login(formData.email, formData.password);
      if (!result.success) {
        Swal.fire("Erreur", result.error || "Connexion impossible", "error");
        return;
      }

      Swal.fire("Succes", "Connexion reussie.", "success").then(() => {
        if (result.user.role === "admin") {
          navigate("/admin");
          return;
        }
        if (result.user.role === "guide") {
          navigate("/espace-guide");
          return;
        }
        navigate("/recherche-guide");
      });
      return;
    }

    if (registerStep < totalSteps) {
      goNextStep();
      return;
    }

    const finalError = validateStep(registerStep);
    if (finalError) {
      Swal.fire("Erreur", finalError, "error");
      return;
    }

    const croppedFile = await createCroppedPhotoFile();
    if (!croppedFile) {
      Swal.fire("Erreur", "Impossible de traiter la photo de profil.", "error");
      return;
    }

    const experiencesProfessionnelles = (formData.experiencesProfessionnellesText || "")
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);

    const result = await register({
      ...formData,
      photoProfilFile: croppedFile,
      experiencesProfessionnelles,
    });
    if (!result.success) {
      Swal.fire("Erreur", result.error || "Inscription impossible", "error");
      return;
    }

    Swal.fire("Succes", "Inscription reussie.", "success").then(() => {
      if (result.user.role === "guide") {
        navigate("/espace-guide");
      } else {
        navigate("/recherche-guide");
      }
    });
  };

  const switchMode = (loginMode) => {
    setIsLogin(loginMode);
    setRegisterStep(1);
  };

  const renderRegisterStep = () => {
    if (registerStep === 1) {
      return (
        <>
          <div className="mb-3">
            <label className="form-label fw-bold">Je suis</label>
            <select className="form-select" name="userType" value={formData.userType} onChange={onChange}>
              <option value="touriste">Touriste</option>
              <option value="guide">Guide touristique</option>
            </select>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-bold">Nom</label>
              <input className="form-control" name="nom" value={formData.nom} onChange={onChange} />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-bold">Prenom</label>
              <input className="form-control" name="prenom" value={formData.prenom} onChange={onChange} />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Email</label>
            <input type="email" className="form-control" name="email" value={formData.email} onChange={onChange} />
          </div>
        </>
      );
    }

    if (registerStep === 2) {
      const scale = cropState.baseScale * cropState.zoom;
      const imageStyle = {
        width: cropState.imgWidth ? `${cropState.imgWidth * scale}px` : "auto",
        height: cropState.imgHeight ? `${cropState.imgHeight * scale}px` : "auto",
        transform: `translate(${cropState.offsetX}px, ${cropState.offsetY}px)`,
      };

      return (
        <>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-bold">Telephone</label>
              <input className="form-control" name="telephone" value={formData.telephone} onChange={onChange} />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-bold">Mot de passe</label>
              <input type="password" className="form-control" name="password" value={formData.password} onChange={onChange} />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Photo de profil (import)</label>
            <input className="form-control" type="file" accept="image/png,image/jpeg,image/jpg,image/webp" onChange={onFileChange} />
            {formData.photoProfilOriginalFile && (
              <small className="text-muted d-block mt-2">Fichier selectionne: {formData.photoProfilOriginalFile.name}</small>
            )}
          </div>

          {photoPreviewUrl && (
            <div className="mb-3 text-center">
              <div
                onMouseDown={startDrag}
                onMouseMove={onDrag}
                onMouseUp={stopDrag}
                onMouseLeave={stopDrag}
                style={{
                  width: cropBoxSize,
                  height: cropBoxSize,
                  margin: "0 auto",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "3px solid #198754",
                  position: "relative",
                  cursor: isDragging ? "grabbing" : "grab",
                  background: "#f1f3f5",
                }}
              >
                <img
                  src={photoPreviewUrl}
                  alt="Apercu photo profil"
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    transform: `translate(-50%, -50%) ${imageStyle.transform}`,
                    width: imageStyle.width,
                    height: imageStyle.height,
                    userSelect: "none",
                    pointerEvents: "none",
                  }}
                />
              </div>
              <div className="mt-2">
                <small className="text-muted">Glisse l'image pour ajuster la position</small>
              </div>
              <div className="mt-3 text-start">
                <label className="form-label fw-bold">Zoom</label>
                <input
                  type="range"
                  className="form-range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={cropState.zoom}
                  onChange={(e) => handleZoomChange(e.target.value)}
                />
              </div>
            </div>
          )}
        </>
      );
    }

    if (registerStep === 3 && isGuide) {
      return (
        <>
          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <label className="form-label fw-bold">Sexe</label>
              <select className="form-select" name="sexe" value={formData.sexe} onChange={onChange}>
                <option value="">Choisir</option>
                <option value="Homme">Homme</option>
                <option value="Femme">Femme</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Date naissance</label>
              <input type="date" className="form-control" name="dateNaissance" value={formData.dateNaissance} onChange={onChange} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Localisation</label>
              <input className="form-control" name="localisation" value={locationAddress} onChange={onChange} readOnly />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Choisis ta position exacte sur la carte</label>
            <div style={{ height: 260, borderRadius: 12, overflow: "hidden", border: "1px solid #ced4da" }}>
              <MapContainer center={[formData.localisationLat, formData.localisationLng]} zoom={13} style={{ height: "100%", width: "100%" }}>
                <TileLayer
                  attribution='&copy; OpenStreetMap contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapRecenter position={{ lat: formData.localisationLat, lng: formData.localisationLng }} />
                <LocationPicker position={{ lat: formData.localisationLat, lng: formData.localisationLng }} onChange={handleLocationChange} />
              </MapContainer>
            </div>
            <div className="d-flex flex-column flex-md-row gap-2 mt-2">
              <button type="button" className="btn btn-outline-success" onClick={useCurrentLocation}>
                Utiliser ma position actuelle
              </button>
              {locationStatus && <small className="text-muted align-self-center">{locationStatus}</small>}
            </div>
            {locationAddress && (
              <small className="text-muted d-block mt-2">Adresse detectee: {locationAddress}</small>
            )}
          </div>
        </>
      );
    }

    if (registerStep === 3 && !isGuide) {
      return (
        <>
          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <label className="form-label fw-bold">Nationalite</label>
              <input className="form-control" name="nationalite" value={formData.nationalite} onChange={onChange} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Sexe (optionnel)</label>
              <input className="form-control" name="sexe" value={formData.sexe} onChange={onChange} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Pays de residence</label>
              <input className="form-control" name="paysResidence" value={formData.paysResidence} onChange={onChange} />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Langue preferee</label>
            <select className="form-select" name="languePreferee" value={formData.languePreferee} onChange={onChange}>
              <option value="">Choisir</option>
              {languageOptions.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </>
      );
    }

    if (registerStep === 4 && isGuide) {
      return (
        <div className="guide-onboarding-layout">
          <div className="guide-onboarding-summary">
            <div className="guide-onboarding-summary-label">Dossier professionnel</div>
            <div className="guide-onboarding-summary-value">{guideFormalCompletion}%</div>
            <div className="guide-onboarding-summary-sub">
              {guideFormalCompletedCount}/{guideFormalChecklist.length} elements completes
            </div>
          </div>
          <div className="guide-onboarding-form">
          <div className="guide-onboarding-section-title">Positionnement professionnel</div>
          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <label className="form-label fw-bold">Experience (annees)</label>
              <input type="number" min="0" className="form-control" name="experience" value={formData.experience} onChange={onChange} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Prix (par visite)</label>
              <input type="number" min="0" className="form-control" name="prix" value={formData.prix} onChange={onChange} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold">Specialite</label>
              <select className="form-select" name="specialite" value={formData.specialite} onChange={onChange}>
                <option value="">Choisir</option>
                {specialties.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Specialisation touristique</label>
            <input
              className="form-control"
              name="specialisationTouristique"
              placeholder="Ex: ecotourisme, patrimoine, aventure..."
              value={formData.specialisationTouristique}
              onChange={onChange}
            />
          </div>

          <div className="guide-onboarding-section-title">Langues et competences</div>
          <div className="mb-3">
            <label className="form-label fw-bold">Langues parlees</label>
            <div className="d-flex flex-wrap gap-2 guide-onboarding-chip-group">
              {languageOptions.map((lang) => (
                <button
                  type="button"
                  key={lang}
                  className={`btn btn-sm ${formData.languesParlees.includes(lang) ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => onMultiChange("languesParlees", lang)}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Competences professionnelles</label>
            <div className="d-flex flex-wrap gap-2 guide-onboarding-chip-group">
              {professionalSkillOptions.map((skill) => (
                <button
                  type="button"
                  key={skill}
                  className={`btn btn-sm ${formData.competencesProfessionnelles.includes(skill) ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => onMultiChange("competencesProfessionnelles", skill)}
                >
                  {skill}
                </button>
              ))}
            </div>
          </div>

          <div className="guide-onboarding-section-title">Conformite et preuves</div>
          <div className="mb-3">
            <label className="form-label fw-bold">Numero de carte professionnelle</label>
            <input className="form-control" name="licenceGuide" value={formData.licenceGuide} onChange={onChange} />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-bold">Contact WhatsApp (obligatoire)</label>
              <input
                className="form-control"
                name="telephoneWhatsapp"
                placeholder="Ex: +261341234567"
                value={formData.telephoneWhatsapp}
                onChange={onChange}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-bold">Assurance professionnelle</label>
              <input
                className="form-control"
                name="assuranceProfessionnelle"
                placeholder="Compagnie / numero de police"
                value={formData.assuranceProfessionnelle}
                onChange={onChange}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-bold">Certification guide</label>
              <input
                className="form-control"
                name="certificationGuide"
                placeholder="Reference de certification"
                value={formData.certificationGuide}
                onChange={onChange}
              />
            </div>
          </div>

          <div className="guide-onboarding-section-title">Profil et experiences</div>
          <div className="mb-3">
            <label className="form-label fw-bold">Presentation personnelle</label>
            <textarea className="form-control" rows="3" name="description" value={formData.description} onChange={onChange} />
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold">Experiences professionnelles (type CV)</label>
            <textarea
              className="form-control"
              rows="4"
              name="experiencesProfessionnellesText"
              placeholder={"Une experience par ligne\nEx: 2021-2024 - Guide au Parc Andasibe"}
              value={formData.experiencesProfessionnellesText}
              onChange={onChange}
            />
          </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mb-3">
        <label className="form-label fw-bold">Centres d'interet</label>
        <div className="d-flex flex-wrap gap-2">
          {interestOptions.map((item) => (
            <button
              type="button"
              key={item}
              className={`btn btn-sm ${formData.centresInteret.includes(item) ? "btn-success" : "btn-outline-success"}`}
              onClick={() => onMultiChange("centresInteret", item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-gradient min-vh-100 d-flex align-items-center py-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-8">
            <div className="card shadow-lg border-0">
              <div className="card-body p-4 p-md-5">
                <ul className="nav nav-pills nav-fill mb-4" role="tablist">
                  <li className="nav-item">
                    <button className={`nav-link ${isLogin ? "active" : ""}`} onClick={() => switchMode(true)}>
                      Se connecter
                    </button>
                  </li>
                  <li className="nav-item">
                    <button className={`nav-link ${!isLogin ? "active" : ""}`} onClick={() => switchMode(false)}>
                      S'inscrire
                    </button>
                  </li>
                </ul>

                <form onSubmit={handleSubmit}>
                  {isLogin ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-bold">Email</label>
                        <input type="email" className="form-control" name="email" value={formData.email} onChange={onChange} />
                      </div>

                      <div className="mb-4">
                        <label className="form-label fw-bold">Mot de passe</label>
                        <input type="password" className="form-control" name="password" value={formData.password} onChange={onChange} />
                      </div>

                      <button type="submit" className="btn btn-success w-100 fw-bold">
                        Se connecter
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <span className="fw-bold">Etape {registerStep}/{totalSteps}</span>
                        <small className="text-muted">Inscription progressive</small>
                      </div>

                      {renderRegisterStep()}

                      <div className="d-flex gap-2">
                        <button type="button" className="btn btn-outline-secondary" onClick={goPrevStep} disabled={registerStep === 1}>
                          Precedent
                        </button>
                        <button type="submit" className="btn btn-success flex-grow-1 fw-bold">
                          {registerStep < totalSteps ? "Suivant" : "Creer mon compte"}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </div>
            </div>

            <div className="alert alert-info mt-4" role="alert">
              <small>
                <strong>Compte admin de demonstration:</strong> admin@sitoumen.mg / admin123
              </small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Connexion;
