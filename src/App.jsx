import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { StoreProvider, useStore } from '@/store'
import { Shell } from '@/components/Shell'
import Login from '@/pages/Login'
import ForgotPassword from '@/pages/ForgotPassword'
import Dashboard from '@/pages/Dashboard'
import Accounts from '@/pages/Accounts'
import AccountDetail from '@/pages/AccountDetail'
import Requests from '@/pages/Requests'
import SettingsPage from '@/pages/Settings'
import SubscriptionsPage from '@/pages/Subscriptions'
import InvoicesPage from '@/pages/Invoices'

function Guard({ children }) {
  const { authed, booting } = useStore()
  if (booting) return <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center"><span className="size-8 animate-spin rounded-full border-[3px] border-accent border-t-primary" /></div>
  return authed ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route element={<Guard><Shell /></Guard>}>
              <Route index element={<Dashboard />} />
              <Route path="accounts" element={<Accounts />} />
              <Route path="accounts/:id" element={<AccountDetail />} />
              <Route path="requests" element={<Requests />} />
              <Route path="subscriptions" element={<SubscriptionsPage />} />
              <Route path="invoices" element={<InvoicesPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </MotionConfig>
  )
}
