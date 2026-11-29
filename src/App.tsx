import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from './hooks/useAuth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { MyBirdsPage } from './pages/MyBirdsPage';
import { BirdDetailPage } from './pages/BirdDetailPage';
import { DailyCarePage } from './pages/DailyCarePage';
import { HealthMonitoringPage } from './pages/HealthMonitoringPage';
import { MasteringStudioPage } from './pages/MasteringStudioPage';
import { WeatherIntelligencePage } from './pages/WeatherIntelligencePage';
import { SpeciesPage } from './pages/SpeciesPage';
import { SpeciesDetailPage } from './pages/SpeciesDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { CompetitionPage } from './pages/CompetitionPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AdminCmsPage } from './pages/AdminCmsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/burung-saya" element={<MyBirdsPage />} />
                <Route path="/burung-saya/:id" element={<BirdDetailPage />} />
                <Route path="/perawatan" element={<DailyCarePage />} />
                <Route path="/lomba" element={<CompetitionPage />} />
                <Route path="/mastering" element={<MasteringStudioPage />} />
                <Route path="/kesehatan" element={<HealthMonitoringPage />} />
                <Route path="/cuaca" element={<WeatherIntelligencePage />} />
                <Route path="/asisten-ai" element={<AIAssistantPage />} />
                <Route path="/notifikasi" element={<NotificationsPage />} />
                <Route path="/admin" element={<AdminCmsPage />} />
                <Route path="/spesies" element={<SpeciesPage />} />
                <Route path="/spesies/:slug" element={<SpeciesDetailPage />} />
                <Route path="/pengaturan" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
