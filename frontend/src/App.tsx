import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './components/AuthContext'
import { ToastProvider } from './components/ToastContext'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { HomePage } from './pages/HomePage'
import { ScholarshipsPage } from './pages/ScholarshipsPage'
import { ScholarshipDetailPage } from './pages/ScholarshipDetailPage'
import { EligibilityPage } from './pages/EligibilityPage'
import { DeadlinesPage } from './pages/DeadlinesPage'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { SavedPage } from './pages/SavedPage'
import { ApplicationsPage } from './pages/ApplicationsPage'
import { AdminPage } from './pages/AdminPage'
import { AboutPage } from './pages/AboutPage'

export function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <AuthProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/scholarships" element={<ScholarshipsPage />} />
              <Route path="/scholarships/:id" element={<ScholarshipDetailPage />} />
              <Route path="/eligibility" element={<EligibilityPage />} />
              <Route path="/deadlines" element={<DeadlinesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/saved"
                element={
                  <ProtectedRoute>
                    <SavedPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/applications"
                element={
                  <ProtectedRoute>
                    <ApplicationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute admin>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </AuthProvider>
      </ToastProvider>
    </HashRouter>
  )
}

export default App
