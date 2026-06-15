import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import NavigationBar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import "bootstrap/dist/css/bootstrap.min.css";
import "./index.css";

const loadAccueil = () => import("./pages/Accueil");
const loadApropos = () => import("./pages/Apropos");
const loadSitesTouristiques = () => import("./pages/SitesTouristiques");
const loadSiteTouristiqueDetail = () => import("./pages/SiteTouristiqueDetail");
const loadCircuits = () => import("./pages/Circuits");
const loadCircuitDetail = () => import("./pages/CircuitDetail");
const loadSouvenirs = () => import("./pages/Souvenirs");
const loadSouvenirsPublicList = () => import("./pages/SouvenirsPublicList");
const loadSouvenirPublic = () => import("./pages/SouvenirPublic");
const loadConnexion = () => import("./pages/Connexion");
const loadRechercheGuide = () => import("./pages/RechercheGuide");
const loadDemandesVisite = () => import("./pages/DemandesVisite");
const loadMessagerie = () => import("./pages/Messagerie");
const loadEspaceGuide = () => import("./pages/EspaceGuide");
const loadAdminDashboard = () => import("./pages/AdminDashboard");
const loadNotifications = () => import("./pages/Notifications");
const loadTouristProfile = () => import("./pages/TouristProfile");
const loadTouristPublicProfile = () => import("./pages/TouristPublicProfile");
const loadDirectMessages = () => import("./pages/DirectMessages");
const loadGuidePublicProfile = () => import("./pages/GuidePublicProfile");

const Accueil = lazy(loadAccueil);
const Apropos = lazy(loadApropos);
const SitesTouristiques = lazy(loadSitesTouristiques);
const SiteTouristiqueDetail = lazy(loadSiteTouristiqueDetail);
const Circuits = lazy(loadCircuits);
const CircuitDetail = lazy(loadCircuitDetail);
const Souvenirs = lazy(loadSouvenirs);
const SouvenirsPublicList = lazy(loadSouvenirsPublicList);
const SouvenirPublic = lazy(loadSouvenirPublic);
const Connexion = lazy(loadConnexion);
const RechercheGuide = lazy(loadRechercheGuide);
const DemandesVisite = lazy(loadDemandesVisite);
const Messagerie = lazy(loadMessagerie);
const EspaceGuide = lazy(loadEspaceGuide);
const AdminDashboard = lazy(loadAdminDashboard);
const Notifications = lazy(loadNotifications);
const TouristProfile = lazy(loadTouristProfile);
const TouristPublicProfile = lazy(loadTouristPublicProfile);
const DirectMessages = lazy(loadDirectMessages);
const GuidePublicProfile = lazy(loadGuidePublicProfile);

const prefetchedLoaders = new Set();

const RouteFallback = (
  <div className="app-route-loader" role="status" aria-live="polite">
    Chargement...
  </div>
);

function canPrefetch() {
  if (typeof navigator === "undefined") return false;
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!connection) return true;
  if (connection.saveData) return false;
  const speed = String(connection.effectiveType || "").toLowerCase();
  return !speed.includes("2g");
}

function prefetchLoader(loader) {
  if (!loader || prefetchedLoaders.has(loader)) return;
  prefetchedLoaders.add(loader);
  loader().catch(() => {
    // ignore warmup failures
  });
}

function RoutePrefetcher() {
  const { isAuthenticated, isGuide, isTouriste, isAdmin } = useAuth();
  const location = useLocation();

  React.useEffect(() => {
    if (typeof window === "undefined" || !canPrefetch()) return;

    const role = isGuide() ? "guide" : isTouriste() ? "touriste" : isAdmin() ? "admin" : "guest";
    const warmupLoaders = [loadAccueil];

    if (!isAuthenticated || role === "guest") {
      warmupLoaders.push(loadCircuits, loadSitesTouristiques, loadConnexion);
    } else if (role === "touriste") {
      warmupLoaders.push(
        loadTouristProfile,
        loadDemandesVisite,
        loadSouvenirs,
        loadRechercheGuide,
        loadMessagerie,
        loadNotifications
      );
    } else if (role === "guide") {
      warmupLoaders.push(loadEspaceGuide, loadMessagerie, loadNotifications, loadCircuits);
    } else if (role === "admin") {
      warmupLoaders.push(loadAdminDashboard, loadNotifications);
    }

    if (location.pathname.startsWith("/circuits")) {
      warmupLoaders.push(loadCircuitDetail);
    }
    if (location.pathname.startsWith("/souvenirs")) {
      warmupLoaders.push(loadSouvenirsPublicList);
      warmupLoaders.push(loadSouvenirPublic);
    }
    if (location.pathname.startsWith("/guides")) {
      warmupLoaders.push(loadGuidePublicProfile);
    }
    if (location.pathname.startsWith("/touristes")) {
      warmupLoaders.push(loadTouristPublicProfile);
      warmupLoaders.push(loadDirectMessages);
    }

    const uniqueLoaders = Array.from(new Set(warmupLoaders)).slice(0, 6);
    let timeoutId = null;
    let idleId = null;

    const runWarmup = () => {
      uniqueLoaders.forEach(prefetchLoader);
    };

    const scheduleWarmup = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(runWarmup, { timeout: 2400 });
      } else {
        runWarmup();
      }
    };

    const armWarmup = () => {
      if (timeoutId || idleId) return;
      timeoutId = window.setTimeout(scheduleWarmup, 1200);
    };

    const onFirstIntent = () => {
      armWarmup();
      window.removeEventListener("pointerdown", onFirstIntent);
      window.removeEventListener("keydown", onFirstIntent);
      window.removeEventListener("touchstart", onFirstIntent);
    };

    window.addEventListener("pointerdown", onFirstIntent, { once: true });
    window.addEventListener("keydown", onFirstIntent, { once: true });
    window.addEventListener("touchstart", onFirstIntent, { once: true });
    armWarmup();

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      window.removeEventListener("pointerdown", onFirstIntent);
      window.removeEventListener("keydown", onFirstIntent);
      window.removeEventListener("touchstart", onFirstIntent);
    };
  }, [isAuthenticated, isGuide, isTouriste, isAdmin, location.pathname]);

  return null;
}

function ProtectedRoute({ children, role }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/connexion" replace />;
  if (role && user?.role !== role) return <Navigate to="/" replace />;

  return children;
}

function AppRouter() {
  const { isAuthenticated, isGuide, isTouriste, isAdmin } = useAuth();
  const showSidebar = isAuthenticated && (isGuide() || isTouriste() || isAdmin());
  return (
    <Router>
      <RoutePrefetcher />
      <NavigationBar />
      <div className={`app-shell ${showSidebar ? "with-sidebar" : "no-sidebar"}`}>
        <Sidebar />
        <main className="app-main">
          <Suspense fallback={RouteFallback}>
            <Routes>
              <Route path="/" element={<Accueil />} />
              <Route
                path="/sites-touristiques"
                element={
                  <ProtectedRoute>
                    <SitesTouristiques />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sites-touristiques/:id"
                element={
                  <ProtectedRoute>
                    <SiteTouristiqueDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/circuits"
                element={
                  <ProtectedRoute>
                    <Circuits />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/circuits/:id"
                element={
                  <ProtectedRoute>
                    <CircuitDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/souvenirs"
                element={
                  <ProtectedRoute role="touriste">
                    <Souvenirs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/souvenirs-public"
                element={
                  <ProtectedRoute>
                    <SouvenirsPublicList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/souvenirs-public/:id"
                element={
                  <ProtectedRoute>
                    <SouvenirPublic />
                  </ProtectedRoute>
                }
              />
              <Route path="/apropos" element={<Apropos />} />
              <Route path="/connexion" element={<Connexion />} />

              <Route
                path="/recherche-guide"
                element={
                  <ProtectedRoute role="touriste">
                    <RechercheGuide />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/guides/:id"
                element={
                  <ProtectedRoute role="touriste">
                    <GuidePublicProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profil-touriste"
                element={
                  <ProtectedRoute role="touriste">
                    <TouristProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/touristes/:id"
                element={
                  <ProtectedRoute>
                    <TouristPublicProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/demandes"
                element={
                  <ProtectedRoute role="touriste">
                    <DemandesVisite />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/messagerie"
                element={
                  <ProtectedRoute>
                    <Messagerie />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/messages-directs"
                element={
                  <ProtectedRoute>
                    <DirectMessages />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <Notifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/espace-guide"
                element={
                  <ProtectedRoute role="guide">
                    <EspaceGuide />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </Suspense>
        </main>
      </div>
    </Router>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
