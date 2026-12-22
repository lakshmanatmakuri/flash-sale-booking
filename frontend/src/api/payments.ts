import { api } from './client'
import type { Booking, CancellationResult, PageResponse, PayRequest, PaymentResponse, TopUpResult, Wallet } from './types'

/** 201 paid, 402 declined, 202 not known yet: all three carry a PaymentResponse body. */
export const pay = (req: PayRequest, idempotencyKey: string) =>
    api<PaymentResponse>('/api/payments', { method: 'POST', body: req, idempotencyKey, acceptStatuses: [402] })

export const getPayment = (id: string, signal?: AbortSignal) =>
    api<PaymentResponse>(`/api/payments/${id}`, { signal })

export const myBookings = (page: number, size: number, signal?: AbortSignal) =>
    api<PageResponse<Booking>>(`/api/bookings?page=${page}&size=${size}`, { signal })

export const cancelBooking = (id: string) =>
    api<CancellationResult>(`/api/bookings/${id}/cancel`, { method: 'POST' })

export const getWallet = (signal?: AbortSignal) => api<Wallet>('/api/wallet', { signal })

export const topUp = (amount: number, paymentMethodToken: string, idempotencyKey: string) =>
    api<TopUpResult>('/api/wallet/topups', {
        method: 'POST', body: { amount, paymentMethodToken }, idempotencyKey, acceptStatuses: [402],
    })