import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../api/auth/AuthContext'
import BookingsPage from '../pages/BookingsPage'
import { json, loginAs, mockApi } from './helpers'

const booking = (status = 'CONFIRMED') => ({
    id: 'b1', eventId: 'e1', status, totalAmount: 500, currency: 'INR', createdAt: '2026-01-01T00:00:00Z',
    confirmedAt: '2026-01-01T00:00:00Z', items: [{ eventSeatId: 's1', price: 500, status: 'CONFIRMED' }],
})
const page = (b: unknown) => ({ content: [b], page: 0, size: 10, totalElements: 1, totalPages: 1 })
const event = (startsAt: string) => ({ id: 'e1', name: 'Rock Night', venueId: 'v', startsAt, saleStartsAt: '', saleEndsAt: '',
    status: 'ON_SALE', organizerId: 'o', description: null, maxSeatsPerUser: 4, availableSeats: 1 })

function renderPage() {
    return render(<MemoryRouter><AuthProvider><BookingsPage /></AuthProvider></MemoryRouter>)
}

describe('BookingsPage', () => {
    beforeEach(() => { sessionStorage.clear(); loginAs(); vi.restoreAllMocks() })

    it('cancels after confirmation and says the refund is in progress when it is not finished', async () => {
        let cancelled = false
        mockApi({
            'GET /api/bookings': () => json(200, page(booking(cancelled ? 'CANCELLED' : 'CONFIRMED'))),
            'GET /api/events/e1': () => json(200, event('2099-01-01T00:00:00Z')),
            'POST /api/bookings/b1/cancel': () => {
                cancelled = true
                return json(200, { bookingId: 'b1', bookingStatus: 'CANCELLED', refundId: 'r1', refundStatus: 'UNKNOWN', amount: 500, currency: 'INR', replayed: false })
            },
        })
        renderPage()
        await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }))
        await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }))
        expect(await screen.findByText(/being processed and is retried automatically/i)).toBeInTheDocument()
        expect(await screen.findByText('CANCELLED')).toBeInTheDocument()
    })

    it('does not offer cancellation once the event has started', async () => {
        mockApi({
            'GET /api/bookings': () => json(200, page(booking())),
            'GET /api/events/e1': () => json(200, event('2020-01-01T00:00:00Z')),
        })
        renderPage()
        expect(await screen.findByText(/cancellation is closed/i)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    })
})