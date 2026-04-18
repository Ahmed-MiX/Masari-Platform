import {
  BrowserRouter as Router,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import JobDetails from "./pages/JobDetails";
import Roadmap from "./pages/RoadMap";
import CourseAnalysis from "./pages/CourseAnalysis";
// [PATCH-003] Removed dead imports: Assessment, InterestAssessment (no routes exist)
import Fields from "./pages/Fields";
import { getCurrentUser, logoutUser } from "./services/auth";
import { LanguageProvider, useLanguage } from "./hooks/useLanguage.jsx";
import BrandLogo from './components/BrandLogo'

const navItems = [
  { to: "/dashboard", labelKey: "nav.dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { to: "/craft-roadmap", labelKey: "nav.craftRoadmap", icon: "M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" },
];

// [PATCH-003] RequireAuth REMOVED — was defined but never used in any <Route>.
// Dashboard operates in dual-mode (auth + guest), so a guard would break guest flow.

// [PATCH-003] Extracted header into its own component rendered INSIDE <Router>
// so useNavigate() has access to the Router context for SPA logout navigation.
function AppHeader() {
  const authUser = getCurrentUser();
  const { isArabic, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 border-b border-masari-border bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-1 px-4 py-2.5 md:px-8">
          <BrandLogo compact withSubtitle={false} className="me-4" to="/home" />

          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `group inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? "bg-masari-primary text-white shadow-md shadow-masari-primary/20"
                      : "text-slate-600 hover:bg-masari-accent/40 hover:text-masari-primary"
                  }`
                }
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  <path d={item.icon} />
                </svg>
                <span className="hidden sm:inline">{t(item.labelKey)}</span>
              </NavLink>
            ))}
          </nav>

          <div className={`${isArabic ? 'mr-auto' : 'ml-auto'} flex items-center gap-2`}>
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-2 rounded-xl border border-masari-border px-3 py-2 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-masari-primary hover:text-masari-primary hover:bg-masari-accent/20"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M2 12h20"></path>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              </svg>
              <span>{t("app.language")}</span>
            </button>

            {authUser && (
              <button
                type="button"
                onClick={() => {
                  logoutUser();
                  // [PATCH-003] Use React Router navigate instead of hard page reload
                  navigate('/login', { replace: true });
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-masari-border px-3 py-2 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-red-300 hover:text-red-600 hover:bg-red-50"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="hidden sm:inline">{t("app.logout")}</span>
              </button>
            )}
          </div>
        </div>
      </header>
  );
}

function AppShell() {
  const { isArabic } = useLanguage();

  return (
    <Router>
    <div dir={isArabic ? "rtl" : "ltr"} className="min-h-screen bg-masari-deep">
      <AppHeader />

      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/course-analysis" element={<CourseAnalysis />} />
        <Route path="/craft-roadmap" element={<Roadmap />} />
        <Route path="/roadmap" element={<Roadmap />} />
        <Route path="/roadmap/:jobId" element={<Roadmap />} />
        <Route path="/craft-roadmap/fields" element={<Fields />} />
        <Route path="/craft-roadmap/jobs" element={<JobDetails />} />
        <Route path="/craft-roadmap/jobs/:jobId" element={<JobDetails />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </div>
    </Router>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  )
}

export default App;
