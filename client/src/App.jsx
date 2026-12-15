// App.jsx only declares routes. Pages and components live in their own files.
import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import RequireAuth from './components/auth/RequireAuth.jsx'
import HomePage from './pages/HomePage.jsx'
import ExploreServicesPage from './pages/ExploreServicesPage.jsx'
import CategoryPage from './pages/CategoryPage.jsx'
import NewRequestPage from './pages/NewRequestPage.jsx'
import RequestDetailPage from './pages/RequestDetailPage.jsx'
import MyRequestsPage from './pages/MyRequestsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import SignupPage from './pages/SignupPage.jsx'
import ForProfessionalsPage from './pages/ForProfessionalsPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import HelpPage from './pages/HelpPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import TermsPage from './pages/TermsPage.jsx'
import PrivacyPage from './pages/PrivacyPage.jsx'
import SystemStatusPage from './pages/SystemStatusPage.jsx'
import MyBusinessPage from './pages/MyBusinessPage.jsx'
import ProviderRequestsPage from './pages/ProviderRequestsPage.jsx'
import ProviderRequestDetailPage from './pages/ProviderRequestDetailPage.jsx'
import MessagesPage from './pages/MessagesPage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

// Pages with map previews load only when opened
const SearchResultsPage = lazy(() => import('./pages/SearchResultsPage.jsx'))
const ProviderProfilePage = lazy(() => import('./pages/ProviderProfilePage.jsx'))
const LocationPage = lazy(() => import('./pages/LocationPage.jsx'))
const AddressesPage = lazy(() => import('./pages/AddressesPage.jsx'))
const ProviderAreaPage = lazy(() => import('./pages/ProviderAreaPage.jsx'))

// Everything except logging in, signing up and the two legal pages needs an account:
// a visitor who is not logged in always lands on the login page first.
const customer = (page) => <RequireAuth role="customer">{page}</RequireAuth>
const provider = (page) => <RequireAuth role="provider">{page}</RequireAuth>
const chatting = (page) => <RequireAuth role={['customer', 'provider']}>{page}</RequireAuth>
const admin = (page) => <RequireAuth role="admin">{page}</RequireAuth>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />

        <Route element={<RequireAuth />}>
        <Route index element={<HomePage />} />
        <Route path="services" element={<ExploreServicesPage />} />
        <Route path="services/:categorySlug" element={<CategoryPage />} />
        <Route path="search" element={<SearchResultsPage />} />
        <Route path="providers/:id" element={<ProviderProfilePage />} />
        <Route path="location" element={<LocationPage />} />
        <Route path="request/new" element={customer(<NewRequestPage />)} />
        <Route path="requests" element={customer(<MyRequestsPage />)} />
        <Route path="requests/:id" element={customer(<RequestDetailPage />)} />
        <Route path="addresses" element={customer(<AddressesPage />)} />
        <Route path="provider/service-area" element={provider(<ProviderAreaPage />)} />
        <Route path="provider/business" element={provider(<MyBusinessPage />)} />
        <Route path="provider/requests" element={provider(<ProviderRequestsPage />)} />
        <Route path="provider/requests/:id" element={provider(<ProviderRequestDetailPage />)} />
        <Route path="messages" element={chatting(<MessagesPage />)} />
        <Route path="messages/:id" element={chatting(<MessagesPage />)} />
        <Route path="admin" element={admin(<AdminPage />)} />
        <Route path="for-professionals" element={<ForProfessionalsPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="status" element={<SystemStatusPage />} />
        <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
