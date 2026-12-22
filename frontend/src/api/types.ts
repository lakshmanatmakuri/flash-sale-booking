/** Mirrors the backend's ApiError record. */
export interface ApiErrorBody {
    timestamp?: string
    status: number
    error?: string
    code: string
    message: string
    path?: string
    violations?: { field: string; message: string }[]
}

export interface AuthResponse {
    accessToken: string
    tokenType: string
    expiresInSeconds: number
    userId: string
    email: string
    roles: string[]
}

export interface Session {
    token: string
    userId: string
    email: string
    roles: string[]
    /** epoch ms at which the token expires */
    expiresAt: number
}
export interface PageResponse<T> {
    content: T[]
    page: number
    size: number
    totalElements: number
    totalPages: number
}

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'ON_SALE' | 'SOLD_OUT' | 'CANCELLED' | 'COMPLETED'

export interface EventSummary {
    id: string
    name: string
    venueId: string
    startsAt: string
    saleStartsAt: string
    saleEndsAt: string
    status: EventStatus
}

export interface EventDetail extends EventSummary {
    organizerId: string
    description: string | null
    maxSeatsPerUser: number
    availableSeats: number
}

export interface Venue {
    id: string
    name: string
    city: string
    totalSeats: number
}

export type SeatStatus = 'AVAILABLE' | 'HELD' | 'PAYMENT_PENDING' | 'BOOKED' | 'CANCELLED'

export interface SeatMapItem {
    eventSeatId: string
    section: string
    row: string
    seatNumber: number | null
    status: SeatStatus
    price: number
}

export interface Hold {
    id: string
    eventSeatId: string
    eventId: string
    status: 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'RELEASED'
    lockedPrice: number
    currency: string
    expiresAt: string
    renewalCount: number
}
export type PaymentMethod = 'CARD' | 'WALLET'
export type PaymentStatus = 'PENDING' | 'UNKNOWN' | 'SUCCEEDED' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED'

export interface PayRequest {
    holdIds: string[]
    method: PaymentMethod
    paymentMethodToken?: string
}

export interface PaymentResponse {
    paymentId: string
    bookingId: string
    status: PaymentStatus
    amount: number
    currency: string
    failureCode: string | null
    createdAt: string
}

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'

export interface BookingItem {
    eventSeatId: string
    price: number
    status: 'PENDING' | 'CONFIRMED' | 'RELEASED'
}

export interface Booking {
    id: string
    eventId: string
    status: BookingStatus
    totalAmount: number
    currency: string
    createdAt: string
    confirmedAt: string | null
    items: BookingItem[]
}

export interface CancellationResult {
    bookingId: string
    bookingStatus: string
    refundId: string | null
    refundStatus: string          // SUCCEEDED | REQUESTED | UNKNOWN | FAILED
    amount: number
    currency: string
    replayed: boolean
}

export interface Wallet { balance: number; currency: string }

export interface TopUpResult {
    status: 'CREDITED' | 'DECLINED' | 'PENDING'
    transactionId: string | null
    amount: number
    balance: number | null
    replayed: boolean
}