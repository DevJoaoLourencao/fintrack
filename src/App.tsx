import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { Layout } from '@/components/ui/Layout'
import { ToastProvider } from '@/components/ui/Toast'
import { LoginPage } from '@/pages/LoginPage'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { TransactionsPage } from '@/pages/TransactionsPage'
import { ConfigurationsPage } from '@/pages/ConfigurationsPage'
import { VehiclesPage } from '@/pages/VehiclesPage'
import { InvestmentsPage } from '@/pages/InvestmentsPage'
import { AssetsPage } from '@/pages/AssetsPage'
import { FinancingsPage } from '@/pages/FinancingsPage'
import { FinancingDetailPage } from '@/pages/FinancingDetailPage'
import { useAuthListener } from '@/hooks/useAuth'
import { Spinner } from '@/components/ui/Spinner'

function RouteSpinner() {
  return (
    <div className="flex h-screen items-center justify-center bg-background text-label-3">
      <Spinner size="lg" />
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const loading = useAuthStore((s) => s.loading)
  if (loading) return <RouteSpinner />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const loading = useAuthStore((s) => s.loading)
  if (loading) return <RouteSpinner />
  if (user) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

// The single auth subscription for the whole app.
function AuthInitializer() {
  useAuthListener()
  return null
}

export default function App() {
  return (
    <>
      <AuthInitializer />
      <ToastProvider />
      <Routes>
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/lancamentos" element={<TransactionsPage />} />
          <Route path="/configuracoes" element={<ConfigurationsPage />} />
          <Route path="/motos" element={<VehiclesPage />} />
          <Route path="/investimentos" element={<InvestmentsPage />} />
          <Route path="/bens" element={<AssetsPage />} />
          <Route path="/financiamentos" element={<FinancingsPage />} />
          <Route path="/financiamentos/:id" element={<FinancingDetailPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
