import React, { useEffect, useState, Suspense, lazy, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAppContext } from "./context/AppContext.jsx";
import { AlertCircle, X } from "lucide-react";


import { Toaster } from "react-hot-toast";

// Core Pages - Lazy Loaded
const Home = lazy(() => import("./pages/Home.jsx"));
const CategoryPage = lazy(() => import("./pages/CategoryPage.jsx"));
const AllProducts = lazy(() => import("./pages/Products.jsx"));
const ProductsCategory = lazy(() => import("./pages/ProductsCategory.jsx"));
const ProductDetails = lazy(() => import("./pages/ProductDetails.jsx"));
const Cart = lazy(() => import("./pages/Cart.jsx"));
const AddAddress = lazy(() => import("./pages/AddAdress.jsx"));
const MyOrders = lazy(() => import("./pages/MyOrders.jsx"));
const Orderdone = lazy(() => import("./pages/OrderSuccess.jsx"));
const ContactUs = lazy(() => import("./pages/Contactus.jsx"));
const NotFound = lazy(() => import("./components/Fallbacks/NotFound.jsx"));
const FAQs = lazy(() => import("./pages/FAQs.jsx"));
const ShippingReturns = lazy(() => import("./pages/ShippingReturns.jsx"));
const ProductSlotManager = lazy(() => import('./components/Admin/ProductSlotManagerDark.jsx'));
const Complaint = lazy(() => import("./pages/Complaint.jsx"));
const AdminComplaints = lazy(() => import("./components/Admin/AdminComplaintsDark.jsx"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount.jsx"));

const TermsOfService = lazy(() => import("./pages/TermsOfService.jsx"));
const PrivacyPolicy = lazy(() => import("./pages/LegalPrivacy.jsx"));
const AboutUs = lazy(() => import("./pages/AboutUs.jsx"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy.jsx"));
const ShippingPolicy = lazy(() => import("./pages/ShippingPolicy.jsx"));

const AdminNotifications = lazy(() => import("./components/Admin/AdminNotifications.jsx"));
const CategorySlotManager = lazy(() => import("./components/Admin/CategorySlotManagerDark.jsx"));
const AdminSettings = lazy(() => import("./components/Admin/AdminSettingsDark.jsx"));
import MaintenancePage from "./components/Common/MaintenancePage.jsx";

const AdminLogin = lazy(() => import("./components/Admin/AdminLogin.jsx"));
const AdminDashboard = lazy(() => import("./components/Admin/AdminDashboardDark.jsx"));
const AdminOrders = lazy(() => import("./components/Admin/AdminOrdersDark.jsx"));
const AdminUsers = lazy(() => import("./components/Admin/AdminUsersDark.jsx"));
const AdminUserAnalytics = lazy(() => import("./components/Admin/AdminUserAnalyticsDark.jsx"));
const AdminProducts = lazy(() => import("./components/Admin/AdminProductsDark.jsx"));
const BulkPriceStockEditor = lazy(() => import("./components/Admin/BulkPriceStockEditorFixed.jsx"));
const DayWisePricingManager = lazy(() => import("./components/Admin/DayWisePricingManager.jsx"));
const ProductForm = lazy(() => import("./components/Admin/ProductFormDark.jsx"));
const CategoryForm = lazy(() => import("./components/Products/CategoryForm.jsx"));
const AnalyticsDashboard = lazy(() => import("./components/Admin/AnalyticsDashboard.jsx"));
const AdminCategories = lazy(() => import("./components/Admin/AdminCategoriesDark.jsx"));
const AdminPromoCodes = lazy(() => import("./components/Admin/AdminPromoCodesDark.jsx"));
const AdminBanners = lazy(() => import("./components/Admin/AdminBanners.jsx"));
const AdminOffers = lazy(() => import("./components/Admin/AdminOffersDark.jsx"));
const AdminServiceAreas = lazy(() => import("./components/Admin/AdminServiceAreasDark.jsx"));
const AdminRewards = lazy(() => import("./components/Admin/AdminRewardsDark.jsx"));
const AdminLayoutManager = lazy(() => import("./components/Admin/AdminLayoutManagerDark.jsx"));


const InfluencerDashboard = lazy(() => import("./pages/InfluencerDashboard.jsx"));
const RiderPortal = lazy(() => import("./pages/RiderPortal.jsx"));
const AdminDeliveryPartners = lazy(() => import("./components/Admin/AdminDeliveryPartners.jsx"));

// Shared Components
import Navbar from "./components/Navbar/Navbar.jsx";
import Footer from "./components/Layout/Footer.jsx";
import Login from "./components/Auth/Login.jsx";
import Profile from "./components/User/Profile.jsx";
import PushNotificationManager from "./components/Notifications/PushNotificationManager.jsx";

import CategoryStrip from "./components/Dashboard/CategoryStrip.jsx";

import SlotManager from "./components/Admin/SlotManagerDark.jsx";
import ProtectedRoute from "./components/Auth/ProtectedRoute.jsx";
import LoginGuard from "./components/Auth/LoginGuard.jsx";
import InstallPopup from "./components/Install/InstallPopup.jsx";
import PlayStorePopup from "./components/Install/PlayStorePopup.jsx";
import PhoneCollectionPopup from "./components/User/PhoneCollectionPopup.jsx";
import InstamartLiveOrderCard from "./components/Instamart/InstamartLiveOrderCard.jsx";
import InstamartFloatingBar from "./components/Instamart/InstamartFloatingBar.jsx";
import CartSync from "./components/Instamart/CartSync.jsx";
import useCartStore from "./store/useCartStore";



// Loading Fallback
const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-600"></div>
  </div>
);

// ScrollToTop Component - Add this
const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // Scroll to top on every route change
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth",
    });

    // Additional scroll reset for mobile devices
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname]);

  return null;
};

import BanScreen from "./components/Auth/BanScreen.jsx";

import BlinkitLoader from "./components/Common/BlinkitLoader.jsx";
import OfflinePage from "./components/Common/OfflinePage.jsx";
import { useNetworkStatus } from "./hooks/useNetworkStatus";

import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { trackPageView } from "./utils/metaPixel.js";

const App = () => {
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith("/admin") || location.pathname.startsWith("/portal-dashboard");
  const isRiderPath = location.pathname.startsWith("/rider");
  const { showUserLogin, setShowUserLogin, limitPopup, setLimitPopup, user, isAppReady, isNonVegTheme, setIsNonVegTheme, maintenanceMode } = useAppContext();
  const activeOrder = useCartStore(state => state.activeOrder);
  const syncActiveOrder = useCartStore(state => state.syncActiveOrder);
  const items = useCartStore(state => state.items);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const networkStatus = useNetworkStatus();

  // Handle Android Back Button
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const backListener = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        if (location.pathname === '/' || location.pathname === '/admin' || location.pathname === '/rider') {
          CapacitorApp.exitApp();
        } else if (canGoBack) {
          window.history.back();
        } else {
          CapacitorApp.exitApp();
        }
      });

      return () => {
        backListener.then(l => l.remove());
      };
    }
  }, [location.pathname]);

  // Meta Pixel: Track SPA Route Navigation (Skip initial load handled by index.html)
  const isFirstRender = useRef(true);
  const lastTrackedPath = useRef('');

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    if (isAdminPath || isRiderPath) return;

    const currentPath = location.pathname + location.search;

    // Skip initial mount because index.html already executed the initial PageView
    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastTrackedPath.current = currentPath;
      return;
    }

    // Prevent duplicate events on React StrictMode or re-renders on the same URL
    if (lastTrackedPath.current === currentPath) return;

    lastTrackedPath.current = currentPath;
    trackPageView(currentPath);
  }, [location.pathname, location.search, isAdminPath, isRiderPath]);

  // Capture Referral Code from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref');
    if (refCode) {
      console.log('🎁 Captured referral code:', refCode);
      localStorage.setItem('pendingReferralCode', refCode.toUpperCase());
    }
  }, []);

  // Theme Detection logic
  useEffect(() => {
    const nonVegKeywords = ['poultry', 'mutton', 'fish', 'seafood', 'meat', 'chicken', 'egg', 'prawn'];

    // Check if current path is a product category or product details page
    // Pattern: /products/category-name
    const pathParts = location.pathname.split('/');
    if (pathParts[1] === 'products' && pathParts[2]) {
      const currentCategory = pathParts[2].toLowerCase();
      // Use some/includes to match keywords within the slug
      const isNonVeg = nonVegKeywords.some(kw => currentCategory.includes(kw));
      setIsNonVegTheme(isNonVeg);
    } else {
      setIsNonVegTheme(false);
    }
  }, [location.pathname, setIsNonVegTheme]);

  // Calculate if cart has items (excluding gifts)
  const cartCount = items.filter(item => !item.isGift).reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    let interval;
    if (isAppReady && user) {
      // Initial sync
      syncActiveOrder(user.id || user._id);

      // Poll every 30 seconds to keep tracking bar fresh
      interval = setInterval(() => {
        syncActiveOrder(user.id || user._id);
      }, 30000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [user, isAppReady, syncActiveOrder]);

  // console.log('Current User in App:', user);


  // Removed Escape key listener to strictly enforce "dismissible only via X button"
  // as per requirements.

  // Disabling full screen maintenance block to allow browsing
  // if (maintenanceMode && !isAdminPath && !isRiderPath) {
  //   return <MaintenancePage />;
  // }

  return (
    <div className={`min-h-screen flex flex-col justify-between transition-colors duration-500 bg-site ${isNonVegTheme ? 'theme-red' : 'theme-default'}`}>
      <AnimatePresence>
        {!networkStatus.connected && <OfflinePage key="offline" />}
      </AnimatePresence>
      
      <PushNotificationManager />
      {/* GLOBAL BLINKIT-STYLE LOADER - Hidden on Admin Paths and Rider Paths */}
      {!isAdminPath && !isRiderPath && <BlinkitLoader isAppReady={isAppReady} />}

      {/* GLOBAL BAN OVERLAY */}
      {user && user.isBanned === true && !isAdminPath && !isRiderPath && (
        <BanScreen user={user} />
      )}

      <ScrollToTop />
      {!isAdminPath && !isRiderPath && <LoginGuard />}
      {!isAdminPath && !isRiderPath && <InstallPopup />}
      {!isAdminPath && !isRiderPath && <PlayStorePopup />}
      {!isAdminPath && !isRiderPath && <PhoneCollectionPopup />}

      {!isAdminPath && !isRiderPath && (
        <>
          <Navbar onProfileToggle={setIsProfileOpen} />
          <CategoryStrip />
          {maintenanceMode && (
            <div className="bg-amber-500/10 backdrop-blur-md border-b border-amber-500/20 text-amber-800 text-center py-2.5 px-4 text-xs sm:text-sm font-medium flex items-center justify-center gap-2.5 z-40 shadow-[0_2px_10px_rgba(245,158,11,0.05)] transition-all">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
              </span>
              <span className="font-semibold tracking-wide">Browsing Mode Active:</span>
              <span className="opacity-90">Store is under maintenance. Placing orders is temporarily disabled.</span>
            </div>
          )}
          <CartSync />

          {/* Show Live Order Bar ONLY on Home AND only if cart is empty */}
          {location.pathname === '/' && activeOrder && cartCount === 0 && <InstamartLiveOrderCard />}

          {/* Show Cart Bar if items exist, prioritize it over order bar */}
          {!['/cart', '/orders', '/profile', '/add-address', '/complaint', '/contact-us'].includes(location.pathname) && cartCount > 0 && !isProfileOpen && (
            <InstamartFloatingBar />
          )}
        </>
      )}



      {showUserLogin && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4 sm:px-0 bg-white/60">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-sm p-6 relative border border-gray-200">
            <Login />
            <button
              onClick={() => setShowUserLogin(false)}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 text-xl"
              aria-label="Close login"
            >
              &times;
            </button>
          </div>
        </div>
      )}



      {/* Order Limit Popup */}
      <AnimatePresence>
        {limitPopup && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[10000] w-[90%] max-w-sm"
          >
            <div className="bg-white rounded-2xl shadow-2xl border border-orange-100 p-4 flex items-center gap-4 overflow-hidden relative">
              {/* Progress bar for 3s */}
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ duration: 5, ease: "linear" }}
                className="absolute bottom-0 left-0 h-1 bg-orange-400"
              />

              <div className="bg-orange-100 p-2 rounded-xl">
                <AlertCircle className="w-6 h-6 text-orange-600" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-gray-900 line-clamp-1">{limitPopup.productName}</h4>
                <p className="text-xs text-orange-600 font-medium">
                  Maximum limit: {limitPopup.limit} {limitPopup.unit} per order
                </p>
              </div>
              <button
                onClick={() => setLimitPopup(null)}
                className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Toaster />

      {/* Main content - Remove padding for admin routes */}
      <main className={`flex-grow ${(isAdminPath || isRiderPath) ? 'p-0' : `px-4 md:px-4 lg:px-16 ${location.pathname === '/' ? 'pb-0' : 'pb-24'} md:pb-0`}`}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/category" element={<CategoryPage />} />
            <Route path="/products/all" element={<AllProducts />} />
            <Route path="/products/:category" element={<ProductsCategory />} />
            <Route path="/products/:category/:id" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/add-address" element={<AddAddress />} />
            <Route path="/orders" element={<MyOrders />} />
            <Route path="/order-success" element={<Orderdone />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/contact-us" element={<ContactUs />} />
            <Route path="/complaint" element={<Complaint />} />
            <Route path="*" element={<NotFound />} />
            <Route path="/faq" element={<FAQs />} />
            <Route path="/order" element={<ShippingReturns />} />

            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/about" element={<AboutUs />} />
            <Route path="/refund-policy" element={<RefundPolicy />} />
            <Route path="/shipping-policy" element={<ShippingPolicy />} />
            <Route path="/delete-account" element={<DeleteAccount />} />

            {/* Admin Decoy Honeypot */}
            <Route path="/admin" element={<AdminLogin />} />
            <Route path="/admin/login" element={<AdminLogin />} />

            {/* Real Admin Routes - Dynamically injected only if role is admin */}
            {user?.role === 'admin' && (
              <>
                <Route path="/portal-dashboard" element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/orders" element={
                  <ProtectedRoute>
                    <AdminOrders />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/users" element={
                  <ProtectedRoute>
                    <AdminUsers />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/users/analytics" element={
                  <ProtectedRoute>
                    <AdminUserAnalytics />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/user-analytics" element={
                  <ProtectedRoute>
                    <AdminUserAnalytics />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/analytics" element={
                  <ProtectedRoute>
                    <AnalyticsDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/products" element={
                  <ProtectedRoute>
                    <AdminProducts />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/products/bulk-edit" element={
                  <ProtectedRoute>
                    <BulkPriceStockEditor />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/products/day-pricing" element={
                  <ProtectedRoute>
                    <DayWisePricingManager />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/products/new" element={
                  <ProtectedRoute>
                    <ProductForm />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/products/edit/:id" element={
                  <ProtectedRoute>
                    <ProductForm />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/categories/new" element={
                  <ProtectedRoute>
                    <CategoryForm />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/categories" element={
                  <ProtectedRoute>
                    <AdminCategories />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/product-slots" element={
                  <ProtectedRoute>
                    <ProductSlotManager />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/category-slots" element={
                  <ProtectedRoute>
                    <CategorySlotManager />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/settings" element={
                  <ProtectedRoute>
                    <AdminSettings />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/servicibility" element={
                  <ProtectedRoute>
                    <AdminServiceAreas />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/slots" element={
                  <ProtectedRoute>
                    <SlotManager />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/promocodes" element={
                  <ProtectedRoute>
                    <AdminPromoCodes />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/banners" element={
                  <ProtectedRoute>
                    <AdminBanners />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/layout" element={
                  <ProtectedRoute>
                    <AdminLayoutManager />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/offers" element={
                  <ProtectedRoute>
                    <AdminOffers />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/rewards" element={
                  <ProtectedRoute>
                    <AdminRewards />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/complaints" element={
                  <ProtectedRoute>
                    <AdminComplaints />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/notifications" element={
                  <ProtectedRoute>
                    <AdminNotifications />
                  </ProtectedRoute>
                } />
                <Route path="/portal-dashboard/delivery-partners" element={
                  <ProtectedRoute>
                    <AdminDeliveryPartners />
                  </ProtectedRoute>
                } />
              </>
            )}

            {/* Influencer Route */}
            <Route path="/influencer/:routeName" element={<InfluencerDashboard />} />

            {/* Rider Portal */}
            <Route path="/rider/:token" element={<RiderPortal />} />

          </Routes>
        </Suspense>
        {/* Spacer to prevent content from being hidden behind MobileNav on pages without footer */}
        {location.pathname !== "/" && <div className="h-15 md:hidden" />}
      </main>

      {location.pathname === "/" && !isRiderPath && <Footer />}
    </div>
  );
};

export default App;
