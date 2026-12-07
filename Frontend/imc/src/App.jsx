import React, { Suspense, lazy } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";

/* ================= COMMON ================= */
import Navbar from "./components/Navbar";

/* ================= STYLES ================= */
import "./App.css";

/* ================= LAZY ROUTES ================= */
const UserDashboard = lazy(() => import("./userDashboard/UserDashboard"));
const Login = lazy(() => import("./components/Login"));
const Register = lazy(() => import("./components/Register"));
const Dashboard = lazy(() => import("./components/Dashboard"));
const ProfileSection = lazy(() => import("./components/ProfileSection"));
const ForgotPassword = lazy(() => import("./components/ForgotPassword"));
const ResetPasswordConfirm = lazy(() => import("./components/ResetPasswordConfirm"));

const Services = lazy(() => import("./userDashboard/pages/Services"));
const Events = lazy(() => import("./userDashboard/pages/Events"));
const Contact = lazy(() => import("./userDashboard/pages/Contact"));
const SingingClass = lazy(() => import("./userDashboard/pages/SingingClass"));
const SingerRegistration = lazy(() => import("./userDashboard/pages/SingerRegistration"));
const Policies = lazy(() => import("./userDashboard/pages/Policies"));

const PrivateBooking = lazy(() => import("./userDashboard/pages/PrivateBooking"));
const PhotographyBooking = lazy(() => import("./userDashboard/pages/PhotographyBooking"));
const VideographyPage = lazy(() => import("./userDashboard/pages/Videographypage"));
const SoundBooking = lazy(() => import("./userDashboard/pages/SoundBooking"));

const StudioHomePage = lazy(() => import("./userDashboard/studio/HomePage"));
const EventHomePage = lazy(() => import("./userDashboard/Events/HomePage"));
const SingerHomePage = lazy(() => import("./userDashboard/singer/HomePage"));

const SingerForm = lazy(() => import("./components/Forms/SingerForm"));
const UserStudioRentalForm = lazy(() => import("./userDashboard/Forms/UserStudioRentalForm"));
const UserPhotographyBookingForm = lazy(() => import("./userDashboard/Forms/UserPhotographyBookingForm"));
const UserEventBookingForm = lazy(() => import("./userDashboard/Forms/UserEvents"));

const MyBookings = lazy(() => import("./userDashboard/pages/MyBookings"));
const AnnualFeePage = lazy(() => import("./userDashboard/pages/AnnualFeePage"));
const PaymentPage = lazy(() => import("./userDashboard/payment/PaymentPage"));
const PaymentButton = lazy(() => import("./userDashboard/pages/PaymentButton"));
const PaymentSuccess = lazy(() => import("./userDashboard/pages/PaymentSuccess"));

const StudioCalendarManager = lazy(() => import("./components/Forms/StudioCalendarManager"));
const BirthdayManager = lazy(() => import("./components/Birthday/BirthdayManager"));

/* ================= AUTH HELPERS ================= */
const getUserInfo = () => {
  const token = localStorage.getItem("access");
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch {
    user = null;
  }
  return { token, user };
};

/* ================= ROUTE GUARDS ================= */
function PrivateRoute({ children }) {
  const { token } = getUserInfo();
  return token ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { token, user } = getUserInfo();
  if (!token) return <Navigate to="/login" replace />;
  if (user?.role === "admin" || user?.is_superuser) return children;
  return <Navigate to="/" replace />;
}

/* ================= WRAPPERS ================= */
function AnnualFeeWrapper() {
  const { id } = useParams();
  return <AnnualFeePage singerId={id} />;
}

/* ================= PAGE LOADER ================= */
function PageFallback() {
  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: "#152B52", color: "#FFFDE8" }}
      role="status"
      aria-live="polite"
    >
      <span className="text-sm font-semibold tracking-wider uppercase">Loading IMC Music Hub…</span>
    </div>
  );
}

/* ================= SCROLL FIX ================= */
function ScrollToTop() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    const forceScrollToTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;

      const selectors = ["#root", ".app-main", "main", "body", "html"];
      selectors.forEach((sel) => {
        const el = document.querySelector(sel);
        if (el) {
          el.scrollTop = 0;
        }
      });
    };

    forceScrollToTop();

    const t1 = setTimeout(forceScrollToTop, 50);
    const t2 = setTimeout(forceScrollToTop, 150);
    const t3 = setTimeout(forceScrollToTop, 400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [pathname]);

  return null;
}

function Layout() {
  const location = useLocation();

  const hideNavbarRoutes = ["/login", "/register", "/forgot-password"];

  const isResetPassword =
    location.pathname.startsWith("/password-reset-confirm");

  const hideNavbar =
    hideNavbarRoutes.includes(location.pathname) || isResetPassword;

  return (
    <>
      <ScrollToTop />

      {!hideNavbar && <Navbar />}

      <main className="app-main">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* HOME */}
            <Route path="/" element={<UserDashboard />} />

            {/* AUTH */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route
              path="/password-reset-confirm/:uid/:token"
              element={<ResetPasswordConfirm />}
            />

            {/* ADMIN */}
            <Route
              path="/dashboard"
              element={
                <AdminRoute>
                  <Dashboard />
                </AdminRoute>
              }
            />

            <Route
              path="/admin/singers"
              element={
                <AdminRoute>
                  <SingerForm initialMode="list" />
                </AdminRoute>
              }
            />

            <Route
              path="/admin/singers/:id/fees"
              element={
                <AdminRoute>
                  <AnnualFeeWrapper />
                </AdminRoute>
              }
            />

            {/* STUDIO CALENDAR */}
            <Route
              path="/studio-calendar"
              element={
                <AdminRoute>
                  <StudioCalendarManager />
                </AdminRoute>
              }
            />

            {/* BIRTHDAY AUTOMATION */}
            <Route
              path="/admin/birthdays"
              element={
                <AdminRoute>
                  <BirthdayManager />
                </AdminRoute>
              }
            />

            {/* PROFILE */}
            <Route
              path="/profile"
              element={
                <PrivateRoute>
                  <ProfileSection />
                </PrivateRoute>
              }
            />

            {/* PUBLIC */}
            <Route path="/services" element={<Services />} />
            <Route path="/events" element={<Events />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/classes" element={<SingingClass />} />
            <Route path="/singer" element={<SingerRegistration />} />
            <Route path="/privacy-policy" element={<Policies />} />

            {/* BOOKINGS */}
            <Route
              path="/studio-booking"
              element={
                <PrivateRoute>
                  <StudioHomePage />
                </PrivateRoute>
              }
            />
            <Route
              path="/studio-booking/form"
              element={
                <PrivateRoute>
                  <UserStudioRentalForm />
                </PrivateRoute>
              }
            />

            <Route
              path="/events-booking"
              element={
                <PrivateRoute>
                  <EventHomePage />
                </PrivateRoute>
              }
            />
            <Route
              path="/events-booking/form"
              element={
                <PrivateRoute>
                  <UserEventBookingForm />
                </PrivateRoute>
              }
            />

            <Route
              path="/photography-booking"
              element={
                <PrivateRoute>
                  <PhotographyBooking />
                </PrivateRoute>
              }
            />

            <Route
              path="/videography"
              element={
                <PrivateRoute>
                  <VideographyPage />
                </PrivateRoute>
              }
            />

            <Route
              path="/private-booking"
              element={
                <PrivateRoute>
                  <PrivateBooking />
                </PrivateRoute>
              }
            />

            <Route
              path="/singer-booking"
              element={
                <PrivateRoute>
                  <SingerHomePage />
                </PrivateRoute>
              }
            />

            <Route
              path="/sound-booking"
              element={
                <PrivateRoute>
                  <SoundBooking />
                </PrivateRoute>
              }
            />

            {/* MY BOOKINGS */}
            <Route
              path="/my-bookings"
              element={
                <PrivateRoute>
                  <MyBookings />
                </PrivateRoute>
              }
            />

            {/* PAYMENT */}
            <Route
              path="/payment"
              element={
                <PrivateRoute>
                  <PaymentPage />
                </PrivateRoute>
              }
            />

            <Route path="/pay" element={<PaymentButton />} />
            <Route path="/payment-success" element={<PaymentSuccess />} />

            {/* FALLBACK */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

/* ================= ROOT ================= */
export default function App() {
  return (
    <Router>
      <Layout />
    </Router>
  );
}
