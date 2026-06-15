import React, { createContext, useContext, useEffect, useState } from "react";
import { api, extractErrorMessage, setAuthToken } from "../services/api";

const AuthContext = createContext();

const STORAGE_KEYS = {
  user: "user",
  token: "authToken",
  notificationsRead: "notificationsRead",
};

const NOTIFICATION_WINDOW_DAYS = 7;
const SUPPORTED_ROLES = new Set(["guide", "touriste", "admin"]);

const toFrontendGuide = (guide) => ({
  id: guide._id,
  nom: guide.nom,
  prenom: guide.prenom,
  email: guide.email || "",
  telephone: guide.telephone || "",
  photoProfil: guide.photo_profil || guide.photoProfil || "",
  localisation: guide.localisation,
  localisationLat: guide.localisation_lat,
  localisationLng: guide.localisation_lng,
  langues: guide.langues_parlees || [],
  specialite: guide.specialite,
  experience: guide.experience,
  prix: guide.prix,
  description: guide.description,
  competences: guide.competences || [],
  assuranceProfessionnelle: guide.assurance_professionnelle || "",
  certificationGuide: guide.certification_guide || "",
  specialisationTouristique: guide.specialisation_touristique || "",
  experiencesProfessionnelles: guide.experiences_professionnelles || [],
  profileCompletion: guide.profile_completion || null,
  rating: guide.rating || 0,
  reviewsCount: guide.reviews_count || guide.reviewsCount || 0,
  isValidated: guide.is_validated,
  isActive: guide.is_active !== false,
});

const toFrontendRequest = (request) => ({
  id: request._id,
  guideId: request.guide_id,
  touristeId: request.touriste_id,
  dateVisite: request.date_visite,
  dateFinVisite: request.date_fin_visite,
  dureeVisite: request.duree_visite,
  dureeUnite: request.duree_unite,
  raisonVisite: request.raison_visite || request.message || "",
  circuitNom: request.circuit_nom,
  circuitId: request.circuit_id,
  createdAt: request.created_at,
  message: request.message,
  statut: request.statut,
  paid: request.paid,
  otherUser: request.other_user
    ? {
        id: request.other_user.id,
        nom: request.other_user.nom,
        prenom: request.other_user.prenom,
        photo_profil: request.other_user.photo_profil,
      }
    : null,
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState([]);
  const [guides, setGuides] = useState([]);
  const [adminGuides, setAdminGuides] = useState([]);
  const [adminTouristSites, setAdminTouristSites] = useState([]);
  const [adminStats, setAdminStats] = useState({
    guidesInscrits: 0,
    guidesNonOperationnels: 0,
    touristesInscrits: 0,
    touristesAvecReservations: 0,
  });
  const [visitRequests, setVisitRequests] = useState([]);
  const [reports, setReports] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [notificationsAll, setNotificationsAll] = useState([]);
  const [notificationsRead, setNotificationsRead] = useState(new Set());

  const bootstrap = async () => {
    const token = localStorage.getItem(STORAGE_KEYS.token);
    const storedUser = localStorage.getItem(STORAGE_KEYS.user);

    try {
      await api.get("/health/");
    } catch {
      // Health peut echouer si backend non demarre.
    }

    if (!token || !storedUser) {
      setLoading(false);
      return;
    }

    const parsedUser = JSON.parse(storedUser);
    if (!SUPPORTED_ROLES.has(parsedUser?.role)) {
      localStorage.removeItem(STORAGE_KEYS.token);
      localStorage.removeItem(STORAGE_KEYS.user);
      setAuthToken(null);
      setLoading(false);
      return;
    }
    setAuthToken(token);
    setUser(parsedUser);
    setIsAuthenticated(true);

    const storedReads = localStorage.getItem(STORAGE_KEYS.notificationsRead);
    if (storedReads) {
      try {
        const parsed = JSON.parse(storedReads);
        const userReads = parsed[parsedUser._id] || parsed[parsedUser.id] || [];
        setNotificationsRead(new Set(userReads));
      } catch {
        // ignore
      }
    }

    if (parsedUser.role === "admin") {
      await fetchAdminData();
    } else {
      await fetchMyVisitRequests();
      await refreshUnreadMessagesCount();
    }

    setLoading(false);
  };

  useEffect(() => {
    bootstrap();
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user || user.role === "admin") return undefined;
    const intervalId = setInterval(() => {
      fetchMyVisitRequests();
      refreshUnreadMessagesCount();
    }, 30000);
    return () => clearInterval(intervalId);
  }, [isAuthenticated, user?.role]);

  const persistSession = (nextUser, token) => {
    setAuthToken(token);
    localStorage.setItem(STORAGE_KEYS.token, token);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser));
    setUser(nextUser);
    setIsAuthenticated(true);
  };

  const clearSession = () => {
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
    setUser(null);
    setIsAuthenticated(false);
    setNotificationsRead(new Set());
  };

  const syncCurrentUser = (nextUser) => {
    if (!nextUser) return;
    const mergedUser = { ...(user || {}), ...nextUser };
    setUser(mergedUser);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(mergedUser));
  };

  const login = async (email, password) => {
    try {
      const { data } = await api.post("/auth/login/", { email, password });
      if (!SUPPORTED_ROLES.has(data?.user?.role)) {
        clearSession();
        return { success: false, error: "Ce role utilisateur n'est plus supporte par la plateforme." };
      }
      persistSession(data.user, data.token);

      if (data.user.role === "admin") {
        await fetchAdminData();
      }

      return { success: true, user: data.user };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Connexion impossible") };
    }
  };

  const register = async (formData) => {
    try {
      const payload = new FormData();
      payload.append("nom", formData.nom);
      payload.append("prenom", formData.prenom);
      payload.append("email", formData.email);
      payload.append("telephone", formData.telephone);
      payload.append("password", formData.password);
      payload.append("photo_profil", formData.photoProfilFile);

      if (formData.userType === "guide") {
        payload.append("sexe", formData.sexe);
        payload.append("date_naissance", formData.dateNaissance);
        payload.append("localisation", formData.localisation);
        payload.append("localisation_lat", String(formData.localisationLat));
        payload.append("localisation_lng", String(formData.localisationLng));
        payload.append("experience", String(Number(formData.experience || 0)));
        payload.append("specialite", formData.specialite);
        payload.append("specialisation_touristique", formData.specialisationTouristique || formData.specialite);
        payload.append("description", formData.description);
        payload.append("licence_guide", formData.licenceGuide);
        payload.append("telephone_whatsapp", formData.telephoneWhatsapp || "");
        payload.append("assurance_professionnelle", formData.assuranceProfessionnelle || "");
        payload.append("certification_guide", formData.certificationGuide || "");
        payload.append("prix", String(Number(formData.prix || 0)));
        (formData.languesParlees || []).forEach((lang) => payload.append("langues_parlees", lang));
        (formData.competencesProfessionnelles || []).forEach((item) => payload.append("competences", item));
        (formData.experiencesProfessionnelles || []).forEach((item) => payload.append("experiences_professionnelles", item));

        await api.post("/auth/register/guide/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        payload.append("nationalite", formData.nationalite);
        payload.append("sexe", formData.sexe || "");
        payload.append("langue_preferee", formData.languePreferee);
        payload.append("pays_residence", formData.paysResidence);
        (formData.centresInteret || []).forEach((item) => payload.append("centres_interet", item));

        await api.post("/auth/register/tourist/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }

      return await login(formData.email, formData.password);
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Inscription impossible") };
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout/");
    } catch {
      // Session locale doit quand meme etre videe.
    }
    clearSession();
    setUsers([]);
    setGuides([]);
    setAdminGuides([]);
    setAdminTouristSites([]);
    setAdminStats({
      guidesInscrits: 0,
      guidesNonOperationnels: 0,
      touristesInscrits: 0,
      touristesAvecReservations: 0,
    });
    setVisitRequests([]);
    setReports([]);
    setMessages([]);
    setUnreadMessagesCount(0);
    setNotificationCount(0);
    setNotifications([]);
    setNotificationsAll([]);
    setNotificationsRead(new Set());
  };

  const fetchGuides = async (filters = {}) => {
    try {
      const { data } = await api.get("/guides/search/", { params: filters });
      const normalized = (data.guides || []).map(toFrontendGuide);
      setGuides(normalized);
      return { success: true, guides: normalized };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Impossible de charger les guides") };
    }
  };

  const createVisitRequest = async ({ guideId, dateVisite, dureeVisite, dureeUnite = "jours", raisonVisite }) => {
    try {
      await api.post("/visits/", {
        guide_id: guideId,
        date_visite: dateVisite,
        duree_visite: dureeVisite,
        duree_unite: dureeUnite,
        raison_visite: raisonVisite,
      });
      await fetchMyVisitRequests();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Envoi de demande impossible") };
    }
  };

  const fetchMyVisitRequests = async () => {
    try {
      const { data } = await api.get("/visits/mine/");
      const normalized = (data.requests || []).map(toFrontendRequest);
      setVisitRequests(normalized);
      updateNotificationCount(normalized);
      return { success: true, requests: normalized };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Chargement des demandes impossible") };
    }
  };

  const updateVisitRequestStatus = async (requestId, statut) => {
    try {
      await api.patch(`/visits/${requestId}/status/`, { statut });
      await fetchMyVisitRequests();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Mise a jour du statut impossible") };
    }
  };

  const fetchAdminData = async () => {
    try {
      const [guidesRes, usersRes, reportsRes, statsRes] = await Promise.all([
        api.get("/admin/guides/"),
        api.get("/admin/users/"),
        api.get("/admin/reports/"),
        api.get("/admin/stats/"),
      ]);

      const normalizedGuides = (guidesRes.data.guides || []).map(toFrontendGuide);
      setAdminGuides(normalizedGuides);
      setGuides(normalizedGuides.filter((g) => !g.isValidated));
      setUsers(
        (usersRes.data.users || [])
          .filter((u) => SUPPORTED_ROLES.has(u?.role))
          .map((u) => ({ ...u, id: u._id }))
      );
      setReports((reportsRes.data.reports || []).map((r) => ({ ...r, id: r._id })));
      const stats = statsRes.data?.stats || {};
      setAdminStats({
        guidesInscrits: Number(stats.guides_inscrits || 0),
        guidesNonOperationnels: Number(stats.guides_non_operationnels || 0),
        touristesInscrits: Number(stats.touristes_inscrits || 0),
        touristesAvecReservations: Number(stats.touristes_avec_reservations || 0),
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Chargement des donnees admin impossible") };
    }
  };

  const validateGuide = async (guideId) => {
    try {
      await api.patch(`/admin/guides/${guideId}/validate/`);
      await fetchAdminData();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Validation du guide impossible") };
    }
  };

  const createReport = async ({ cible, motif }) => {
    try {
      await api.post("/reports/", { cible, motif });
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Creation du signalement impossible") };
    }
  };

  const updateReportStatus = async (reportId, statut) => {
    try {
      await api.patch(`/admin/reports/${reportId}/status/`, { statut });
      await fetchAdminData();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Mise a jour du signalement impossible") };
    }
  };

  const fetchMessages = async (visitRequestId) => {
    try {
      const { data } = await api.get(`/messages/${visitRequestId}/`);
      const normalized = (data.messages || []).map((m) => ({ ...m, id: m._id }));
      setMessages(normalized);
      await refreshUnreadMessagesCount();
      return { success: true, messages: normalized };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Chargement des messages impossible") };
    }
  };

  const updateGuideStatus = async (guideId, isActive) => {
    try {
      await api.patch(`/admin/guides/${guideId}/status/`, { is_active: isActive });
      await fetchAdminData();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Mise a jour du guide impossible") };
    }
  };

  const fetchAdminTouristSites = async () => {
    try {
      const { data } = await api.get("/admin/sites-touristiques/");
      const sites = (data.sites_touristiques || []).map((site) => ({ ...site, id: site._id }));
      setAdminTouristSites(sites);
      return { success: true, sites };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Chargement des sites admin impossible") };
    }
  };

  const createAdminTouristSite = async (payload) => {
    try {
      await api.post("/admin/sites-touristiques/", payload, payload instanceof FormData ? {
        headers: { "Content-Type": "multipart/form-data" },
      } : undefined);
      await fetchAdminTouristSites();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Publication du site admin impossible") };
    }
  };

  const updateAdminTouristSite = async (siteId, payload) => {
    try {
      if (payload instanceof FormData) {
        await api.post(`/admin/sites-touristiques/${siteId}/`, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        await api.patch(`/admin/sites-touristiques/${siteId}/`, payload);
      }
      await fetchAdminTouristSites();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Mise a jour du site admin impossible") };
    }
  };

  const deleteAdminTouristSite = async (siteId) => {
    try {
      await api.delete(`/admin/sites-touristiques/${siteId}/`);
      await fetchAdminTouristSites();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Suppression du site admin impossible") };
    }
  };

  const fetchAdminProfile = async () => {
    try {
      const { data } = await api.get("/admin/me/");
      if (data?.user) {
        syncCurrentUser(data.user);
      }
      return { success: true, user: data?.user || null };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Chargement du profil admin impossible") };
    }
  };

  const updateAdminProfile = async (payload) => {
    try {
      let data = null;
      if (payload instanceof FormData) {
        const response = await api.post("/admin/me/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        data = response.data;
      } else {
        const response = await api.patch("/admin/me/", payload);
        data = response.data;
      }
      if (data?.user) {
        syncCurrentUser(data.user);
      }
      return { success: true, user: data?.user || null };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Mise a jour du profil admin impossible") };
    }
  };

  const sendMessage = async (visitRequestId, contenu, attachmentFile = null) => {
    try {
      if (attachmentFile) {
        const payload = new FormData();
        payload.append("visit_request_id", visitRequestId);
        payload.append("contenu", contenu || "");
        payload.append("attachment", attachmentFile);
        await api.post("/messages/", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        await api.post("/messages/", {
          visit_request_id: visitRequestId,
          contenu,
        });
      }
      await fetchMessages(visitRequestId);
      await refreshUnreadMessagesCount();
      return { success: true };
    } catch (error) {
      return { success: false, error: extractErrorMessage(error, "Envoi du message impossible") };
    }
  };

  const refreshUnreadMessagesCount = async () => {
    try {
      const [visitUnreadRes, directUnreadRes] = await Promise.all([
        api.get("/messages/unread/"),
        api.get("/direct-messages/unread/").catch(() => ({ data: { unread_count: 0 } })),
      ]);
      const counts = visitUnreadRes.data.counts || {};
      const visitsTotal = Object.values(counts).reduce((sum, value) => sum + Number(value || 0), 0);
      const directTotal = Number(directUnreadRes.data?.unread_count || 0);
      const total = visitsTotal + directTotal;
      setUnreadMessagesCount(total);
      return total;
    } catch {
      setUnreadMessagesCount(0);
      return 0;
    }
  };

  const persistReadIds = (userId, ids) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.notificationsRead);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed[userId] = Array.from(ids);
      localStorage.setItem(STORAGE_KEYS.notificationsRead, JSON.stringify(parsed));
    } catch {
      // ignore
    }
  };

  const updateNotificationCount = (requests = visitRequests) => {
    if (!user) {
      setNotificationCount(0);
      setNotifications([]);
      return;
    }
    const now = new Date();
    const inThreeDays = new Date(now);
    inThreeDays.setDate(now.getDate() + NOTIFICATION_WINDOW_DAYS);
    let count = 0;
    const items = [];

    if (user.role === "guide") {
      const pending = requests.filter((req) => req.statut === "en_attente");
      count += pending.length;
      pending.forEach((req) => {
        const label = req.otherUser ? `${req.otherUser.prenom || ""} ${req.otherUser.nom || ""}`.trim() : "Un touriste";
        items.push({
          id: `pending-${req.id}`,
          title: "Nouvelle reservation",
          detail: `${label} a envoye une demande.`,
          link: "/espace-guide?tab=reservations",
          icon: "booking",
          date: req.createdAt || req.dateVisite,
        });
      });
    }

    const upcoming = requests.filter((req) => {
      if (req.statut !== "acceptee") return false;
      const date = new Date(req.dateVisite);
      return !Number.isNaN(date.getTime()) && date >= now && date <= inThreeDays;
    });
    count += upcoming.length;
    upcoming.forEach((req) => {
      const label = req.otherUser ? `${req.otherUser.prenom || ""} ${req.otherUser.nom || ""}`.trim() : "Visite";
      items.push({
        id: `upcoming-${req.id}`,
        title: "Visite proche",
        detail: `${label} - ${req.dateVisite || ""}`,
        link: user.role === "guide" ? "/espace-guide?tab=reservations" : "/demandes",
        icon: "calendar",
        date: req.dateVisite,
      });
    });

    const sorted = items.sort((a, b) => {
      const dateA = new Date(a.date || 0).getTime();
      const dateB = new Date(b.date || 0).getTime();
      return dateB - dateA;
    });
    const readIds = notificationsRead;
    const unread = sorted.filter((item) => !readIds.has(item.id));
    setNotificationCount(unread.length);
    setNotifications(unread.slice(0, 8));
    setNotificationsAll(sorted);
  };

  const markNotificationRead = (notificationId) => {
    if (!notificationId) return;
    const ids = new Set(notificationsRead);
    ids.add(notificationId);
    setNotificationsRead(ids);
    if (user?._id || user?.id) {
      persistReadIds(user._id || user.id, ids);
    }
    const remaining = notifications.filter((item) => item.id !== notificationId);
    setNotifications(remaining);
    setNotificationCount(Math.max(0, remaining.length));
  };

  const markAllNotificationsRead = () => {
    const ids = new Set(notificationsAll.map((item) => item.id));
    setNotificationsRead(ids);
    if (user?._id || user?.id) {
      persistReadIds(user._id || user.id, ids);
    }
    setNotificationCount(0);
    setNotifications([]);
  };

  const isGuide = () => user?.role === "guide";
  const isTouriste = () => user?.role === "touriste";
  const isAdmin = () => user?.role === "admin";

  const value = {
    user,
    isAuthenticated,
    loading,
    users,
    guides,
    adminGuides,
    adminTouristSites,
    adminStats,
    visitRequests,
    reports,
    messages,
    unreadMessagesCount,
    notificationCount,
    notifications,
    notificationsAll,
    markNotificationRead,
    markAllNotificationsRead,
    login,
    register,
    logout,
    fetchGuides,
    createVisitRequest,
    fetchMyVisitRequests,
    updateVisitRequestStatus,
    fetchAdminData,
    validateGuide,
    updateGuideStatus,
    fetchAdminTouristSites,
    createAdminTouristSite,
    updateAdminTouristSite,
    deleteAdminTouristSite,
    fetchAdminProfile,
    updateAdminProfile,
    createReport,
    updateReportStatus,
    fetchMessages,
    sendMessage,
    refreshUnreadMessagesCount,
    isGuide,
    isTouriste,
    isAdmin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit etre utilise a l'interieur de AuthProvider");
  }
  return context;
};



