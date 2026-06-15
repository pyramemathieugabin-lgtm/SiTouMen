
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapContainer, Marker, TileLayer, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useAuth } from "../context/AuthContext";
import { api, extractErrorMessage } from "../services/api";
import { languageOptions, specialties } from "../data/platformData";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");

L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const DEFAULT_POSITION = { lat: -18.8792, lng: 47.5079 };

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Avr", "Mai", "Juin", "Juil", "Aout", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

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

function buildOsmStaticMapUrl(lat, lng, size = "420x180", zoom = 14) {
  if (lat === "" || lng === "" || lat === null || lng === null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
    return "";
  }
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${safeLat},${safeLng}&zoom=${zoom}&size=${size}&markers=${safeLat},${safeLng},red-pushpin`;
}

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


function TagInput({ label, values, onChange, placeholder }) {
  const [inputValue, setInputValue] = useState("");

  const addTag = (raw) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (values.includes(cleaned)) return;
    onChange([...values, cleaned]);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(inputValue);
      setInputValue("");
    }
  };

  const handleBlur = () => {
    if (!inputValue.trim()) return;
    addTag(inputValue);
    setInputValue("");
  };

  const removeTag = (tag) => {
    onChange(values.filter((item) => item !== tag));
  };

  return (
    <div>
      {label && <label className="form-label">{label}</label>}
      <div className="tag-input">
        {values.map((tag) => (
          <span key={tag} className="tag-chip">
            {tag}
            <button type="button" className="tag-remove" onClick={() => removeTag(tag)}>
              ×
            </button>
          </span>
        ))}
        <input
          className="tag-input-field"
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          placeholder={placeholder}
        />
      </div>
      <small className="text-muted">Appuyez sur Entree ou virgule pour ajouter.</small>
    </div>
  );
}

function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className={`sitoumen-toast ${toast.type || "success"}`}>
      <div>{toast.message}</div>
      <button type="button" onClick={onClose}>×</button>
    </div>
  );
}

function ConfirmModal({ open, title, description, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="sitoumen-modal-backdrop">
      <div className="sitoumen-modal">
        <h5>{title}</h5>
        <p>{description}</p>
        <div className="modal-actions">
          <button className="btn btn-outline-secondary" onClick={onCancel}>Annuler</button>
          <button className="btn btn-danger" onClick={onConfirm}>Supprimer</button>
        </div>
      </div>
    </div>
  );
}

function StatIcon({ type }) {
  if (type === "calendar") {
    return (
      <svg viewBox="0 0 24 24" className="stat-icon" aria-hidden="true">
        <rect x="3" y="4" width="18" height="17" rx="3" fill="currentColor" />
        <rect x="3" y="8" width="18" height="2" fill="#ffffff" opacity="0.6" />
      </svg>
    );
  }
  if (type === "trend") {
    return (
      <svg viewBox="0 0 24 24" className="stat-icon" aria-hidden="true">
        <path d="M4 18l6-6 4 4 6-7" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <circle cx="18" cy="5" r="3" fill="#ffffff" />
      </svg>
    );
  }
  if (type === "ticket") {
    return (
      <svg viewBox="0 0 24 24" className="stat-icon" aria-hidden="true">
        <path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z" fill="currentColor" />
        <path d="M9 8v8" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="stat-icon" aria-hidden="true">
      <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.3L12 17l-5.6 3 1.1-6.3-4.5-4.4 6.2-.9z" fill="currentColor" />
    </svg>
  );
}

function EspaceGuide() {
  const { user, visitRequests, fetchMyVisitRequests, updateVisitRequestStatus } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "dashboard";
  const [feedback, setFeedback] = useState("");
  const [guideProfile, setGuideProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [draftDescription, setDraftDescription] = useState("");
  const [draftLangues, setDraftLangues] = useState([]);
  const [draftCompetences, setDraftCompetences] = useState([]);
  const [draftPrix, setDraftPrix] = useState("");
  const [draftSpecialite, setDraftSpecialite] = useState("");
  const [draftExperience, setDraftExperience] = useState("");
  const [draftSpecialisationTouristique, setDraftSpecialisationTouristique] = useState("");
  const [draftEmail, setDraftEmail] = useState("");
  const [draftPassword, setDraftPassword] = useState("");
  const [draftAssurance, setDraftAssurance] = useState("");
  const [draftWhatsapp, setDraftWhatsapp] = useState("");
  const [draftCertification, setDraftCertification] = useState("");
  const [draftLicenceGuide, setDraftLicenceGuide] = useState("");
  const [draftExperiencesPro, setDraftExperiencesPro] = useState([]);
  const [settingsSection, setSettingsSection] = useState("personal");
  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmPhoto, setConfirmPhoto] = useState(null);
  const [draggingIndex, setDraggingIndex] = useState(null);
  const [reviewsData, setReviewsData] = useState({ reviews: [], average: 0, count: 0 });
  const [reservationDate, setReservationDate] = useState("");
  const [reservationStatus, setReservationStatus] = useState("tous");
  const [reservationScope, setReservationScope] = useState("tout");
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarMode, setCalendarMode] = useState("month");
  const [selectedCalendarDay, setSelectedCalendarDay] = useState(null);
  const [calendarStatusFilter, setCalendarStatusFilter] = useState("tous");
  const getInitialGuideLieu = () => ({ nom: "", description: "", existingPhotos: [], photoFiles: [] });
  const getInitialSiteForm = () => ({
    admin_site_id: "",
    nom: "",
    description: "",
    description_guide: "",
    photoExisting: "",
    photoFile: null,
    categories: [],
    localisation: "",
    localisation_url: "",
    localisation_lat: "",
    localisation_lng: "",
    place_id: "",
    maps_url: "",
    lieux_visite: [getInitialGuideLieu()],
    prix_visite: "",
    duree_visite: "",
  });
  const getInitialCircuitForm = () => ({
    nom: "",
    description: "",
    site_ids: [],
    duree_totale: "",
    programme: "",
    prix: "",
    date_creation: "",
    statut: "actif",
  });
  const [touristSites, setTouristSites] = useState([]);
  const [loadingTouristSites, setLoadingTouristSites] = useState(false);
  const [savingTouristSite, setSavingTouristSite] = useState(false);
  const [editingTouristSiteId, setEditingTouristSiteId] = useState(null);
  const [touristSiteForm, setTouristSiteForm] = useState(() => getInitialSiteForm());
  const [showTouristSiteForm, setShowTouristSiteForm] = useState(false);
  const [circuits, setCircuits] = useState([]);
  const [loadingCircuits, setLoadingCircuits] = useState(false);
  const [savingCircuit, setSavingCircuit] = useState(false);
  const [editingCircuitId, setEditingCircuitId] = useState(null);
  const [circuitForm, setCircuitForm] = useState(() => getInitialCircuitForm());
  const [showCircuitForm, setShowCircuitForm] = useState(false);
  const [uploadingCircuitId, setUploadingCircuitId] = useState(null);
  const [siteSearchQuery, setSiteSearchQuery] = useState("");
  const [siteSearchResults, setSiteSearchResults] = useState([]);
  const [adminSiteCatalogue, setAdminSiteCatalogue] = useState([]);

  useEffect(() => {
    const run = async () => {
      const result = await fetchMyVisitRequests();
      if (!result.success) {
        setFeedback(result.error);
      }
    };
    run();
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      setLoadingProfile(true);
      try {
        const { data } = await api.get("/guides/me/");
        setGuideProfile(data.guide || null);
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement du profil impossible"));
      } finally {
        setLoadingProfile(false);
      }
    };
    loadProfile();
  }, []);

  useEffect(() => {
    if (!guideProfile) return;
    setDraftDescription(guideProfile.description || "");
    setDraftLangues(guideProfile.langues_parlees || []);
    setDraftCompetences(guideProfile.competences || []);
    setDraftPrix(guideProfile.prix ?? "");
    setDraftSpecialite(guideProfile.specialite || "");
    setDraftExperience(guideProfile.experience ?? "");
    setDraftSpecialisationTouristique(guideProfile.specialisation_touristique || guideProfile.specialite || "");
    setDraftEmail(guideProfile.email || user?.email || "");
    setDraftPassword("");
    setDraftAssurance(guideProfile.assurance_professionnelle || "");
    setDraftWhatsapp(guideProfile.telephone_whatsapp || guideProfile.telephone || user?.telephone || "");
    setDraftCertification(guideProfile.certification_guide || "");
    setDraftLicenceGuide(guideProfile.licence_guide || "");
    setDraftExperiencesPro(Array.isArray(guideProfile.experiences_professionnelles) ? guideProfile.experiences_professionnelles : []);
  }, [guideProfile]);

  useEffect(() => {
    const loadReviews = async () => {
      if (!guideProfile?._id) return;
      try {
        const { data } = await api.get(`/reviews/guide/${guideProfile._id}/`);
        setReviewsData({
          reviews: data.reviews || [],
          average: data.average || 0,
          count: data.count || 0,
        });
      } catch (error) {
        setFeedback(extractErrorMessage(error, "Chargement des avis impossible"));
      }
    };
    loadReviews();
  }, [guideProfile?._id]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timeout);
  }, [toast]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  const pendingIdsRef = useRef(new Set());

  useEffect(() => {
    if (user?.role !== "guide") return;
    const pending = visitRequests.filter((req) => req.statut === "en_attente");
    const nextIds = new Set(pending.map((req) => req.id));
    const previousIds = pendingIdsRef.current;
    const newOnes = pending.filter((req) => !previousIds.has(req.id));
    if (newOnes.length > 0 && previousIds.size > 0) {
      const last = newOnes[0];
      const label = last.otherUser
        ? `${last.otherUser.prenom || ""} ${last.otherUser.nom || ""}`.trim()
        : "Un touriste";
      showToast(`Nouvelle reservation de ${label}.`, "success");
    }
    pendingIdsRef.current = nextIds;
  }, [visitRequests, user?.role]);

  const resetCircuitForm = () => {
    setCircuitForm(getInitialCircuitForm());
    setEditingCircuitId(null);
    setShowCircuitForm(false);
  };

  const openCreateCircuitForm = () => {
    setCircuitForm(getInitialCircuitForm());
    setEditingCircuitId(null);
    setShowCircuitForm(true);
  };

  const resetTouristSiteForm = () => {
    setTouristSiteForm(getInitialSiteForm());
    setEditingTouristSiteId(null);
    setSiteSearchQuery("");
    setSiteSearchResults([]);
    setSiteLocationStatus("");
    setShowTouristSiteForm(false);
  };

  const openCreateTouristSiteForm = () => {
    setTouristSiteForm(getInitialSiteForm());
    setEditingTouristSiteId(null);
    setSiteSearchQuery("");
    setSiteSearchResults([]);
    setSiteLocationStatus("");
    setShowTouristSiteForm(true);
  };

  const loadTouristSites = async () => {
    setLoadingTouristSites(true);
    try {
      const { data } = await api.get("/guides/me/sites-touristiques/");
      setTouristSites(data.sites_touristiques || []);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement des sites touristiques impossible"));
    } finally {
      setLoadingTouristSites(false);
    }
  };

  const loadAdminSiteCatalogue = async () => {
    try {
      const { data } = await api.get("/guides/sites-touristiques/catalogue/");
      setAdminSiteCatalogue(data.sites_touristiques || []);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement des sites admin impossible"));
    }
  };

  const loadCircuits = async () => {
    setLoadingCircuits(true);
    try {
      const { data } = await api.get("/guides/me/circuits/");
      setCircuits(data.circuits || []);
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Chargement des circuits impossible"));
    } finally {
      setLoadingCircuits(false);
    }
  };

  useEffect(() => {
    if (activeTab === "circuits") {
      loadCircuits();
      loadTouristSites();
      setShowCircuitForm(false);
      return;
    }
    if (activeTab === "sites-touristiques") {
      loadTouristSites();
      loadAdminSiteCatalogue();
      setShowTouristSiteForm(false);
    }
  }, [activeTab]);

  const updateCircuitField = (field, value) => {
    setCircuitForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateTouristSiteField = (field, value) => {
    setTouristSiteForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateGuideLieuField = (index, field, value) => {
    setTouristSiteForm((prev) => ({
      ...prev,
      lieux_visite: (prev.lieux_visite || []).map((lieu, idx) => (idx === index ? { ...lieu, [field]: value } : lieu)),
    }));
  };

  const addGuideLieu = () => {
    setTouristSiteForm((prev) => ({
      ...prev,
      lieux_visite: [...(prev.lieux_visite || []), getInitialGuideLieu()],
    }));
  };

  const removeGuideLieu = (index) => {
    setTouristSiteForm((prev) => ({
      ...prev,
      lieux_visite: (prev.lieux_visite || []).filter((_, idx) => idx !== index),
    }));
  };

  const onSelectAdminSiteTemplate = (adminSiteId) => {
    updateTouristSiteField("admin_site_id", adminSiteId);
    const selected = adminSiteCatalogue.find((site) => String(site._id) === String(adminSiteId));
    if (!selected) return;

    setTouristSiteForm((prev) => ({
      ...prev,
      admin_site_id: adminSiteId,
      nom: selected.nom || "",
      description: selected.description || "",
      description_guide: prev.description_guide || "",
      photoExisting: "",
      photoFile: null,
      categories: selected.categories || [],
      localisation: selected.localisation || "",
      localisation_url: selected.localisation_url || "",
      localisation_lat: selected.localisation_lat ?? "",
      localisation_lng: selected.localisation_lng ?? "",
      place_id: selected.place_id || "",
      maps_url: selected.maps_url || "",
      lieux_visite: Array.isArray(selected.lieux_visite) && selected.lieux_visite.length > 0
        ? selected.lieux_visite.map((lieu) => ({
            nom: lieu.nom || "",
            description: lieu.description || "",
            existingPhotos: [],
            photoFiles: [],
          }))
        : [getInitialGuideLieu()],
    }));
    setSiteSearchQuery(selected.localisation || "");
  };

  const toggleCircuitSite = (siteId) => {
    setCircuitForm((prev) => {
      const exists = prev.site_ids.includes(siteId);
      return {
        ...prev,
        site_ids: exists ? prev.site_ids.filter((id) => id !== siteId) : [...prev.site_ids, siteId],
      };
    });
  };

  const [siteLocationStatus, setSiteLocationStatus] = useState("");

  const reverseGeocode = async (lat, lng) => {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { "Accept-Language": "fr" } }
    );
    const data = await response.json();
    return data?.display_name || "";
  };

  const forwardGeocode = async (query) => {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(query)}`,
      { headers: { "Accept-Language": "fr" } }
    );
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  };

  const handleSiteMapChange = async (coords) => {
    const lat = coords.lat;
    const lng = coords.lng;
    updateTouristSiteField("localisation_lat", lat);
    updateTouristSiteField("localisation_lng", lng);
    const mapsUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
    updateTouristSiteField("maps_url", mapsUrl);
    updateTouristSiteField("localisation_url", mapsUrl);

    try {
      const address = await reverseGeocode(lat, lng);
      if (address) {
        updateTouristSiteField("localisation", address);
      }
    } catch (error) {
      setSiteLocationStatus("Adresse non disponible.");
    }
  };

  const handleSiteSearch = async () => {
    const query = siteSearchQuery;
    if (!query || query.trim().length < 3) {
      setSiteLocationStatus("Saisissez au moins 3 caracteres.");
      return;
    }
    setSiteLocationStatus("Recherche en cours...");
    try {
      const results = await forwardGeocode(query.trim());
      setSiteSearchResults(results);
      if (results.length === 0) {
        setSiteLocationStatus("Aucun resultat trouve.");
      } else {
        setSiteLocationStatus("");
      }
    } catch (error) {
      setSiteLocationStatus("Recherche impossible.");
    }
  };

  const handleSelectSearchResult = (item) => {
    const lat = item.lat ? Number(item.lat) : null;
    const lng = item.lon ? Number(item.lon) : null;
    if (lat === null || lng === null) return;
    handleSiteMapChange({ lat, lng });
    updateTouristSiteField("place_id", item.place_id ? String(item.place_id) : "");
    setSiteSearchResults([]);
    setSiteSearchQuery(item.display_name || "");
  };

  const useCurrentLocationForSite = () => {
    if (!navigator.geolocation) {
      setSiteLocationStatus("Geolocalisation non disponible sur ce navigateur.");
      return;
    }

    setSiteLocationStatus("Localisation en cours...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        handleSiteMapChange(coords);
        setSiteLocationStatus("");
      },
      () => {
        setSiteLocationStatus("Impossible de recuperer la position.");
      }
    );
  };

  const startEditTouristSite = (site) => {
    setEditingTouristSiteId(site._id);
    setShowTouristSiteForm(true);
    setTouristSiteForm({
      admin_site_id: site.admin_site_id || "",
      nom: site.nom || "",
      description: site.description || "",
      description_guide: site.description_guide || site.description || "",
      photoExisting: site.photo_site || "",
      photoFile: null,
      categories: site.categories || [],
      localisation: site.localisation || "",
      localisation_url: site.localisation_url || "",
      localisation_lat: site.localisation_lat ?? "",
      localisation_lng: site.localisation_lng ?? "",
      place_id: site.place_id || "",
      maps_url: site.maps_url || "",
      lieux_visite: Array.isArray(site.lieux_visite) && site.lieux_visite.length > 0
        ? site.lieux_visite.map((lieu) => ({
            nom: lieu.nom || "",
            description: lieu.description || "",
            existingPhotos: Array.isArray(lieu.photos) ? lieu.photos : [],
            photoFiles: [],
          }))
        : [getInitialGuideLieu()],
      prix_visite: site.prix_visite ?? "",
      duree_visite: site.duree_visite || "",
    });
    setSiteSearchQuery(site.localisation || "");
    setSiteSearchResults([]);
    setSiteLocationStatus("");
  };

  const handleTouristSiteSubmit = async (event) => {
    event.preventDefault();
    if (!touristSiteForm.admin_site_id) {
      setFeedback("Veuillez choisir un site touristique publie par l'admin.");
      return;
    }
    setSavingTouristSite(true);
    try {
      const payload = new FormData();
      payload.append("admin_site_id", touristSiteForm.admin_site_id || "");
      payload.append("description_guide", touristSiteForm.description_guide || touristSiteForm.description || "");
      payload.append("prix_visite", String(touristSiteForm.prix_visite || ""));
      payload.append("duree_visite", touristSiteForm.duree_visite || "");

      if (touristSiteForm.photoFile) {
        payload.append("photo_site", touristSiteForm.photoFile);
      } else if (touristSiteForm.photoExisting) {
        payload.append("photo_site_existing", touristSiteForm.photoExisting);
      }

      const lieuxMeta = (touristSiteForm.lieux_visite || [])
        .map((lieu) => ({
          nom: (lieu.nom || "").trim(),
          description: (lieu.description || "").trim(),
          existing_photos: Array.isArray(lieu.existingPhotos) ? lieu.existingPhotos : [],
        }))
        .filter((lieu) => lieu.nom);
      payload.append("lieux_meta", JSON.stringify(lieuxMeta));
      (touristSiteForm.lieux_visite || []).forEach((lieu, index) => {
        (lieu.photoFiles || []).forEach((file) => {
          payload.append(`lieu_${index}_photos`, file);
        });
      });

      if (editingTouristSiteId) {
        await api.post(`/guides/me/sites-touristiques/${editingTouristSiteId}/`, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("Site touristique mis a jour.");
      } else {
        await api.post("/guides/me/sites-touristiques/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("Site touristique publie.");
      }
      resetTouristSiteForm();
      await loadTouristSites();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Enregistrement du site touristique impossible"));
    } finally {
      setSavingTouristSite(false);
    }
  };

  const handleDeleteTouristSite = async (siteId) => {
    try {
      await api.delete(`/guides/me/sites-touristiques/${siteId}/`);
      showToast("Site touristique supprime.");
      if (editingTouristSiteId === siteId) {
        resetTouristSiteForm();
      }
      await loadTouristSites();
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression du site touristique impossible"));
    }
  };

  const startEditCircuit = (circuit) => {
    setEditingCircuitId(circuit._id);
    setShowCircuitForm(true);
    setCircuitForm({
      nom: circuit.nom || "",
      description: circuit.description || "",
      site_ids: Array.isArray(circuit.site_ids)
        ? circuit.site_ids
        : (circuit.sites || []).map((site) => site.site_id).filter(Boolean),
      duree_totale: circuit.duree_totale || "",
      programme: circuit.programme || "",
      prix: circuit.prix ?? "",
      date_creation: circuit.date_creation || "",
      statut: circuit.statut || "actif",
    });
  };

  const handleCircuitSubmit = async (event) => {
    event.preventDefault();
    if (!Array.isArray(circuitForm.site_ids) || circuitForm.site_ids.length === 0) {
      setFeedback("Veuillez relier au moins un site touristique existant.");
      return;
    }
    setSavingCircuit(true);
    try {
      const payload = {
        nom: circuitForm.nom,
        description: circuitForm.description,
        site_ids: circuitForm.site_ids,
        duree_totale: circuitForm.duree_totale,
        programme: circuitForm.programme,
        prix: circuitForm.prix,
        date_creation: circuitForm.date_creation || undefined,
        statut: circuitForm.statut,
      };

      if (editingCircuitId) {
        await api.patch(`/guides/me/circuits/${editingCircuitId}/`, payload);
        showToast("Circuit mis a jour.");
      } else {
        await api.post("/guides/me/circuits/", payload);
        showToast("Circuit publie.");
      }

      resetCircuitForm();
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Enregistrement du circuit impossible"));
    } finally {
      setSavingCircuit(false);
    }
  };

  const handleDeleteCircuit = async (circuitId) => {
    try {
      await api.delete(`/guides/me/circuits/${circuitId}/`);
      showToast("Circuit supprime.");
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression impossible"));
    }
  };

  const toggleCircuitStatus = async (circuit) => {
    const nextStatus = circuit.statut === "actif" ? "inactif" : "actif";
    try {
      await api.patch(`/guides/me/circuits/${circuit._id}/`, { statut: nextStatus });
      showToast(nextStatus === "actif" ? "Circuit active." : "Circuit desactive.");
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour du statut impossible"));
    }
  };

  const handleCircuitPhotoUpload = async (circuitId, file) => {
    if (!file) return;
    setUploadingCircuitId(circuitId);
    const payload = new FormData();
    payload.append("photo", file);

    try {
      await api.post(`/guides/me/circuits/${circuitId}/photos/`, payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showToast("Photo ajoutee au circuit.");
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Ajout de photo impossible"));
    } finally {
      setUploadingCircuitId(null);
    }
  };

  const handleCircuitPhotoDelete = async (circuitId, photoUrl) => {
    try {
      await api.delete(`/guides/me/circuits/${circuitId}/photos/`, {
        data: { photo_url: photoUrl },
      });
      showToast("Photo supprimee.");
      await loadCircuits();
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression de photo impossible"));
    }
  };

  const onUpdateStatus = async (requestId, statut) => {
    const result = await updateVisitRequestStatus(requestId, statut);
    if (result.success) {
      showToast("Statut mis a jour.");
    } else {
      setFeedback(result.error);
    }
  };

  const handleGalleryUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingGallery(true);
    const payload = new FormData();
    payload.append("photo", file);

    try {
      const { data } = await api.post("/guides/me/gallery/", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setGuideProfile(data.guide || null);
      showToast("Photo ajoutee a la galerie.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Ajout de photo impossible"));
    } finally {
      setUploadingGallery(false);
      event.target.value = "";
    }
  };

  const handleGalleryDelete = async (photoUrl) => {
    if (!photoUrl) return;
    try {
      const { data } = await api.delete("/guides/me/gallery/", {
        data: { photo_url: photoUrl },
      });
      setGuideProfile(data.guide || null);
      showToast("Photo supprimee.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Suppression impossible"));
    } finally {
      setConfirmPhoto(null);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const payload = {
        description: draftDescription,
        langues_parlees: draftLangues,
        competences: draftCompetences,
        prix: draftPrix,
        specialite: draftSpecialite,
        specialisation_touristique: draftSpecialisationTouristique,
        email: draftEmail,
        password: draftPassword || undefined,
        experience: draftExperience,
        assurance_professionnelle: draftAssurance,
        telephone_whatsapp: draftWhatsapp,
        certification_guide: draftCertification,
        licence_guide: draftLicenceGuide,
        experiences_professionnelles: draftExperiencesPro,
      };
      const { data } = await api.patch("/guides/me/", payload);
      setGuideProfile(data.guide || null);
      showToast("Profil mis a jour.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour impossible"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEdit = () => {
    if (!guideProfile) return;
    setDraftDescription(guideProfile.description || "");
    setDraftLangues(guideProfile.langues_parlees || []);
    setDraftCompetences(guideProfile.competences || []);
    setDraftPrix(guideProfile.prix ?? "");
    setDraftSpecialite(guideProfile.specialite || "");
    setDraftExperience(guideProfile.experience ?? "");
    setDraftSpecialisationTouristique(guideProfile.specialisation_touristique || guideProfile.specialite || "");
    setDraftEmail(guideProfile.email || user?.email || "");
    setDraftPassword("");
    setDraftAssurance(guideProfile.assurance_professionnelle || "");
    setDraftWhatsapp(guideProfile.telephone_whatsapp || guideProfile.telephone || user?.telephone || "");
    setDraftCertification(guideProfile.certification_guide || "");
    setDraftLicenceGuide(guideProfile.licence_guide || "");
    setDraftExperiencesPro(Array.isArray(guideProfile.experiences_professionnelles) ? guideProfile.experiences_professionnelles : []);
  };

  const handleDrop = async (fromIndex, toIndex) => {
    if (fromIndex === null || toIndex === null || fromIndex === toIndex) return;
    const currentGallery = guideProfile?.gallery || [];
    const nextGallery = [...currentGallery];
    const [moved] = nextGallery.splice(fromIndex, 1);
    nextGallery.splice(toIndex, 0, moved);
    setGuideProfile((prev) => ({ ...prev, gallery: nextGallery }));

    try {
      await api.patch("/guides/me/gallery/", { gallery: nextGallery });
      showToast("Ordre des photos mis a jour.");
    } catch (error) {
      setGuideProfile((prev) => ({ ...prev, gallery: currentGallery }));
      setFeedback(extractErrorMessage(error, "Reorganisation impossible"));
    }
  };
  const handleMarkPaid = async (requestId, paid) => {
    try {
      await api.patch(`/visits/${requestId}/paid/`, { paid });
      await fetchMyVisitRequests();
      showToast(paid ? "Reservation marquee comme payee." : "Paiement annule.");
    } catch (error) {
      setFeedback(extractErrorMessage(error, "Mise a jour du paiement impossible"));
    }
  };

  const photoUrl = resolvePhotoUrl(guideProfile?.photo_profil || user?.photo_profil);
  const displayName = (
    `${guideProfile?.prenom || user?.prenom || ""} ${guideProfile?.nom || user?.nom || ""}`
  ).trim() || "Guide";
  const firstName = guideProfile?.prenom || user?.prenom || "Guide";
  const rating = Number(reviewsData.average || 0);

  const galleryItems = (guideProfile?.gallery || []).map((item) => ({
    raw: item,
    url: resolvePhotoUrl(item),
  }));
  const languesParlees = Array.isArray(guideProfile?.langues_parlees)
    ? guideProfile.langues_parlees
    : [];
  const competences = Array.isArray(guideProfile?.competences)
    ? guideProfile.competences
    : [];
  const description = guideProfile?.description || "";
  const isValidated = guideProfile?.is_validated !== false;
  const price = Number(guideProfile?.prix || 0);
  const profileCompletion = guideProfile?.profile_completion || {
    percentage: 0,
    completed_count: 0,
    total_count: 0,
    missing_fields: [],
    is_complete: false,
  };

  const pendingVisits = useMemo(
    () => visitRequests.filter((request) => request.statut === "en_attente"),
    [visitRequests]
  );

  const dashboardData = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const accepted = visitRequests.filter((request) => request.statut === "acceptee");
    const paid = accepted.filter((request) => request.paid);
    const upcoming = accepted.filter((request) => {
      const date = new Date(request.dateVisite);
      return !Number.isNaN(date.getTime()) && date >= now;
    });
    const monthlyAccepted = accepted.filter((request) => {
      const date = new Date(request.dateVisite);
      return !Number.isNaN(date.getTime()) && date >= startOfMonth;
    });
    const monthlyPaid = paid.filter((request) => {
      const date = new Date(request.dateVisite);
      return !Number.isNaN(date.getTime()) && date >= startOfMonth;
    });

    const recent = [...visitRequests].sort((a, b) => {
      const dateA = new Date(a.createdAt || a.dateVisite || 0).getTime();
      const dateB = new Date(b.createdAt || b.dateVisite || 0).getTime();
      return dateB - dateA;
    }).slice(0, 5);

    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: MONTH_LABELS[date.getMonth()],
        count: 0,
      });
    }

    accepted.forEach((request) => {
      const date = new Date(request.dateVisite);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const bucket = months.find((item) => item.key === key);
      if (bucket) bucket.count += 1;
    });

    return {
      upcoming,
      monthlyAccepted,
      monthlyPaid,
      recent,
      months,
    };
  }, [visitRequests]);

  const upcomingVisits = dashboardData.upcoming.slice(0, 3).map((request) => {
    const date = new Date(request.dateVisite);
    const label = Number.isNaN(date.getTime())
      ? request.dateVisite
      : `${MONTH_LABELS[date.getMonth()]} ${String(date.getDate()).padStart(2, "0")}`;
    return {
      id: request.id,
      paid: request.paid,
      date: label,
      title: "Visite programmee",
      time: Number.isNaN(date.getTime()) ? "" : `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
      group: request.touristeId ? "Touriste" : "Groupe",
      status: request.statut === "acceptee" ? "Confirme" : "En attente",
    };
  });

  const recentReservations = dashboardData.recent;
  const revenueMonth = dashboardData.monthlyPaid.length * price;
  const ratingDisplay = rating > 0 ? rating.toFixed(1) : "N/A";

  const recentReviews = (reviewsData.reviews || []).slice(0, 3).map((review) => ({
    name: "Client",
    rating: review.note || 0,
    text: review.commentaire || "",
  }));

  const tasks = ["Preparations", "Confirmer les horaires", "Verifier l'equipement"];

  const formatCurrency = (value) => new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value || 0);

  const formatReservationDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${MONTH_LABELS[date.getMonth()]} ${String(date.getDate()).padStart(2, "0")}, ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  };

  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const monthEnd = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0);
  const startDayIndex = (monthStart.getDay() + 6) % 7; // Monday=0
  const daysInMonth = monthEnd.getDate();
  const calendarCells = [];
  for (let i = 0; i < startDayIndex; i += 1) {
    calendarCells.push({ empty: true, key: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    calendarCells.push({ day, key: `day-${day}` });
  }

  const filteredCalendarVisits = useMemo(() => {
    if (calendarStatusFilter === "tous") return visitRequests;
    return visitRequests.filter((req) => req.statut === calendarStatusFilter);
  }, [visitRequests, calendarStatusFilter]);

  const visitsByDay = useMemo(() => {
    const map = new Map();
    filteredCalendarVisits.forEach((request) => {
      const date = new Date(request.dateVisite);
      if (Number.isNaN(date.getTime())) return;
      if (date.getMonth() !== calendarMonth.getMonth() || date.getFullYear() !== calendarMonth.getFullYear()) return;
      const day = date.getDate();
      map.set(day, (map.get(day) || 0) + 1);
    });
    return map;
  }, [filteredCalendarVisits, calendarMonth]);

  const weekStart = useMemo(() => {
    const base = selectedCalendarDay ? new Date(selectedCalendarDay) : new Date(calendarMonth);
    const dayIndex = (base.getDay() + 6) % 7;
    const start = new Date(base);
    start.setDate(base.getDate() - dayIndex);
    return start;
  }, [selectedCalendarDay, calendarMonth]);

  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + i);
      days.push(date);
    }
    return days;
  }, [weekStart]);

  const visitsByDateKey = useMemo(() => {
    const map = new Map();
    filteredCalendarVisits.forEach((request) => {
      const date = new Date(request.dateVisite);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(request);
    });
    return map;
  }, [filteredCalendarVisits]);

  const reservationRows = useMemo(() => {
    let rows = [...visitRequests];
    if (reservationStatus !== "tous") {
      rows = rows.filter((req) => req.statut === reservationStatus);
    }
    if (reservationDate) {
      rows = rows.filter((req) => String(req.dateVisite || "").startsWith(reservationDate));
    }
    if (reservationScope === "mes") {
      rows = rows.filter((req) => req.statut === "acceptee");
    }
    return rows;
  }, [visitRequests, reservationStatus, reservationDate, reservationScope]);

  return (
    <div className="container py-4">
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {!isValidated && (
        <div className="alert alert-warning">Compte guide non valide. Un administrateur doit verifier vos informations.</div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmModal
        open={!!confirmPhoto}
        title="Supprimer la photo"
        description="Cette action est definitive. Voulez-vous continuer ?"
        onCancel={() => setConfirmPhoto(null)}
        onConfirm={() => handleGalleryDelete(confirmPhoto?.raw)}
      />
      <div className="guide-visit-shell mb-4 guide-pro-shell">
        <div className="guide-completion-head">
          <div>
            <h5 className="mb-1">Profil professionnel guide</h5>
            <p className="text-muted mb-0">Completez toutes les informations pour rassurer les touristes.</p>
          </div>
          <div className={`guide-completion-pill ${profileCompletion.is_complete ? "complete" : "incomplete"}`}>
            {profileCompletion.percentage || 0}% complet
          </div>
        </div>
        <div className="progress mt-3 guide-pro-progress" role="progressbar" aria-label="Completion profil guide" aria-valuemin="0" aria-valuemax="100" aria-valuenow={profileCompletion.percentage || 0}>
          <div className={`progress-bar ${profileCompletion.is_complete ? "bg-success" : "bg-warning"}`} style={{ width: `${profileCompletion.percentage || 0}%` }} />
        </div>
        <small className="text-muted d-block mt-2">
          Informations completes: {profileCompletion.completed_count || 0}/{profileCompletion.total_count || 0}
        </small>
        {(profileCompletion.missing_fields || []).length > 0 && (
          <div className="guide-completion-tags mt-3">
            {profileCompletion.missing_fields.map((field) => (
              <span key={field.key} className="guide-completion-tag">
                {field.label}
              </span>
            ))}
          </div>
        )}
      </div>
      
          {activeTab === "dashboard" ? (
            <div className="dashboard">
              <div className="dashboard-hero">
                <div>
                  <h2>Bonjour, {firstName}!</h2>
                  <p className="text-muted">Voici votre activite recente et vos prochaines visites.</p>
                </div>
                <button className="btn btn-primary">Tableau de Bord</button>
              </div>

              <div className="dashboard-cards">
                <div className="stat-card">
                  <div className="stat-icon-wrap"><StatIcon type="calendar" /></div>
                  <div className="stat-title">Prochaines visites</div>
                  <div className="stat-value">{dashboardData.upcoming.length}</div>
                  <div className="stat-sub">visites a venir</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon-wrap"><StatIcon type="trend" /></div>
                  <div className="stat-title">Revenus du mois</div>
                  <div className="stat-value">{formatCurrency(revenueMonth)}</div>
                  <div className="stat-badge">+12%</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon-wrap"><StatIcon type="ticket" /></div>
                  <div className="stat-title">Reservations recentes</div>
                  <div className="stat-value">{recentReservations.length}</div>
                  <button className="btn btn-sm btn-outline-primary mt-2">Reservations</button>
                </div>
                <div className="stat-card">
                  <div className="stat-icon-wrap"><StatIcon type="star" /></div>
                  <div className="stat-title">Note moyenne</div>
                  <div className="stat-value">{ratingDisplay}</div>
                  <div className="stat-sub">{reviewsData.count} avis</div>
                </div>
              </div>

              <div className="dashboard-grid">
                <div className="panel-card">
                  <div className="panel-header">
                    <h5>Mes visites a venir</h5>
                    <button className="btn btn-link">Tout voir</button>
                  </div>
                  <div className="visit-table">
                    {upcomingVisits.length === 0 && (
                      <div className="text-muted">Aucune visite planifiee.</div>
                    )}
                    {upcomingVisits.map((visit) => (
                      <div key={`${visit.date}-${visit.title}`} className="visit-row">
                        <div className="visit-date">
                          <span>{visit.date}</span>
                        </div>
                        <div>
                          <div className="visit-title">{visit.title}</div>
                          <div className="visit-time">{visit.time}</div>
                        </div>
                        <div className="visit-meta">{visit.group}</div>
                        <div className="visit-actions">
                          <div className={`visit-status ${visit.status === "Confirme" ? "ok" : "pending"}`}>
                            {visit.status}
                          </div>
                          {visit.status === "Confirme" && (
                            <button
                              type="button"
                              className={`btn btn-sm ${visit.paid ? "btn-success" : "btn-outline-success"}`}
                              onClick={() => handleMarkPaid(visit.id, !visit.paid)}
                            >
                              {visit.paid ? "Payee" : "Marquer payee"}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel-card">
                  <div className="panel-header">
                    <h5>Activite du mois</h5>
                    <span className="text-muted">{dashboardData.monthlyAccepted.length}/30</span>
                  </div>
                  <div className="activity-chart">
                    {dashboardData.months.map((item) => (
                      <div key={item.key} className="chart-bar-wrap">
                        <div
                          className={`chart-bar ${item === dashboardData.months[dashboardData.months.length - 1] ? "highlight" : ""}`}
                          style={{ height: `${Math.min(100, 20 + item.count * 15)}%` }}
                        />
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="dashboard-grid">
                <div className="panel-card">
                  <div className="panel-header">
                    <h5>Derniers avis clients</h5>
                    <button className="btn btn-link">Reservez</button>
                  </div>
                  {reviewsData.count === 0 && <div className="text-muted">Aucun avis pour le moment.</div>}
                  <div className="review-list">
                    {recentReviews.map((review) => (
                      <div key={`${review.name}-${review.text}`} className="review-item">
                        <div className="review-avatar">{review.name.charAt(0)}</div>
                        <div>
                          <div className="review-name">{review.name}</div>
                          <div className="review-stars">{"★".repeat(review.rating)}</div>
                          <div className="review-text">{review.text}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel-card">
                  <div className="panel-header">
                    <h5>Taches a faire</h5>
                  </div>
                  <div className="task-list">
                    {tasks.map((task) => (
                      <label key={task} className="task-item">
                        <input type="checkbox" />
                        <span>{task}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === "reservations" ? (
            <div className="reservation-page">
              <div className="reservation-header">
                <h2>Reservations</h2>
                <div className="reservation-sub">Filtrer par date</div>
              </div>
              <div className="reservation-filters">
                <div className="reservation-filter">
                  <span className="filter-icon">📅</span>
                  <input
                    type="date"
                    value={reservationDate}
                    onChange={(event) => setReservationDate(event.target.value)}
                  />
                </div>
                <select
                  className="reservation-select"
                  value={reservationStatus}
                  onChange={(event) => setReservationStatus(event.target.value)}
                >
                  <option value="tous">Tout Afficher</option>
                  <option value="acceptee">Confirme</option>
                  <option value="en_attente">En attente</option>
                  <option value="refusee">Annule</option>
                </select>
                <div className="reservation-toggle">
                  <button
                    type="button"
                    className={`reservation-pill ${reservationScope === "tout" ? "active" : ""}`}
                    onClick={() => setReservationScope("tout")}
                  >
                    Tout Afficher
                  </button>
                  <button
                    type="button"
                    className={`reservation-pill ${reservationScope === "mes" ? "active" : ""}`}
                    onClick={() => setReservationScope("mes")}
                  >
                    Mes Reservations
                  </button>
                </div>
              </div>

              <div className="reservation-table">
                <div className="reservation-row reservation-head">
                  <div>Date</div>
                  <div>Visite</div>
                  <div>Groupe</div>
                  <div>Status</div>
                  <div>Duree</div>
                  <div>Date fin</div>
                  <div>Revenu</div>
                  <div>Details</div>
                </div>
                {reservationRows.length === 0 && (
                  <div className="text-muted p-3">Aucune reservation.</div>
                )}
                {reservationRows.map((row) => {
                  const label = row.otherUser
                    ? `${row.otherUser.prenom || ""} ${row.otherUser.nom || ""}`.trim()
                    : "Visite";
                  const statusLabel = row.statut === "acceptee" ? "Confirme" : row.statut === "en_attente" ? "En attente" : "Annule";
                  const statusClass = row.statut === "acceptee" ? "ok" : row.statut === "en_attente" ? "pending" : "cancel";
                  return (
                    <div className="reservation-row" key={row.id}>
                      <div>{formatReservationDate(row.dateVisite)}</div>
                      <div>{label}</div>
                      <div className="reservation-group">
                        <span className="group-icon">👥</span> 1 pers
                      </div>
                      <div><span className={`reservation-status ${statusClass}`}>{statusLabel}</span></div>
                      <div>{row.dureeVisite ? `${row.dureeVisite} ${row.dureeUnite || ""}` : "—"}</div>
                      <div>{row.dateFinVisite ? formatReservationDate(row.dateFinVisite) : "—"}</div>
                      <div>{formatCurrency(price)}</div>
                      <div>
                        <button
                          type="button"
                          className="reservation-btn"
                          onClick={() => setSelectedReservation(row)}
                        >
                          Bouton: Voir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="reservation-footer">
                <button type="button" className="btn btn-link">Voir Plus ▾</button>
              </div>

              <ConfirmModal
                open={!!selectedReservation}
                title="Details de la reservation"
                description={
                  selectedReservation
                    ? `Date: ${formatReservationDate(selectedReservation.dateVisite)} | Fin: ${selectedReservation.dateFinVisite || "—"} | Duree: ${selectedReservation.dureeVisite || "—"} ${selectedReservation.dureeUnite || ""} | Statut: ${selectedReservation.statut}`
                    : ""
                }
                onCancel={() => setSelectedReservation(null)}
                onConfirm={() => setSelectedReservation(null)}
              />
            </div>
          ) : activeTab === "sites-touristiques" ? (
            <div className="panel-card guide-sites-panel">
              <div className="panel-header">
                <h5>Sites touristiques</h5>
                {!showTouristSiteForm && (
                  <button type="button" className="btn btn-outline-success btn-sm" onClick={openCreateTouristSiteForm}>
                    Ajouter un site touristique
                  </button>
                )}
              </div>
              {showTouristSiteForm && (
              <div className="sitoumen-modal-backdrop" onClick={resetTouristSiteForm}>
                <div className="sitoumen-modal guide-site-modal" onClick={(event) => event.stopPropagation()}>
              <form className="row g-3 guide-minimal-form" onSubmit={handleTouristSiteSubmit}>
                <div className="col-12">
                  <h6 className="guide-site-modal-title mb-1">
                    {editingTouristSiteId ? "Modifier un site touristique" : "Ajouter un site touristique"}
                  </h6>
                  <small className="text-muted">Choisissez d'abord un site admin, puis ajoutez vos informations supplementaires.</small>
                </div>
                <div className="col-12">
                  <label className="form-label">Site touristique publie par l'admin</label>
                  <select
                    className="form-select"
                    value={touristSiteForm.admin_site_id || ""}
                    onChange={(e) => onSelectAdminSiteTemplate(e.target.value)}
                    required
                  >
                    <option value="">Selectionner un site admin...</option>
                    {adminSiteCatalogue.map((site) => (
                      <option key={site._id} value={site._id}>
                        {site.nom} - {site.localisation}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Nom du site</label>
                  <input
                    type="text"
                    className="form-control"
                    value={touristSiteForm.nom}
                    readOnly
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Localisation du site</label>
                  <input
                    type="text"
                    className="form-control"
                    value={touristSiteForm.localisation}
                    readOnly
                    placeholder="Definie par l'admin"
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Description / interet principal (admin)</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={touristSiteForm.description}
                    readOnly
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Votre description personnalisee</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={touristSiteForm.description_guide || ""}
                    onChange={(e) => updateTouristSiteField("description_guide", e.target.value)}
                    placeholder="Ajoutez votre propre description pour ce site"
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Photo principale (cote guide)</label>
                  <input
                    type="file"
                    accept="image/*"
                    className="form-control"
                    onChange={(e) => updateTouristSiteField("photoFile", e.target.files?.[0] || null)}
                    required={!touristSiteForm.photoExisting}
                  />
                  {!touristSiteForm.photoFile && touristSiteForm.photoExisting && (
                    <small className="text-muted d-block mt-1">Photo actuelle conservee.</small>
                  )}
                </div>
                <div className="col-12">
                  <label className="form-label">Choses a visiter personnalisees (cote guide)</label>
                  {(touristSiteForm.lieux_visite || []).map((lieu, index) => (
                    <div key={`guide-lieu-${index}`} className="border rounded p-2 mb-2">
                      <input
                        type="text"
                        className="form-control mb-2"
                        placeholder="Nom du lieu"
                        value={lieu.nom}
                        onChange={(e) => updateGuideLieuField(index, "nom", e.target.value)}
                        required
                      />
                      <textarea
                        className="form-control mb-2"
                        rows="2"
                        placeholder="Description de la chose a visiter"
                        value={lieu.description || ""}
                        onChange={(e) => updateGuideLieuField(index, "description", e.target.value)}
                      />
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="form-control"
                        onChange={(e) => updateGuideLieuField(index, "photoFiles", Array.from(e.target.files || []))}
                      />
                      {(lieu.existingPhotos || []).length > 0 && (
                        <small className="text-muted d-block mt-1">{lieu.existingPhotos.length} photo(s) deja enregistree(s).</small>
                      )}
                      {(touristSiteForm.lieux_visite || []).length > 1 && (
                        <button type="button" className="btn btn-sm btn-outline-danger mt-2" onClick={() => removeGuideLieu(index)}>
                          Retirer cette chose
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={addGuideLieu}>
                    Ajouter une chose
                  </button>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Prix de visite</label>
                  <input
                    type="number"
                    className="form-control"
                    value={touristSiteForm.prix_visite}
                    onChange={(e) => updateTouristSiteField("prix_visite", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Duree de visite</label>
                  <input
                    type="text"
                    className="form-control"
                    value={touristSiteForm.duree_visite}
                    onChange={(e) => updateTouristSiteField("duree_visite", e.target.value)}
                    placeholder="Ex: 2 heures"
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Lien OpenStreetMap</label>
                  <input
                    type="url"
                    className="form-control"
                    value={touristSiteForm.maps_url || touristSiteForm.localisation_url || ""}
                    readOnly
                    placeholder="Genere automatiquement"
                  />
                </div>
                <div className="col-12 d-flex gap-2 justify-content-end">
                  <button type="button" className="btn btn-outline-secondary" onClick={resetTouristSiteForm}>
                    {editingTouristSiteId ? "Annuler" : "Fermer"}
                  </button>
                  <button type="submit" className="btn btn-success" disabled={savingTouristSite}>
                    {savingTouristSite ? "Enregistrement..." : editingTouristSiteId ? "Mettre a jour" : "Publier"}
                  </button>
                </div>
              </form>
                </div>
              </div>
              )}

              <div className="mt-4">
                <h6 className="mb-3">Mes sites touristiques</h6>
                {loadingTouristSites && <div className="text-muted">Chargement...</div>}
                {!loadingTouristSites && touristSites.length === 0 && (
                  <div className="text-muted">Aucun site touristique pour le moment.</div>
                )}
                {touristSites.length > 0 && (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle guide-minimal-table">
                      <thead>
                        <tr>
                          <th>Nom</th>
                          <th>Localisation</th>
                          <th>Prix visite</th>
                          <th>Duree visite</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {touristSites.map((site) => (
                          <tr key={site._id}>
                            <td>{site.nom}</td>
                            <td>{site.localisation || "—"}</td>
                            <td>{Number(site.prix_visite || 0).toLocaleString()} Ar</td>
                            <td>{site.duree_visite || "—"}</td>
                            <td className="d-flex gap-2">
                              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => startEditTouristSite(site)}>
                                Modifier
                              </button>
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteTouristSite(site._id)}>
                                Supprimer
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === "circuits" ? (
            <div className="panel-card guide-circuits-panel">
              <div className="panel-header">
                <h5>Gestion des circuits</h5>
                {!showCircuitForm && (
                  <button type="button" className="btn btn-outline-success btn-sm" onClick={openCreateCircuitForm}>
                    Ajouter un circuit
                  </button>
                )}
              </div>
              {showCircuitForm && (
              <div className="sitoumen-modal-backdrop" onClick={resetCircuitForm}>
                <div className="sitoumen-modal guide-site-modal" onClick={(event) => event.stopPropagation()}>
              <form className="row g-3 guide-minimal-form" onSubmit={handleCircuitSubmit}>
                <div className="col-12">
                  <h6 className="guide-site-modal-title mb-1">
                    {editingCircuitId ? "Modifier un circuit" : "Ajouter un circuit"}
                  </h6>
                  <small className="text-muted">Reliez des sites existants puis completez les informations du circuit.</small>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Nom du circuit</label>
                  <input
                    type="text"
                    className="form-control"
                    value={circuitForm.nom}
                    onChange={(e) => updateCircuitField("nom", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Statut</label>
                  <select
                    className="form-select"
                    value={circuitForm.statut}
                    onChange={(e) => updateCircuitField("statut", e.target.value)}
                  >
                    <option value="actif">Actif</option>
                    <option value="inactif">Inactif</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label">Description du circuit</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={circuitForm.description}
                    onChange={(e) => updateCircuitField("description", e.target.value)}
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label mb-2">Relier des sites touristiques existants</label>
                  {touristSites.length === 0 ? (
                    <div className="alert alert-light border guide-circuit-hint">
                      Publiez d'abord vos sites dans l'onglet "Site touristique", puis reliez-les ici.
                    </div>
                  ) : (
                    <div className="d-grid gap-2">
                      {touristSites.map((site) => (
                        <label key={site._id} className="border rounded p-3 d-flex gap-2 align-items-start guide-linked-site-item">
                          <input
                            type="checkbox"
                            className="form-check-input mt-1"
                            checked={circuitForm.site_ids.includes(site._id)}
                            onChange={() => toggleCircuitSite(site._id)}
                          />
                          <div>
                            <div className="fw-semibold">{site.nom}</div>
                            <small className="text-muted d-block">{site.localisation || "Localisation non precisee"}</small>
                            <small className="text-muted d-block">
                              {Number(site.prix_visite || 0).toLocaleString()} Ar - {site.duree_visite || "Duree non precisee"}
                            </small>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="col-md-4">
                  <label className="form-label">Duree totale du circuit</label>
                  <input
                    type="text"
                    className="form-control"
                    value={circuitForm.duree_totale}
                    onChange={(e) => updateCircuitField("duree_totale", e.target.value)}
                    placeholder="Ex: 3 jours"
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Prix du circuit</label>
                  <input
                    type="number"
                    className="form-control"
                    value={circuitForm.prix}
                    onChange={(e) => updateCircuitField("prix", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Date de creation</label>
                  <input
                    type="date"
                    className="form-control"
                    value={circuitForm.date_creation}
                    onChange={(e) => updateCircuitField("date_creation", e.target.value)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Programme / itineraire</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={circuitForm.programme}
                    onChange={(e) => updateCircuitField("programme", e.target.value)}
                    required
                  />
                </div>
                <div className="col-12 d-flex gap-2 justify-content-end">
                  <button type="button" className="btn btn-outline-secondary" onClick={resetCircuitForm}>
                    {editingCircuitId ? "Annuler" : "Fermer"}
                  </button>
                  <button type="submit" className="btn btn-success" disabled={savingCircuit}>
                    {savingCircuit ? "Enregistrement..." : editingCircuitId ? "Mettre a jour" : "Publier"}
                  </button>
                </div>
              </form>
                </div>
              </div>
              )}

              <div className="mt-4">
                <h6 className="mb-3">Mes circuits publies</h6>
                {loadingCircuits && <div className="text-muted">Chargement...</div>}
                {!loadingCircuits && circuits.length === 0 && (
                  <div className="text-muted">Aucun circuit pour le moment.</div>
                )}
                {circuits.length > 0 && (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle guide-minimal-table">
                      <thead>
                        <tr>
                          <th>Nom</th>
                          <th>Localisation</th>
                          <th>Sites relies</th>
                          <th>Prix</th>
                          <th>Statut</th>
                          <th>Date</th>
                          <th>Photos</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {circuits.map((circuit) => (
                          <tr key={circuit._id}>
                            <td>{circuit.nom}</td>
                            <td>{circuit.localisation || "—"}</td>
                            <td>{(circuit.sites || []).length}</td>
                            <td>{Number(circuit.prix || 0).toLocaleString()} Ar</td>
                            <td>
                              <span className={`badge ${circuit.statut === "actif" ? "bg-success" : "bg-secondary"}`}>
                                {circuit.statut}
                              </span>
                            </td>
                            <td>{circuit.date_creation || "—"}</td>
                            <td>
                              <div className="d-flex flex-wrap gap-2">
                                {(circuit.photos || []).slice(0, 3).map((photoUrl) => (
                                  <div key={photoUrl} className="position-relative">
                                    <img
                                      src={resolvePhotoUrl(photoUrl)}
                                      alt="Circuit"
                                      style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "6px" }}
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-danger position-absolute top-0 end-0"
                                      style={{ transform: "translate(40%, -40%)", padding: "0 6px" }}
                                      onClick={() => handleCircuitPhotoDelete(circuit._id, photoUrl)}
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                              </div>
                              <label className="btn btn-sm btn-outline-primary mt-2">
                                {uploadingCircuitId === circuit._id ? "Envoi..." : "Ajouter"}
                                <input
                                  type="file"
                                  accept="image/*"
                                  hidden
                                  disabled={uploadingCircuitId === circuit._id}
                                  onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    handleCircuitPhotoUpload(circuit._id, file);
                                    event.target.value = "";
                                  }}
                                />
                              </label>
                            </td>
                            <td className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => startEditCircuit(circuit)}
                              >
                                Modifier
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleDeleteCircuit(circuit._id)}
                              >
                                Supprimer
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => toggleCircuitStatus(circuit)}
                              >
                                {circuit.statut === "actif" ? "Desactiver" : "Activer"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === "visites" ? (
            <div className="panel-card">
              <div className="panel-header">
                <h5>Mes visites</h5>
              </div>
              <div className="visit-table">
                {visitRequests.length === 0 && <div className="text-muted">Aucune visite pour le moment.</div>}
                {visitRequests.map((request) => (
                  <div key={request.id} className="visit-row">
                    <div className="visit-date">
                      <span>{formatReservationDate(request.dateVisite)}</span>
                    </div>
                    <div>
                      <div className="visit-title">
                        {request.otherUser ? `${request.otherUser.prenom || ""} ${request.otherUser.nom || ""}`.trim() : "Touriste"}
                      </div>
                      <div className="visit-time">{request.raisonVisite || "—"}</div>
                    </div>
                    <div className="visit-meta">{request.statut}</div>
                    <div className="visit-actions">
                      <div className={`visit-status ${request.statut === "acceptee" ? "ok" : "pending"}`}>
                        {request.statut === "acceptee" ? "Confirme" : request.statut === "refusee" ? "Refusee" : "En attente"}
                      </div>
                      {request.statut === "en_attente" && (
                        <>
                          <button className="btn btn-sm btn-success" onClick={() => onUpdateStatus(request.id, "acceptee")}>
                            Accepter
                          </button>
                          <button className="btn btn-sm btn-outline-danger" onClick={() => onUpdateStatus(request.id, "refusee")}>
                            Refuser
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === "calendrier" ? (
            <div className="panel-card">
              <div className="panel-header calendar-header">
                <h5>Calendrier</h5>
                <div className="calendar-controls">
                  <button
                    type="button"
                    className={`btn btn-sm ${calendarMode === "month" ? "btn-success" : "btn-outline-success"}`}
                    onClick={() => setCalendarMode("month")}
                  >
                    Mois
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${calendarMode === "week" ? "btn-success" : "btn-outline-success"}`}
                    onClick={() => setCalendarMode("week")}
                  >
                    Semaine
                  </button>
                  <select
                    className="form-select form-select-sm calendar-filter"
                    value={calendarStatusFilter}
                    onChange={(e) => setCalendarStatusFilter(e.target.value)}
                  >
                    <option value="tous">Tous</option>
                    <option value="acceptee">Confirme</option>
                    <option value="en_attente">En attente</option>
                    <option value="refusee">Refuse</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                  >
                    ‹
                  </button>
                  <span className="calendar-title">
                    {MONTH_LABELS[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                  >
                    ›
                  </button>
                </div>
              </div>
              {calendarMode === "month" ? (
                <div className="calendar-grid">
                  {WEEKDAYS.map((day) => (
                    <div key={day} className="calendar-weekday">{day}</div>
                  ))}
                  {calendarCells.map((cell) => (
                    <button
                      type="button"
                      key={cell.key}
                      className={`calendar-cell ${cell.empty ? "empty" : ""}`}
                      onClick={() => {
                        if (cell.empty) return;
                        const date = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), cell.day);
                        setSelectedCalendarDay(date);
                      }}
                    >
                      {!cell.empty && (
                        <>
                          <span className="calendar-day">{cell.day}</span>
                          {visitsByDay.get(cell.day) && (
                            <span className="calendar-badge">{visitsByDay.get(cell.day)}</span>
                          )}
                        </>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="calendar-week">
                  {weekDays.map((date) => {
                    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                    const items = visitsByDateKey.get(key) || [];
                    return (
                      <div key={key} className="calendar-week-col">
                        <div className="calendar-weekday">{WEEKDAYS[(date.getDay() + 6) % 7]}</div>
                        <div className="calendar-week-date">{date.getDate()}</div>
                        <div className="calendar-week-items">
                          {items.length === 0 && <div className="text-muted">—</div>}
                          {items.map((req) => (
                            <div
                              key={req.id}
                              className={`calendar-chip ${req.statut}`}
                              onClick={() => setSelectedCalendarDay(date)}
                            >
                              {req.otherUser ? `${req.otherUser.prenom || ""}` : "Visite"}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {selectedCalendarDay && (
                <div className="calendar-details">
                  <h6>Details du {selectedCalendarDay.toLocaleDateString("fr-FR")}</h6>
                  {(visitsByDateKey.get(`${selectedCalendarDay.getFullYear()}-${selectedCalendarDay.getMonth()}-${selectedCalendarDay.getDate()}`) || []).map((req) => (
                    <div key={req.id} className={`calendar-detail-row ${req.statut}`}>
                      <span>{req.otherUser ? `${req.otherUser.prenom || ""} ${req.otherUser.nom || ""}`.trim() : "Touriste"}</span>
                      <span>{formatReservationDate(req.dateVisite)}</span>
                      <span>{req.statut}</span>
                    </div>
                  ))}
                  {(visitsByDateKey.get(`${selectedCalendarDay.getFullYear()}-${selectedCalendarDay.getMonth()}-${selectedCalendarDay.getDate()}`) || []).length === 0 && (
                    <div className="text-muted">Aucune visite ce jour.</div>
                  )}
                </div>
              )}
            </div>
          ) : activeTab === "clients" ? (
            <div className="panel-card">
              <div className="panel-header">
                <h5>Clients</h5>
              </div>
              <div className="review-list">
                {Array.from(
                  new Map(
                    visitRequests
                      .filter((req) => req.otherUser)
                      .map((req) => [req.otherUser.id, req.otherUser])
                  ).values()
                ).map((client) => (
                  <div key={client.id} className="review-item">
                    <div className="review-avatar">{(client.prenom || "C").charAt(0)}</div>
                    <div>
                      <div className="review-name">{`${client.prenom || ""} ${client.nom || ""}`.trim()}</div>
                      <div className="review-text">Client</div>
                    </div>
                  </div>
                ))}
                {visitRequests.filter((req) => req.otherUser).length === 0 && (
                  <div className="text-muted">Aucun client pour le moment.</div>
                )}
              </div>
            </div>
          ) : activeTab === "avis" ? (
            <div className="panel-card">
              <div className="panel-header">
                <h5>Avis</h5>
              </div>
              {reviewsData.count === 0 && <div className="text-muted">Aucun avis pour le moment.</div>}
              <div className="review-list">
                {reviewsData.reviews.map((review) => (
                  <div key={review._id} className="review-item">
                    <div className="review-avatar">{(review.touriste_prenom || "C").charAt(0)}</div>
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
          ) : activeTab === "parametres" ? (
            <div className="guide-visit-shell guide-pro-shell">
              <div className="panel-header">
                <h5>Parametres</h5>
              </div>
              <div className="guide-settings-layout">
                <aside className="guide-settings-sidebar">
                  <button
                    type="button"
                    className={`guide-settings-nav-btn ${settingsSection === "personal" ? "active" : ""}`}
                    onClick={() => setSettingsSection("personal")}
                  >
                    Informations personnelles
                  </button>
                  <button
                    type="button"
                    className={`guide-settings-nav-btn ${settingsSection === "security" ? "active" : ""}`}
                    onClick={() => setSettingsSection("security")}
                  >
                    Mot de passe et securite
                  </button>
                  <button
                    type="button"
                    className={`guide-settings-nav-btn ${settingsSection === "professional" ? "active" : ""}`}
                    onClick={() => setSettingsSection("professional")}
                  >
                    Informations professionnelles
                  </button>
                </aside>
                <form className="guide-settings-content row g-3 guide-settings-form">
                  {settingsSection === "personal" && (
                    <>
                      <div className="col-12">
                        <div className="guide-settings-section-title">Informations personnelles</div>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Email</label>
                        <input
                          type="email"
                          className="form-control"
                          value={draftEmail}
                          onChange={(e) => setDraftEmail(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Contact WhatsApp (obligatoire)</label>
                        <input
                          className="form-control"
                          value={draftWhatsapp}
                          onChange={(e) => setDraftWhatsapp(e.target.value)}
                          placeholder="+261341234567"
                        />
                      </div>
                    </>
                  )}

                  {settingsSection === "security" && (
                    <>
                      <div className="col-12">
                        <div className="guide-settings-section-title">Mot de passe et securite</div>
                      </div>
                      <div className="col-md-8">
                        <label className="form-label">Nouveau mot de passe</label>
                        <input
                          type="password"
                          className="form-control"
                          value={draftPassword}
                          onChange={(e) => setDraftPassword(e.target.value)}
                          placeholder="Laissez vide pour ne pas modifier"
                        />
                      </div>
                    </>
                  )}

                  {settingsSection === "professional" && (
                    <>
                      <div className="col-12">
                        <div className="guide-settings-section-title">Informations professionnelles</div>
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Prix (par visite)</label>
                        <input
                          type="number"
                          className="form-control"
                          value={draftPrix}
                          onChange={(e) => setDraftPrix(e.target.value)}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Experience (annees)</label>
                        <input
                          type="number"
                          className="form-control"
                          value={draftExperience}
                          onChange={(e) => setDraftExperience(e.target.value)}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Specialite</label>
                        <select
                          className="form-select"
                          value={draftSpecialite}
                          onChange={(e) => setDraftSpecialite(e.target.value)}
                        >
                          <option value="">Choisir</option>
                          {specialties.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Specialisation touristique</label>
                        <input
                          className="form-control"
                          value={draftSpecialisationTouristique}
                          onChange={(e) => setDraftSpecialisationTouristique(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Carte de guide</label>
                        <input
                          className="form-control"
                          value={draftLicenceGuide}
                          onChange={(e) => setDraftLicenceGuide(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Assurance professionnelle</label>
                        <input
                          className="form-control"
                          value={draftAssurance}
                          onChange={(e) => setDraftAssurance(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Certification guide</label>
                        <input
                          className="form-control"
                          value={draftCertification}
                          onChange={(e) => setDraftCertification(e.target.value)}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Langues parlees</label>
                        <TagInput values={draftLangues} onChange={setDraftLangues} placeholder="Francais, Anglais, Malagasy" />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Competences</label>
                        <TagInput values={draftCompetences} onChange={setDraftCompetences} placeholder="Guiding, First Aid, Local Flora & Fauna" />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Experiences professionnelles (CV)</label>
                        <TagInput
                          values={draftExperiencesPro}
                          onChange={setDraftExperiencesPro}
                          placeholder="Ex: 2022-2025 Guide national certifie"
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Description</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          value={draftDescription}
                          onChange={(e) => setDraftDescription(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                  <div className="col-12 d-flex gap-2 justify-content-end">
                    <button type="button" className="btn btn-outline-secondary" onClick={handleCancelEdit}>
                      Annuler
                    </button>
                    <button type="button" className="btn btn-success" onClick={handleSaveProfile} disabled={savingProfile}>
                      {savingProfile ? "Enregistrement..." : "Enregistrer"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <>
              <div className="guide-profile-hero">
                <div className="guide-profile-card">
                  <div className="guide-profile-avatar">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Profil" />
                    ) : (
                      <div className="guide-avatar fallback">{displayName.charAt(0)}</div>
                    )}
                  </div>
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <h2 className="mb-0">{displayName}</h2>
                      {!isValidated && <span className="badge bg-warning text-dark">Non valide</span>}
                    </div>
                    <div className="guide-rating">
                      <span className="rating-score">{ratingDisplay}</span>
                      {renderRatingStars(rating)}
                      <span className="rating-count">{reviewsData.count} avis</span>
                    </div>
                  </div>
                </div>
                <div className="guide-gallery">
                  <div className="d-flex align-items-center justify-content-between">
                    <h6 className="mb-0">Galerie d'experiences</h6>
                    <small className="text-muted">Glissez pour reordonner</small>
                  </div>
                  <div className="gallery-grid mt-2">
                    {galleryItems.length === 0 && (
                      <div className="text-muted">Aucune photo pour le moment.</div>
                    )}
                    {galleryItems.map((item, index) => (
                      <div
                        key={item.raw}
                        className={`gallery-item ${draggingIndex === index ? "dragging" : ""}`}
                        draggable
                        onDragStart={() => setDraggingIndex(index)}
                        onDragEnd={() => setDraggingIndex(null)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => handleDrop(draggingIndex, index)}
                      >
                        <img src={item.url} alt="Experience" />
                        <button type="button" className="gallery-delete" onClick={() => setConfirmPhoto(item)}>
                          Supprimer
                        </button>
                      </div>
                    ))}
                    <label className="gallery-add">
                      {uploadingGallery ? "Envoi..." : "Ajouter photo"}
                      <input type="file" accept="image/*" onChange={handleGalleryUpload} disabled={uploadingGallery} hidden />
                    </label>
                  </div>
                </div>
              </div>

              <div className="row g-4 mt-2">
                <div className="col-lg-7">
                  <div className="card guide-panel">
                    <div className="card-body">
                      <h5>A propos de {user?.prenom || "ce guide"}</h5>
                      <div className="text-muted">
                        {description || "Aucune description pour le moment. Completez votre profil dans Parametres."}
                      </div>
                      {loadingProfile && <small className="text-muted">Chargement du profil...</small>}
                    </div>
                  </div>
                </div>
                <div className="col-lg-5">
                  <div className="card guide-panel">
                    <div className="card-body">
                      <h5>Langues parlees</h5>
                      <div className="d-grid gap-2">
                        {languesParlees.length === 0 && <div className="text-muted">Aucune langue renseignee.</div>}
                        {languesParlees.map((lang) => (
                          <div key={lang} className="language-pill">
                            <span>{lang}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="card guide-panel mt-4">
                    <div className="card-body">
                      <h5>Parcours de randonnee</h5>
                      <div className="map-mini">
                        <div className="map-placeholder">Carte parcours</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="row g-4 mt-2">
                <div className="col-lg-7">
                  <div className="card guide-panel">
                    <div className="card-body">
                      <h5>Competences cles</h5>
                      <div className="skill-list">
                        {competences.length === 0 && <div className="text-muted">Aucune competence renseignee.</div>}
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
                      <h5>Visites en attente</h5>
                      {pendingVisits.length === 0 && <p className="text-muted">Aucune visite en attente.</p>}
                      {pendingVisits.map((request) => (
                        <div key={request.id} className="visit-card">
                          <div>
                            <strong>{request.touristeId}</strong>
                            <div className="text-muted small">{request.dateVisite}</div>
                          </div>
                          <div className="d-flex gap-2">
                            <button className="btn btn-sm btn-success" onClick={() => onUpdateStatus(request.id, "acceptee")}>Accepter</button>
                            <button className="btn btn-sm btn-outline-danger" onClick={() => onUpdateStatus(request.id, "refusee")}>Refuser</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
    </div>
  );
}

export default EspaceGuide;
