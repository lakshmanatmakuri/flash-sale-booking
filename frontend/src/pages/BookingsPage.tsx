import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getEvent } from '../api/events'
import { cancelBooking, myBookings } from '../api/payments'
import { serverNow } from '../api/client'
import type { Booking, EventDetail } from '../api/types'
import ErrorBanner from '../components/ErrorBanner'
import Spinner from '../components/Spinner'
import { formatDateTime, formatMoney } from '../lib/format'
import { useQuery } from '../lib/useQuery'

const PAGE_SIZE = 10

export default function BookingsPage() {
    const [page, setPage] = useState(0)
    const bookings = useQuery((s) => myBookings(page, PAGE_SIZE, s), [page])

    // Event names for the page, fetched once per distinct event.
    const eventIds = [...new Set((bookings.data?.content ?? []).map((b) => b.eventId))].sort().join(',')
    const events = useQuery(async (s) => {
        const ids = eventIds ? eventIds.split(',') : []
        const found = await Promise.all(ids.map((id) => getEvent(id, s).catch(() => null)))
        return new Map(found.filter((e): e is EventDetail => e !== null).map((e) => [e.id, e]))
    }, [eventIds])

    const [confirming, setConfirming] = useState<string | null>(null)
    const [busy, setBusy] = useState<string | null>(null)
    const [notice, setNotice] = useState<{ id: string; text: string } | null>(null)
    const [error, setError] = useState<unknown>(null)

    async function cancel(b: Booking) {
        if (busy) return
        setBusy(b.id)
        setError(null)
        setNotice(null)
        try {
            const r = await cancelBooking(b.id)
            setNotice({
                id: b.id,
                text: r.refundStatus === 'SUCCEEDED'
                    ? `Cancelled. ${formatMoney(r.amount, r.currency)} was refunded.`
                    : `Cancelled. Your refund of ${formatMoney(r.amount, r.currency)} is being processed and is retried automatically.`,
            })
            setConfirming(null)
        } catch (e) {
            setError(e)                                  // e.g. EVENT_ALREADY_STARTED: the server's rules win over our button
        } finally {
            setBusy(null)
            bookings.reload()
        }
    }

    return (
        <section>
            <h1>My bookings</h1>
            <ErrorBanner error={bookings.error ?? error} />
            {bookings.loading && <Spinner />}
            {bookings.data?.content.length === 0 && <p className="muted">No bookings yet. <Link to="/">Find an event</Link></p>}

            <ul className="booking-list">
                {bookings.data?.content.map((b) => {
                    const ev = events.data?.get(b.eventId)
                    const started = ev ? Date.parse(ev.startsAt) <= serverNow() : false
                    const canCancel = b.status === 'CONFIRMED' && !started
                    return (
                        <li key={b.id} className="card booking">
                            <div className="booking-head">
                                <h2>{ev ? <Link to={`/events/${ev.id}`}>{ev.name}</Link> : 'Event'}</h2>
                                <span className={`pill pill-${b.status.toLowerCase()}`}>{b.status.replace('_', ' ')}</span>
                            </div>
                            {ev && <p className="muted">{formatDateTime(ev.startsAt)}</p>}
                            <p>
                                {b.items.length} seat{b.items.length === 1 ? '' : 's'} · {formatMoney(b.totalAmount, b.currency)}
                                <span className="muted"> · booked {formatDateTime(b.createdAt)}</span>
                            </p>
                            {notice?.id === b.id && <div role="status" className="banner banner-ok">{notice.text}</div>}

                            {canCancel && confirming !== b.id && (
                                <button className="btn" onClick={() => setConfirming(b.id)}>Cancel booking</button>
                            )}
                            {confirming === b.id && (
                                <div className="confirm">
                                    <span>Cancel and refund {formatMoney(b.totalAmount, b.currency)}?</span>
                                    <button className="btn btn-danger" disabled={busy !== null} onClick={() => cancel(b)}>
                                        {busy === b.id ? 'Cancelling…' : 'Yes, cancel'}
                                    </button>
                                    <button className="btn btn-ghost" disabled={busy !== null} onClick={() => setConfirming(null)}>Keep it</button>
                                </div>
                            )}
                            {b.status === 'CONFIRMED' && started && <p className="muted small">This event has started: cancellation is closed.</p>}
                        </li>
                    )
                })}
            </ul>

            {bookings.data && bookings.data.totalPages > 1 && (
                <nav className="pager" aria-label="Pagination">
                    <button className="btn" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button>
                    <span className="muted">Page {bookings.data.page + 1} of {bookings.data.totalPages}</span>
                    <button className="btn" disabled={page + 1 >= bookings.data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
                </nav>
            )}
        </section>
    )
}