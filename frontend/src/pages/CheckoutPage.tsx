import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getEvent, getSeatMap, myHolds } from '../api/events'
import { getPayment, getWallet, pay } from '../api/payments'
import type { PaymentMethod, PaymentResponse } from '../api/types'
import Countdown from '../components/Countdown'
import ErrorBanner from '../components/ErrorBanner'
import Spinner from '../components/Spinner'
import { formatMoney } from '../lib/format'
import { MOCK_TOKENS } from '../lib/mockTokens'
import { useAttemptKey } from '../lib/useAttemptKey'
import { useQuery } from '../lib/useQuery'

const POLL_EVERY_MS = 2000
const POLL_MAX = 60                                   // about two minutes, then we stop and say so honestly
const inFlight = (s: string) => s === 'PENDING' || s === 'UNKNOWN'

export default function CheckoutPage() {
    const location = useLocation()
    const wanted = (location.state as { holdIds?: string[] } | null)?.holdIds

    const holds = useQuery((s) => myHolds(s), [])
    const active = (holds.data ?? []).filter((h) => h.status === 'ACTIVE' && (!wanted || wanted.includes(h.id)))
    const eventId = active[0]?.eventId
    const chosen = active.filter((h) => h.eventId === eventId)          // one booking = one event

    const event = useQuery((s) => (eventId ? getEvent(eventId, s) : Promise.resolve(null)), [eventId])
    const seats = useQuery((s) => (eventId ? getSeatMap(eventId, s) : Promise.resolve([])), [eventId])
    const wallet = useQuery((s) => getWallet(s), [])

    const seatsById = useMemo(() => new Map((seats.data ?? []).map((s) => [s.eventSeatId, s])), [seats.data])
    const total = chosen.reduce((sum, h) => sum + h.lockedPrice, 0)
    const currency = chosen[0]?.currency
    const earliest = chosen.map((h) => h.expiresAt).sort()[0]

    const [method, setMethod] = useState<PaymentMethod>('CARD')
    const [token, setToken] = useState<string>(MOCK_TOKENS[0].value)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<unknown>(null)
    const [result, setResult] = useState<PaymentResponse | null>(null)
    const [gaveUp, setGaveUp] = useState(false)
    const [expired, setExpired] = useState(false)
    const attempt = useAttemptKey()

    async function submit() {
        if (submitting || chosen.length === 0) return                      // double-click guard
        setSubmitting(true)
        setError(null)
        const payload = {
            holdIds: chosen.map((h) => h.id).sort(),
            method,
            paymentMethodToken: method === 'CARD' ? token : undefined,
        }
        try {
            const key = attempt.keyFor(JSON.stringify(payload))              // same request -> same key on retry
            const p = await pay(payload, key)
            setResult(p)
            if (!inFlight(p.status)) attempt.reset()                         // final outcome: the next attempt is a new one
        } catch (e) {
            setError(e)                                                      // key kept: a retry is the SAME attempt
        } finally {
            setSubmitting(false)
        }
    }

    // Unknown outcome: ask the server until it knows. Stops on unmount and after POLL_MAX tries.
    useEffect(() => {
        if (!result || !inFlight(result.status)) return
        let cancelled = false
        let timer: ReturnType<typeof setTimeout>
        let n = 0
        const tick = async () => {
            n++
            try {
                const p = await getPayment(result.paymentId)
                if (cancelled) return
                setResult(p)
                if (inFlight(p.status)) {
                    if (n < POLL_MAX) timer = setTimeout(tick, POLL_EVERY_MS)
                    else setGaveUp(true)
                } else {
                    attempt.reset()
                }
            } catch {
                if (!cancelled && n < POLL_MAX) timer = setTimeout(tick, POLL_EVERY_MS * 2)
            }
        }
        timer = setTimeout(tick, POLL_EVERY_MS)
        return () => { cancelled = true; clearTimeout(timer) }
    }, [result?.paymentId, result?.status])                              // eslint-disable-line react-hooks/exhaustive-deps

    // ---------- outcome views ----------
    if (result) return <Outcome result={result} gaveUp={gaveUp} eventId={eventId} />

    if (holds.loading) return <Spinner />
    if (holds.error) return <ErrorBanner error={holds.error} />
    if (chosen.length === 0) {
        return (
            <section>
                <h1>Checkout</h1>
                <p>You have no active seat holds. They may have expired.</p>
                <Link className="btn btn-primary" to="/">Browse events</Link>
            </section>
        )
    }

    const balance = wallet.data?.balance
    const walletShort = balance !== undefined && balance < total

    return (
        <section>
            <h1>Checkout</h1>
            {event.data && <p className="muted">{event.data.name}</p>}
            <div className="card">
                <ul className="hold-list">
                    {chosen.map((h) => {
                        const s = seatsById.get(h.eventSeatId)
                        return (
                            <li key={h.id}>
                                <span>{s ? `${s.section} · ${s.row}${s.seatNumber ?? ''}` : 'Seat'}</span>
                                <span>{formatMoney(h.lockedPrice, h.currency)}</span>
                            </li>
                        )
                    })}
                </ul>
                <p><strong>Total {formatMoney(total, currency)}</strong></p>
                {earliest && (
                    <p className="muted">
                        Seats held for <Countdown expiresAt={earliest} onExpire={() => setExpired(true)} />
                    </p>
                )}
                {expired && <div role="alert" className="banner banner-error">Your hold expired. Go back and pick seats again.</div>}
            </div>

            <fieldset className="card pay-methods">
                <legend>Pay with</legend>
                <label className="radio">
                    <input type="radio" name="method" checked={method === 'CARD'} onChange={() => setMethod('CARD')} />
                    Card <span className="muted">(mock provider, test mode)</span>
                </label>
                {method === 'CARD' && (
                    <label>
                        Simulated outcome
                        <select value={token} onChange={(e) => setToken(e.target.value)}>
                            {MOCK_TOKENS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                    </label>
                )}
                <label className="radio">
                    <input type="radio" name="method" checked={method === 'WALLET'} onChange={() => setMethod('WALLET')} />
                    Wallet <span className="muted">{balance !== undefined ? `(balance ${formatMoney(balance, wallet.data?.currency)})` : ''}</span>
                </label>
                {method === 'WALLET' && walletShort && (
                    <p className="muted">Not enough balance. <Link to="/wallet">Top up your wallet</Link> first; your seats stay held.</p>
                )}
            </fieldset>

            <ErrorBanner error={error} />
            <button className="btn btn-primary" disabled={submitting || expired} onClick={submit}>
                {submitting ? 'Processing…' : `Pay ${formatMoney(total, currency)}`}
            </button>
        </section>
    )
}

function Outcome({ result, gaveUp, eventId }: { result: PaymentResponse; gaveUp: boolean; eventId?: string }) {
    switch (result.status) {
        case 'SUCCEEDED':
            return (
                <section className="card" role="status">
                    <h1>Booking confirmed</h1>
                    <p>We charged {formatMoney(result.amount, result.currency)}. Your seats are yours.</p>
                    <Link className="btn btn-primary" to="/bookings">View my bookings</Link>
                </section>
            )
        case 'FAILED':
            return (
                <section className="card" role="alert">
                    <h1>Payment declined</h1>
                    <p>{result.failureCode ? `Reason: ${result.failureCode}. ` : ''}You were not charged and the seats were released.</p>
                    <Link className="btn" to={eventId ? `/events/${eventId}` : '/'}>Pick seats again</Link>
                </section>
            )
        case 'REFUND_PENDING':
        case 'REFUNDED':
            return (
                <section className="card" role="status">
                    <h1>Payment refunded</h1>
                    <p>The payment arrived after we had given up on it, so it is being refunded automatically.</p>
                    <Link className="btn" to="/">Back to events</Link>
                </section>
            )
        default:
            return (
                <section className="card" role="status">
                    <h1>Payment processing</h1>
                    {gaveUp ? (
                        <p>This is taking longer than usual. Do <strong>not</strong> pay again: check <Link to="/bookings">My bookings</Link> in a few minutes.</p>
                    ) : (
                        <Spinner label="Waiting for the payment provider… please keep this page open." />
                    )}
                </section>
            )
    }
}