import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../api/auth/AuthContext'
import CheckoutPage from '../pages/CheckoutPage'
import { headerOf, json, loginAs, mockApi } from './helpers'

const hold = {
    id: 'h1', eventSeatId: 's1', eventId: 'e1', status: 'ACTIVE', lockedPrice: 500, currency: 'INR',
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(), renewalCount: 0,
}
const payment = (status: string, extra = {}) => ({
    paymentId: 'p1', bookingId: 'b1', status, amount: 500, currency: 'INR', failureCode: null, createdAt: '2026-01-01T00:00:00Z', ...extra,
})
const base = {
    'GET /api/holds': () => json(200, [hold]),
    'GET /api/events/e1': () => json(200, { id: 'e1', name: 'Rock Night', venueId: 'v', startsAt: '2027-01-01T00:00:00Z',
        saleStartsAt: '', saleEndsAt: '', status: 'ON_SALE', organizerId: 'o', description: null, maxSeatsPerUser: 4, availableSeats: 10 }),
    'GET /api/events/e1/seats': () => json(200, [{ eventSeatId: 's1', section: 'A', row: '1', seatNumber: 1, status: 'HELD', price: 500 }]),
    'GET /api/wallet': () => json(200, { balance: 100, currency: 'INR' }),
}

function renderCheckout() {
    return render(
        <MemoryRouter initialEntries={['/checkout']}>
            <AuthProvider><CheckoutPage /></AuthProvider>
        </MemoryRouter>,
    )
}
const payButton = () => screen.findByRole('button', { name: /^pay/i })

describe('CheckoutPage', () => {
    beforeEach(() => { sessionStorage.clear(); loginAs(); vi.restoreAllMocks() })

    it('shows a confirmation when the payment succeeds', async () => {
        mockApi({ ...base, 'POST /api/payments': () => json(201, payment('SUCCEEDED')) })
        renderCheckout()
        await userEvent.click(await payButton())
        expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument()
    })

    it('treats a 402 as a declined card, not as a crash', async () => {
        mockApi({ ...base, 'POST /api/payments': () => json(402, payment('FAILED', { failureCode: 'card_declined' })) })
        renderCheckout()
        await userEvent.click(await payButton())
        expect(await screen.findByText(/payment declined/i)).toBeInTheDocument()
        expect(screen.getByText(/card_declined/)).toBeInTheDocument()
    })

    it('reuses the idempotency key after a lost response, and changes it when the request changes', async () => {
        const seen: (string | undefined)[] = []
        let calls = 0
        const spy = mockApi({
            ...base,
            'POST /api/payments': (init) => {
                seen.push(headerOf(init, 'Idempotency-Key'))
                if (++calls <= 2) throw new TypeError('Failed to fetch')            // response lost both times
                return json(201, payment('SUCCEEDED'))
            },
        })
        renderCheckout()
        await userEvent.click(await payButton())
        expect(await screen.findByRole('alert')).toHaveTextContent(/cannot reach the server/i)

        await userEvent.click(await payButton())                                  // retry of the SAME request
        await screen.findByRole('alert')
        expect(seen[1]).toBe(seen[0])

        await userEvent.selectOptions(screen.getByRole('combobox'), 'tok_declined')   // a DIFFERENT request
        await userEvent.click(await payButton())
        expect(seen[2]).not.toBe(seen[0])
        expect(spy).toHaveBeenCalled()
    })

    it('polls and shows the final result when the provider is still processing', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
        mockApi({
            ...base,
            'POST /api/payments': () => json(202, payment('UNKNOWN')),
            'GET /api/payments/p1': () => json(200, payment('SUCCEEDED')),
        })
        renderCheckout()
        await userEvent.click(await payButton())
        expect(await screen.findByText(/payment processing/i)).toBeInTheDocument()
        await vi.advanceTimersByTimeAsync(2500)
        expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument()
        vi.useRealTimers()
    })
})