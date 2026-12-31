import React, { Suspense, lazy, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AgriProvider } from './context/AgriContext';
import { NewYearCelebration } from './components/NewYearCelebration';
import { initOtaUpdater } from './services/otaUpdater';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';

const OtaUpdateModal = lazy(() =>
  import('./components/OtaUpdateModal').then((m) => ({ default: m.OtaUpdateModal }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const SoilMonitoringPage = lazy(() =>
  import('./pages/SoilMonitoringPage').then((m) => ({ default: m.SoilMonitoringPage }))
);
const WeatherPage = lazy(() =>
  import('./pages/WeatherPage').then((m) => ({ default: m.WeatherPage }))
);
const WaterBudgetPage = lazy(() =>
  import('./pages/WaterBudgetPage').then((m) => ({ default: m.WaterBudgetPage }))
);
const IrrigationPage = lazy(() =>
  import('./pages/IrrigationPage').then((m) => ({ default: m.IrrigationPage }))
);
const SecurityPage = lazy(() =>
  import('./pages/SecurityPage').then((m) => ({ default: m.SecurityPage }))
);
const SoilTestingPage = lazy(() =>
  import('./pages/SoilTestingPage').then((m) => ({ default: m.SoilTestingPage }))
);
const CropAdvisorPage = lazy(() =>
  import('./pages/CropAdvisorPage').then((m) => ({ default: m.CropAdvisorPage }))
);
const CropHealthPage = lazy(() =>
  import('./pages/CropHealthPage').then((m) => ({ default: m.CropHealthPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const AlertsPage = lazy(() =>
  import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage }))
);
const PairingPage = lazy(() =>
  import('./pages/PairingPage').then((m) => ({ default: m.PairingPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const HelpPage = lazy(() =>
  import('./pages/HelpPage').then((m) => ({ default: m.HelpPage }))
);

const RouteFallback: React.FC = () => (
  <div className="flex min-h-[45vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
  </div>
);

export default function App() {
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (isNative && !navigator.userAgent.includes('SA360Insets/1')) {
      document.documentElement.classList.add('legacy-android-edge');
    }
    initOtaUpdater();
  }, [isNative]);

  return (
    <AgriProvider>
      <NewYearCelebration />
      {isNative && (
        <Suspense fallback={null}>
          <OtaUpdateModal />
        </Suspense>
      )}
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DashboardPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/soil"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SoilMonitoringPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/weather"
              element={
                <ProtectedRoute>
                  <Layout>
                    <WeatherPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/water"
              element={
                <ProtectedRoute>
                  <Layout>
                    <WaterBudgetPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/irrigation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IrrigationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/security"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SecurityPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/soil-testing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SoilTestingPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/crops"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CropAdvisorPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/crop-health"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CropHealthPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AnalyticsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/alerts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AlertsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/pairing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PairingPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SettingsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/help"
              element={
                <ProtectedRoute>
                  <Layout>
                    <HelpPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AgriProvider>
  );
}
