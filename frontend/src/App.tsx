import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AgriProvider } from './context/AgriContext';
import { ChristmasSnowfall } from './components/ChristmasSnowfall';
import { OtaUpdateModal } from './components/OtaUpdateModal';
import { initOtaUpdater } from './services/otaUpdater';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { SoilMonitoringPage } from './pages/SoilMonitoringPage';
import { WeatherPage } from './pages/WeatherPage';
import { WaterBudgetPage } from './pages/WaterBudgetPage';
import { IrrigationPage } from './pages/IrrigationPage';
import { SecurityPage } from './pages/SecurityPage';
import { SoilTestingPage } from './pages/SoilTestingPage';
import { CropAdvisorPage } from './pages/CropAdvisorPage';
import { CropHealthPage } from './pages/CropHealthPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AlertsPage } from './pages/AlertsPage';
import { PairingPage } from './pages/PairingPage';
import { SettingsPage } from './pages/SettingsPage';
import { HelpPage } from './pages/HelpPage';

export default function App() {
  useEffect(() => {
    if (Capacitor.isNativePlatform() && !navigator.userAgent.includes('SA360Insets/1')) {
      document.documentElement.classList.add('legacy-android-edge');
    }
    initOtaUpdater();
  }, []);

  return (
    <AgriProvider>
      <ChristmasSnowfall />
      <OtaUpdateModal />
      <BrowserRouter>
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
      </BrowserRouter>
    </AgriProvider>
  );
}
