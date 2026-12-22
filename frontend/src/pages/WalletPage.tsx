import { useEffect, useState, type FormEvent } from 'react'
import { getWallet, topUp } from '../api/payments'
import type { TopUpResult } from '../api/types'
import ErrorBanner from '../components/ErrorBanner'
import Spinner from '../components/Spinner'
import { formatMoney } from '../lib/format'
import { MOCK_TOKENS } from '../lib/mockTokens'
import { useAttemptKey } from '../lib/useAttemptKey'
import { useQuery } from '../lib/useQuery'

export default function WalletPage() {
    const wallet = useQuery((s) => getWallet(s), [])
    const [amount, setAmount] = useState('500.00')
    const [token, setToken] = useState<string>(MOCK_TOKENS[0].value)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<unknown>(null)
    const [result, setResult] = useState<TopUpResult | null>(null)
    const attempt = useAttemptKey()

    // A pending top-up credits later: re-read the balance a few times instead of leaving a stale number on screen.
    const pending = result?.status === 'PENDING'
    useEffect(() => {
        if (!pending) return
        let n = 0
        const t = setInterval(() => { if (++n > 10) clearInterval(t); else wallet.reload() }, 3000)
        return () => clearInterval(t)
    }, [pending])                                         // eslint-disable-line react-hooks/exhaustive-deps

    async function submit(e: FormEvent) {
        e.preventDefault()
        if (busy) return
        const value = Number(amount)
        if (!Number.isFinite(value) || value < 1 || value > 100000) {
            setError(new Error('Enter an amount from 1.00 to 100000.00'))
            return
        }
        setBusy(true)
        setError(null)
        setResult(null)
        try {
            const key = attempt.keyFor(`${value.toFixed(2)}|${token}`)     // same inputs after a lost response = same attempt
            const r = await topUp(Number(value.toFixed(2)), token, key)
            setResult(r)
            if (r.status !== 'PENDING') attempt.reset()
            wallet.reload()
        } catch (err) {
            setError(err)
        } finally {
            setBusy(false)
        }
    }

    return (
        <section>
            <h1>Wallet</h1>
            {wallet.loading && <Spinner />}
            {wallet.data && <p className="balance">{formatMoney(wallet.data.balance, wallet.data.currency)}</p>}
            <ErrorBanner error={wallet.error} />

            <form className="card form" onSubmit={submit}>
                <h2>Top up</h2>
                <label>
                    Amount
                    <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </label>
                <label>
                    Simulated card outcome <span className="muted">(mock provider, test mode)</span>
                    <select value={token} onChange={(e) => setToken(e.target.value)}>
                        {MOCK_TOKENS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                </label>
                <ErrorBanner error={error} />
                {result?.status === 'CREDITED' && <div role="status" className="banner banner-ok">Added {formatMoney(result.amount)} to your wallet.</div>}
                {result?.status === 'DECLINED' && <div role="alert" className="banner banner-error">The card was declined. Nothing was added.</div>}
                {result?.status === 'PENDING' && <div role="status" className="banner">Waiting for the provider. Your balance will update automatically; do not top up again.</div>}
                <button className="btn btn-primary" disabled={busy}>{busy ? 'Processing…' : 'Add money'}</button>
            </form>
        </section>
    )
}