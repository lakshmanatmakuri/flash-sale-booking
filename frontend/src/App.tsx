import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './api/auth/AuthContext'
import RequireAuth from './api/auth/RequireAuth'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import EventPage from './pages/EventPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import CheckoutPage from './pages/CheckoutPage'
import BookingsPage from './pages/BookingsPage'
import WalletPage from './pages/WalletPage'

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    <Route element={<Layout />}>
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />

                        {/* Public routes */}
                        <Route path="/" element={<HomePage />} />
                        <Route path="/events/:id" element={<EventPage />} />

                        {/* Protected routes */}
                        <Route element={<RequireAuth />}>
                            <Route path="/checkout" element={<CheckoutPage />} />
                            <Route path="/bookings" element={<BookingsPage />} />
                            <Route path="/wallet" element={<WalletPage />} />
                        </Route>

                        <Route path="*" element={<p>Page not found.</p>} />
                    </Route>
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    )
}