import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../api/auth/AuthContext'
import WalletPage from '../pages/WalletPage'
import { json, loginAs, mockApi } from './helpers'

describe('WalletPage', () => {
    beforeEach(() => { sessionStorage.clear(); loginAs(); vi.restoreAllMocks() })

    it('shows the balance and reports a declined top-up without a crash', async () => {
        mockApi({
            'GET /api/wallet': () => json(200, { balance: 250, currency: 'INR' }),
            'POST /api/wallet/topups': () => json(402, { status: 'DECLINED', transactionId: null, amount: 500, balance: 250, replayed: false }),
        })
        render(<MemoryRouter><AuthProvider><WalletPage /></AuthProvider></MemoryRouter>)
        expect(await screen.findByText(/250/)).toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name: /add money/i }))
        expect(await screen.findByText(/card was declined/i)).toBeInTheDocument()
    })
})