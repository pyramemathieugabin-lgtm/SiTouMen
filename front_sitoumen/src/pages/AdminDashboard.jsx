import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useAuth } from "../context/AuthContext";
import "./css/AdminDashboard.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, "");
const DEFAULT_POSITION = { lat: -18.8792, lng: 47.5079 };

L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function resolvePhotoUrl(photoPath) {
  if (!photoPath) return "";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) return photoPath;
  return `${API_ROOT_URL}${photoPath}`;
}

function AdminLocationPicker({ position, onChange }) {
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

function AdminMapRecenter({ position }) {
  const map = useMap();
  useEffect(() => {
    map.setView([position.lat, position.lng], map.getZoom(), { animate: true });
  }, [map, position.lat, position.lng]);
  return null;
}

const getInitialLieu = () => ({ nom: "", description: "", existingPhotos: [], photoFiles: [] });
const getInitialAdminSiteForm = () => ({
  nom: "",
  categoriesText: "",
  description: "",
  localisation: "",
  localisation_url: "",
  localisation_lat: "",
  localisation_lng: "",
  place_id: "",
  maps_url: "",
  photoExisting: "",
  photoFile: null,
  lieux_visite: [getInitialLieu()],
});

function AdminDashboard() {
  const {
    adminStats,
    user,
    users,
    adminGuides,
    adminTouristSites,
    reports,
    fetchAdminData,
    validateGuide,
    updateGuideStatus,
    fetchAdminTouristSites,
    createAdminTouristSite,
    updateAdminTouristSite,
    deleteAdminTouristSite,
    fetchAdminProfile,
    updateAdminProfile,
  } = useAuth();

  const [feedback, setFeedback] = useState("");
  const [guideQuery, setGuideQuery] = useState("");
  const [busyGuideId, setBusyGuideId] = useState("");
  const [savingAdminSite, setSavingAdminSite] = useState(false);
  const [editingAdminSiteId, setEditingAdminSiteId] = useState("");
  const [showAdminSiteForm, setShowAdminSiteForm] = useState(false);
  const [siteSearchQuery, setSiteSearchQuery] = useState("");
  const [adminSiteSearchQuery, setAdminSiteSearchQuery] = useState("");
  const [adminSiteSearchResults, setAdminSiteSearchResults] = useState([]);
  const [adminSiteLocationStatus, setAdminSiteLocationStatus] = useState("");
  const [adminSiteForm, setAdminSiteForm] = useState(() => getInitialAdminSiteForm());
  const [adminProfileForm, setAdminProfileForm] = useState({
    nom: "",
    prenom: "",
    email: "",
    password: "",
    photoFile: null,
  });
  const [savingAdminProfile, setSavingAdminProfile] = useState(false);
  const [adminPhotoPreviewUrl, setAdminPhotoPreviewUrl] = useState("");
  const [adminPhotoCropState, setAdminPhotoCropState] = useState({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    baseScale: 1,
    imgWidth: 0,
    imgHeight: 0,
  });
  const [isAdminPhotoDragging, setIsAdminPhotoDragging] = useState(false);
  const [adminPhotoDragStart, setAdminPhotoDragStart] = useState({ x: 0, y: 0 });
  const [adminPhotoDragOrigin, setAdminPhotoDragOrigin] = useState({ x: 0, y: 0 });
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "dashboard";
  const profileCropBoxSize = 180;

  const totalGuides = adminGuides.length;
  const pendingGuidesCount = adminGuides.filter((guide) => !guide.isValidated).length;
  const workingGuidesCount = adminGuides.filter((guide) => guide.isValidated && guide.isActive).length;

  const filteredGuides = useMemo(() => {
    const query = guideQuery.trim().toLowerCase();
    if (!query) return adminGuides;
    return adminGuides.filter((guide) =>
      [guide.nom, guide.prenom, guide.email, guide.localisation, guide.specialite]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [adminGuides, guideQuery]);

  const filteredAdminSites = useMemo(() => {
    const query = siteSearchQuery.trim().toLowerCase();
    if (!query) return adminTouristSites;
    return adminTouristSites.filter((site) =>
      [site.nom, site.localisation, ...(site.categories || [])]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [adminTouristSites, siteSearchQuery]);

  const refresh = async () => {
    const result = await fetchAdminData();
    if (!result.success) {
      setFeedback(result.error);
      return;
    }
    setFeedback("");
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (activeTab !== "sites-touristiques") return;
    fetchAdminTouristSites();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "parametres") return;
    fetchAdminProfile();
  }, [activeTab]);

  useEffect(() => {
    setAdminProfileForm((prev) => ({
      ...prev,
      nom: user?.nom || "",
      prenom: user?.prenom || "",
      email: user?.email || "",
    }));
  }, [user?.nom, user?.prenom, user?.email]);

  useEffect(() => {
    if (!adminProfileForm.photoFile) {
      setAdminPhotoPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(adminProfileForm.photoFile);
    setAdminPhotoPreviewUrl(objectUrl);

    const img = new Image();
    img.onload = () => {
      const baseScale = Math.max(profileCropBoxSize / img.width, profileCropBoxSize / img.height);
      setAdminPhotoCropState({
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
  }, [adminProfileForm.photoFile]);

  const onValidateGuide = async (guideId) => {
    const result = await validateGuide(guideId);
    setFeedback(result.success ? "Guide valide." : result.error);
  };

  const onToggleGuideStatus = async (guide) => {
    setBusyGuideId(guide.id);
    const result = await updateGuideStatus(guide.id, !guide.isActive);
    setBusyGuideId("");
    setFeedback(result.success ? (guide.isActive ? "Guide bloque." : "Guide debloque.") : result.error);
  };

  const updateAdminSiteField = (field, value) => {
    setAdminSiteForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateLieuField = (index, field, value) => {
    setAdminSiteForm((prev) => ({
      ...prev,
      lieux_visite: prev.lieux_visite.map((lieu, idx) => (idx === index ? { ...lieu, [field]: value } : lieu)),
    }));
  };

  const addLieu = () => {
    setAdminSiteForm((prev) => ({ ...prev, lieux_visite: [...prev.lieux_visite, getInitialLieu()] }));
  };

  const removeLieu = (index) => {
    setAdminSiteForm((prev) => ({
      ...prev,
      lieux_visite: prev.lieux_visite.filter((_, idx) => idx !== index),
    }));
  };

  const resetAdminSiteForm = () => {
    setAdminSiteForm(getInitialAdminSiteForm());
    setEditingAdminSiteId("");
    setShowAdminSiteForm(false);
    setAdminSiteSearchQuery("");
    setAdminSiteSearchResults([]);
    setAdminSiteLocationStatus("");
  };

  const startCreateAdminSite = () => {
    setAdminSiteForm(getInitialAdminSiteForm());
    setEditingAdminSiteId("");
    setShowAdminSiteForm(true);
    setAdminSiteSearchQuery("");
    setAdminSiteSearchResults([]);
    setAdminSiteLocationStatus("");
  };

  const startEditAdminSite = (site) => {
    setEditingAdminSiteId(site._id || site.id);
    setAdminSiteForm({
      nom: site.nom || "",
      categoriesText: Array.isArray(site.categories) ? site.categories.join(", ") : "",
      description: site.description || "",
      localisation: site.localisation || "",
      localisation_url: site.localisation_url || "",
      localisation_lat: site.localisation_lat ?? "",
      localisation_lng: site.localisation_lng ?? "",
      place_id: site.place_id || "",
      maps_url: site.maps_url || "",
      photoExisting: site.photo_site || "",
      photoFile: null,
      lieux_visite: Array.isArray(site.lieux_visite) && site.lieux_visite.length
        ? site.lieux_visite.map((lieu) => ({
            nom: lieu.nom || "",
            description: lieu.description || "",
            existingPhotos: Array.isArray(lieu.photos) ? lieu.photos : [],
            photoFiles: [],
          }))
        : [getInitialLieu()],
    });
    setAdminSiteSearchQuery(site.localisation || "");
    setAdminSiteSearchResults([]);
    setAdminSiteLocationStatus("");
    setShowAdminSiteForm(true);
  };

  const buildAdminSiteFormData = () => {
    const formData = new FormData();
    formData.append("nom", adminSiteForm.nom.trim());
    formData.append("categories", adminSiteForm.categoriesText.trim());
    formData.append("description", adminSiteForm.description.trim());
    formData.append("localisation", adminSiteForm.localisation.trim());
    formData.append("localisation_url", adminSiteForm.localisation_url || "");
    formData.append("localisation_lat", String(adminSiteForm.localisation_lat || ""));
    formData.append("localisation_lng", String(adminSiteForm.localisation_lng || ""));
    formData.append("place_id", adminSiteForm.place_id || "");
    formData.append("maps_url", adminSiteForm.maps_url || "");

    if (adminSiteForm.photoFile) {
      formData.append("photo_site", adminSiteForm.photoFile);
    } else if (adminSiteForm.photoExisting) {
      formData.append("photo_site_existing", adminSiteForm.photoExisting);
    }

    const lieuxMeta = adminSiteForm.lieux_visite.map((lieu) => ({
      nom: (lieu.nom || "").trim(),
      description: (lieu.description || "").trim(),
      existing_photos: lieu.existingPhotos || [],
    }));
    formData.append("lieux_meta", JSON.stringify(lieuxMeta));

    adminSiteForm.lieux_visite.forEach((lieu, index) => {
      (lieu.photoFiles || []).forEach((file) => {
        formData.append(`lieu_${index}_photos`, file);
      });
    });

    return formData;
  };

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

  const handleAdminSiteMapChange = async ({ lat, lng }) => {
    updateAdminSiteField("localisation_lat", lat);
    updateAdminSiteField("localisation_lng", lng);
    const mapsUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
    updateAdminSiteField("maps_url", mapsUrl);
    updateAdminSiteField("localisation_url", mapsUrl);
    try {
      const address = await reverseGeocode(lat, lng);
      if (address) {
        updateAdminSiteField("localisation", address);
        setAdminSiteSearchQuery(address);
      }
      setAdminSiteLocationStatus("");
    } catch (error) {
      setAdminSiteLocationStatus("Adresse non disponible.");
    }
  };

  const handleAdminSiteSearch = async () => {
    const query = adminSiteSearchQuery.trim();
    if (query.length < 3) {
      setAdminSiteLocationStatus("Saisissez au moins 3 caracteres.");
      return;
    }
    setAdminSiteLocationStatus("Recherche en cours...");
    try {
      const results = await forwardGeocode(query);
      setAdminSiteSearchResults(results);
      setAdminSiteLocationStatus(results.length ? "" : "Aucun resultat trouve.");
    } catch (error) {
      setAdminSiteLocationStatus("Recherche impossible.");
    }
  };

  const selectAdminSiteSearchResult = (item) => {
    const lat = item.lat ? Number(item.lat) : null;
    const lng = item.lon ? Number(item.lon) : null;
    if (lat === null || lng === null) return;
    updateAdminSiteField("place_id", item.place_id ? String(item.place_id) : "");
    handleAdminSiteMapChange({ lat, lng });
    setAdminSiteSearchResults([]);
    setAdminSiteSearchQuery(item.display_name || "");
  };

  const useCurrentLocationForAdminSite = () => {
    if (!navigator.geolocation) {
      setAdminSiteLocationStatus("Geolocalisation non disponible sur ce navigateur.");
      return;
    }
    setAdminSiteLocationStatus("Localisation en cours...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        handleAdminSiteMapChange({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => setAdminSiteLocationStatus("Impossible de recuperer la position.")
    );
  };

  const onSubmitAdminSite = async (event) => {
    event.preventDefault();
    setSavingAdminSite(true);
    const payload = buildAdminSiteFormData();
    const result = editingAdminSiteId
      ? await updateAdminTouristSite(editingAdminSiteId, payload)
      : await createAdminTouristSite(payload);
    setSavingAdminSite(false);
    if (!result.success) {
      setFeedback(result.error);
      return;
    }
    setFeedback(editingAdminSiteId ? "Site touristique admin mis a jour." : "Site touristique admin publie.");
    resetAdminSiteForm();
  };

  const onDeleteAdminSite = async (siteId) => {
    const result = await deleteAdminTouristSite(siteId);
    if (!result.success) {
      setFeedback(result.error);
      return;
    }
    if (editingAdminSiteId === siteId) {
      resetAdminSiteForm();
    }
    setFeedback("Site touristique admin supprime.");
  };

  const updateAdminProfileField = (field, value) => {
    setAdminProfileForm((prev) => ({ ...prev, [field]: value }));
  };

  const clampAdminPhotoOffsets = (nextOffsetX, nextOffsetY, nextZoom = adminPhotoCropState.zoom) => {
    const scale = adminPhotoCropState.baseScale * nextZoom;
    const maxX = Math.max(0, (adminPhotoCropState.imgWidth * scale - profileCropBoxSize) / 2);
    const maxY = Math.max(0, (adminPhotoCropState.imgHeight * scale - profileCropBoxSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffsetX)),
      y: Math.min(maxY, Math.max(-maxY, nextOffsetY)),
    };
  };

  const handleAdminPhotoZoomChange = (value) => {
    const zoom = Number(value);
    const clamped = clampAdminPhotoOffsets(adminPhotoCropState.offsetX, adminPhotoCropState.offsetY, zoom);
    setAdminPhotoCropState((prev) => ({
      ...prev,
      zoom,
      offsetX: clamped.x,
      offsetY: clamped.y,
    }));
  };

  const startAdminPhotoDrag = (event) => {
    if (!adminPhotoPreviewUrl) return;
    event.preventDefault();
    setIsAdminPhotoDragging(true);
    setAdminPhotoDragStart({ x: event.clientX, y: event.clientY });
    setAdminPhotoDragOrigin({ x: adminPhotoCropState.offsetX, y: adminPhotoCropState.offsetY });
  };

  const onAdminPhotoDrag = (event) => {
    if (!isAdminPhotoDragging) return;
    const dx = event.clientX - adminPhotoDragStart.x;
    const dy = event.clientY - adminPhotoDragStart.y;
    const next = clampAdminPhotoOffsets(adminPhotoDragOrigin.x + dx, adminPhotoDragOrigin.y + dy);
    setAdminPhotoCropState((prev) => ({ ...prev, offsetX: next.x, offsetY: next.y }));
  };

  const stopAdminPhotoDrag = () => {
    if (isAdminPhotoDragging) {
      setIsAdminPhotoDragging(false);
    }
  };

  const createCroppedAdminPhotoFile = async () => {
    if (!adminProfileForm.photoFile || !adminPhotoPreviewUrl) return null;

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = profileCropBoxSize;
        canvas.height = profileCropBoxSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        const scale = adminPhotoCropState.baseScale * adminPhotoCropState.zoom;
        const drawWidth = img.width * scale;
        const drawHeight = img.height * scale;
        const drawX = profileCropBoxSize / 2 - drawWidth / 2 + adminPhotoCropState.offsetX;
        const drawY = profileCropBoxSize / 2 - drawHeight / 2 + adminPhotoCropState.offsetY;

        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, profileCropBoxSize, profileCropBoxSize);
        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(null);
              return;
            }
            resolve(new File([blob], "photo_profil_admin.jpg", { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.92
        );
      };
      img.src = adminPhotoPreviewUrl;
    });
  };

  const onSubmitAdminProfile = async (event) => {
    event.preventDefault();
    setSavingAdminProfile(true);
    const payload = new FormData();
    payload.append("nom", (adminProfileForm.nom || "").trim());
    payload.append("prenom", (adminProfileForm.prenom || "").trim());
    payload.append("email", (adminProfileForm.email || "").trim());
    if ((adminProfileForm.password || "").trim()) {
      payload.append("password", adminProfileForm.password.trim());
    }
    if (adminProfileForm.photoFile) {
      const croppedFile = await createCroppedAdminPhotoFile();
      if (!croppedFile) {
        setSavingAdminProfile(false);
        setFeedback("Impossible de traiter la photo de profil.");
        return;
      }
      payload.append("photo_profil", croppedFile);
    }

    const result = await updateAdminProfile(payload);
    setSavingAdminProfile(false);
    if (!result.success) {
      setFeedback(result.error);
      return;
    }
    setAdminProfileForm((prev) => ({ ...prev, password: "", photoFile: null }));
    setFeedback("Profil admin mis a jour.");
  };

  return (
    <div className="admin-dashboard-page">
      <div className="container py-4 admin-dashboard-shell">
        <section className="admin-hero admin-reveal" style={{ "--delay": "20ms" }}>
          <div>
            <h2 className="mb-2">Administration</h2>
            <p className="mb-0">Pilotage de la plateforme: guides, sites touristiques et parametres.</p>
          </div>
          <button className="btn admin-refresh-btn" onClick={refresh}>Actualiser</button>
        </section>
        {feedback && <div className="alert admin-feedback admin-reveal" style={{ "--delay": "60ms" }}>{feedback}</div>}

      {activeTab === "dashboard" && (
        <div className="row g-4">
          <div className="col-lg-3 col-md-6 admin-reveal" style={{ "--delay": "80ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h5>Guides inscrits</h5><p className="display-6 mb-0">{adminStats.guidesInscrits}</p></div></div></div>
          <div className="col-lg-3 col-md-6 admin-reveal" style={{ "--delay": "130ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h5>Guides qui ne marchent pas</h5><p className="display-6 mb-0">{adminStats.guidesNonOperationnels}</p></div></div></div>
          <div className="col-lg-3 col-md-6 admin-reveal" style={{ "--delay": "180ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h5>Touristes inscrits</h5><p className="display-6 mb-0">{adminStats.touristesInscrits}</p></div></div></div>
          <div className="col-lg-3 col-md-6 admin-reveal" style={{ "--delay": "230ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h5>Touristes avec reservations</h5><p className="display-6 mb-0">{adminStats.touristesAvecReservations}</p></div></div></div>
        </div>
      )}

      {activeTab === "guides" && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4 admin-reveal" style={{ "--delay": "90ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h6 className="text-muted mb-2">Guides inscrits</h6><p className="h3 mb-0">{totalGuides}</p></div></div></div>
            <div className="col-md-4 admin-reveal" style={{ "--delay": "130ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h6 className="text-muted mb-2">Guides en attente</h6><p className="h3 mb-0">{pendingGuidesCount}</p></div></div></div>
            <div className="col-md-4 admin-reveal" style={{ "--delay": "170ms" }}><div className="card admin-kpi-card h-100"><div className="card-body"><h6 className="text-muted mb-2">Guides qui marchent</h6><p className="h3 mb-0">{workingGuidesCount}</p></div></div></div>
          </div>
          <div className="card admin-panel admin-reveal" style={{ "--delay": "210ms" }}>
            <div className="card-body">
              <h5 className="mb-3">Gestion des guides</h5>
              <input type="search" className="form-control admin-search-input mb-3" placeholder="Rechercher par nom, email, ville, specialite..." value={guideQuery} onChange={(e) => setGuideQuery(e.target.value)} />
              {!filteredGuides.length && <p className="mb-0">Aucun guide trouve.</p>}
              {filteredGuides.map((guide, index) => (
                <div key={guide.id} className="admin-list-item border rounded p-3 mb-2 admin-reveal" style={{ "--delay": `${90 + index * 25}ms` }}>
                  <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                    <div>
                      <div className="fw-semibold">{guide.prenom} {guide.nom}</div>
                      <small className="d-block text-muted">{guide.email || "Email non renseigne"}</small>
                      <small className="d-block text-muted">{guide.localisation || "-"} - {guide.specialite || "-"}</small>
                      <small className="d-block text-muted">Validation: {guide.isValidated ? "Valide" : "En attente"} | Compte: {guide.isActive ? "Actif" : "Bloque"}</small>
                    </div>
                    <div className="d-flex gap-2">
                      {!guide.isValidated && <button className="btn btn-sm btn-success" onClick={() => onValidateGuide(guide.id)}>Valider</button>}
                      <button className={`btn btn-sm ${guide.isActive ? "btn-outline-danger" : "btn-outline-success"}`} onClick={() => onToggleGuideStatus(guide)} disabled={busyGuideId === guide.id}>
                        {guide.isActive ? "Bloquer" : "Debloquer"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === "sites-touristiques" && (
        <div className="card admin-panel admin-reveal" style={{ "--delay": "80ms" }}>
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="mb-0">Gestion des sites touristiques</h5>
              <button type="button" className="btn btn-success btn-sm admin-action-btn" onClick={startCreateAdminSite}>
                Ajouter un site touristique
              </button>
            </div>

            <input
              type="search"
              className="form-control admin-search-input mb-3"
              placeholder="Rechercher un site publie (nom, localisation, categorie)..."
              value={siteSearchQuery}
              onChange={(e) => setSiteSearchQuery(e.target.value)}
            />

            {!filteredAdminSites.length && <p className="mb-0 text-muted">Aucun site touristique trouve.</p>}
            {filteredAdminSites.map((site, index) => (
              <div key={site._id || site.id} className="admin-site-item border rounded p-3 mb-2 admin-reveal" style={{ "--delay": `${120 + index * 30}ms` }}>
                <div className="d-flex gap-3 flex-wrap">
                  {site.photo_site && (
                    <img
                      src={resolvePhotoUrl(site.photo_site)}
                      alt={site.nom}
                      className="admin-site-thumb"
                    />
                  )}
                  <div className="flex-grow-1">
                    <div className="fw-semibold">{site.nom}</div>
                    <small className="d-block text-muted">{site.localisation || "-"}</small>
                    <small className="d-block text-muted">Categories: {(site.categories || []).join(", ") || "-"}</small>
                    <small className="d-block text-muted">Choses a visiter: {Array.isArray(site.lieux_visite) ? site.lieux_visite.length : 0}</small>
                  </div>
                  <div className="d-flex gap-2 align-items-start">
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => startEditAdminSite(site)}>Modifier</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onDeleteAdminSite(site._id || site.id)}>Supprimer</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "parametres" && (
        <div className="card admin-panel admin-reveal" style={{ "--delay": "90ms" }}>
          <div className="card-body">
            <h5>Parametres</h5>
            <p className="text-muted mb-3">Mettez a jour votre profil administrateur.</p>
            <form className="row g-3 admin-settings-form" onSubmit={onSubmitAdminProfile}>
              <div className="col-md-6">
                <label className="form-label">Nom</label>
                <input
                  type="text"
                  className="form-control"
                  value={adminProfileForm.nom}
                  onChange={(e) => updateAdminProfileField("nom", e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Prenom</label>
                <input
                  type="text"
                  className="form-control"
                  value={adminProfileForm.prenom}
                  onChange={(e) => updateAdminProfileField("prenom", e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Adresse email</label>
                <input
                  type="email"
                  className="form-control"
                  value={adminProfileForm.email}
                  onChange={(e) => updateAdminProfileField("email", e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Nouveau mot de passe</label>
                <input
                  type="password"
                  className="form-control"
                  value={adminProfileForm.password}
                  onChange={(e) => updateAdminProfileField("password", e.target.value)}
                  placeholder="Laisser vide pour ne pas changer"
                />
              </div>
              <div className="col-md-8">
                <label className="form-label">Photo de profil</label>
                <input
                  type="file"
                  accept="image/*"
                  className="form-control"
                  onChange={(e) => updateAdminProfileField("photoFile", e.target.files?.[0] || null)}
                />
              </div>
              <div className="col-md-4 d-flex align-items-end">
                {user?.photo_profil ? (
                  <img
                    src={resolvePhotoUrl(user.photo_profil)}
                    alt="Profil admin"
                    className="admin-profile-current"
                  />
                ) : (
                  <div className="text-muted">Aucune photo</div>
                )}
              </div>
              {adminPhotoPreviewUrl && (
                <div className="col-12">
                  <label className="form-label">Ajuster la position de la photo</label>
                  <div
                    onMouseDown={startAdminPhotoDrag}
                    onMouseMove={onAdminPhotoDrag}
                    onMouseUp={stopAdminPhotoDrag}
                    onMouseLeave={stopAdminPhotoDrag}
                    className="admin-photo-cropper"
                    style={{
                      cursor: isAdminPhotoDragging ? "grabbing" : "grab",
                      "--crop-size": `${profileCropBoxSize}px`,
                    }}
                  >
                    <img
                      src={adminPhotoPreviewUrl}
                      alt="Apercu photo admin"
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: `translate(calc(-50% + ${adminPhotoCropState.offsetX}px), calc(-50% + ${adminPhotoCropState.offsetY}px)) scale(${adminPhotoCropState.zoom})`,
                        transformOrigin: "center center",
                        width: adminPhotoCropState.imgWidth ? `${adminPhotoCropState.imgWidth * adminPhotoCropState.baseScale}px` : "auto",
                        height: adminPhotoCropState.imgHeight ? `${adminPhotoCropState.imgHeight * adminPhotoCropState.baseScale}px` : "auto",
                        objectFit: "cover",
                        userSelect: "none",
                        pointerEvents: "none",
                      }}
                    />
                  </div>
                  <small className="text-muted d-block mt-2">Mode cover active: glissez l'image pour ajuster la position.</small>
                  <label className="form-label mt-2">Zoom</label>
                  <input
                    type="range"
                    className="form-range admin-zoom-range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={adminPhotoCropState.zoom}
                    onChange={(e) => handleAdminPhotoZoomChange(e.target.value)}
                  />
                </div>
              )}
              <div className="col-12">
                <button type="submit" className="btn btn-success" disabled={savingAdminProfile}>
                  {savingAdminProfile ? "Enregistrement..." : "Enregistrer les modifications"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === "sites-touristiques" && showAdminSiteForm && (
        <div className="sitoumen-modal-backdrop" onClick={resetAdminSiteForm}>
          <div className="sitoumen-modal guide-site-modal admin-site-form-modal" onClick={(event) => event.stopPropagation()}>
            <form className="row g-3 guide-minimal-form" onSubmit={onSubmitAdminSite}>
              <div className="col-12">
                <h6 className="guide-site-modal-title mb-1">
                  {editingAdminSiteId ? "Modifier un site touristique admin" : "Ajouter un site touristique admin"}
                </h6>
                <small className="text-muted">Publication admin privee: visible seulement comme modele pour les guides.</small>
              </div>

              <div className="col-md-6">
                <label className="form-label">Nom du site touristique</label>
                <input className="form-control" value={adminSiteForm.nom} onChange={(e) => updateAdminSiteField("nom", e.target.value)} required />
              </div>
              <div className="col-md-6">
                <label className="form-label">Categories/Types (separes par virgule)</label>
                <input className="form-control" value={adminSiteForm.categoriesText} onChange={(e) => updateAdminSiteField("categoriesText", e.target.value)} placeholder="Nature, Culture, Aventure" required />
              </div>
              <div className="col-12">
                <label className="form-label">Description / interet principal</label>
                <textarea className="form-control" rows="3" value={adminSiteForm.description} onChange={(e) => updateAdminSiteField("description", e.target.value)} required />
              </div>
              <div className="col-12">
                <label className="form-label">Localisation</label>
                <input className="form-control" value={adminSiteForm.localisation} readOnly placeholder="Definie via OpenStreetMap" required />
              </div>
              <div className="col-12">
                <label className="form-label">Choisir la position sur la carte</label>
                <div style={{ height: 240, borderRadius: 12, overflow: "hidden", border: "1px solid #ced4da" }}>
                  <MapContainer
                    center={[
                      Number(adminSiteForm.localisation_lat || DEFAULT_POSITION.lat),
                      Number(adminSiteForm.localisation_lng || DEFAULT_POSITION.lng),
                    ]}
                    zoom={13}
                    style={{ height: "100%", width: "100%" }}
                  >
                    <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <AdminMapRecenter
                      position={{
                        lat: Number(adminSiteForm.localisation_lat || DEFAULT_POSITION.lat),
                        lng: Number(adminSiteForm.localisation_lng || DEFAULT_POSITION.lng),
                      }}
                    />
                    <AdminLocationPicker
                      position={{
                        lat: Number(adminSiteForm.localisation_lat || DEFAULT_POSITION.lat),
                        lng: Number(adminSiteForm.localisation_lng || DEFAULT_POSITION.lng),
                      }}
                      onChange={(coords) => handleAdminSiteMapChange(coords)}
                    />
                  </MapContainer>
                </div>
                <div className="mt-2">
                  <label className="form-label">Rechercher un lieu</label>
                  <div className="d-flex gap-2">
                    <input
                      type="text"
                      className="form-control"
                      value={adminSiteSearchQuery}
                      onChange={(event) => setAdminSiteSearchQuery(event.target.value)}
                      placeholder="Ex: Avenue de l'Independance, Antananarivo"
                    />
                    <button type="button" className="btn btn-outline-primary" onClick={handleAdminSiteSearch}>
                      Rechercher
                    </button>
                  </div>
                  {adminSiteSearchResults.length > 0 && (
                    <div className="list-group mt-2">
                      {adminSiteSearchResults.map((item) => (
                        <button
                          key={`${item.place_id}-${item.osm_id}`}
                          type="button"
                          className="list-group-item list-group-item-action"
                          onClick={() => selectAdminSiteSearchResult(item)}
                        >
                          {item.display_name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="d-flex flex-column flex-md-row gap-2 mt-2">
                  <button type="button" className="btn btn-outline-success btn-sm" onClick={useCurrentLocationForAdminSite}>
                    Utiliser ma position actuelle
                  </button>
                  {adminSiteLocationStatus && <small className="text-muted align-self-center">{adminSiteLocationStatus}</small>}
                </div>
              </div>
              <div className="col-12">
                <label className="form-label">Lien OpenStreetMap</label>
                <input className="form-control" value={adminSiteForm.maps_url || adminSiteForm.localisation_url || ""} readOnly placeholder="Genere automatiquement" />
              </div>
              <div className="col-12">
                <label className="form-label">Photo du site touristique</label>
                <input type="file" accept="image/*" className="form-control" onChange={(e) => updateAdminSiteField("photoFile", e.target.files?.[0] || null)} />
                {!adminSiteForm.photoFile && adminSiteForm.photoExisting && (
                  <small className="text-muted d-block mt-1">Photo actuelle conservee.</small>
                )}
              </div>

              <div className="col-12">
                <label className="form-label">Choses a visiter</label>
                {adminSiteForm.lieux_visite.map((lieu, index) => (
                  <div key={`lieu-${index}`} className="border rounded p-2 mb-2">
                    <input className="form-control mb-2" placeholder="Nom de la chose a visiter" value={lieu.nom} onChange={(e) => updateLieuField(index, "nom", e.target.value)} required />
                    <textarea
                      className="form-control mb-2"
                      rows="2"
                      placeholder="Description de la chose a visiter"
                      value={lieu.description || ""}
                      onChange={(e) => updateLieuField(index, "description", e.target.value)}
                    />
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="form-control"
                      onChange={(e) => updateLieuField(index, "photoFiles", Array.from(e.target.files || []))}
                    />
                    {(lieu.existingPhotos || []).length > 0 && (
                      <small className="text-muted d-block mt-1">{lieu.existingPhotos.length} photo(s) deja enregistree(s).</small>
                    )}
                    {adminSiteForm.lieux_visite.length > 1 && (
                      <button type="button" className="btn btn-sm btn-outline-danger mt-2" onClick={() => removeLieu(index)}>Retirer cette chose</button>
                    )}
                  </div>
                ))}
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={addLieu}>Ajouter une autre chose</button>
              </div>

              <div className="col-12 d-flex gap-2 justify-content-end">
                <button type="button" className="btn btn-outline-secondary" onClick={resetAdminSiteForm}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-success" disabled={savingAdminSite}>
                  {savingAdminSite ? "Enregistrement..." : editingAdminSiteId ? "Mettre a jour" : "Publier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export default AdminDashboard;
