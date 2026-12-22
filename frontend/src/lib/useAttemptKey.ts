import { useMemo, useRef } from 'react'
import { newIdempotencyKey } from './idempotency'

/**
 * Same request signature -> same key (a retry after a lost response is the SAME payment attempt).
 * Changed request, or reset() after a definitive outcome -> a fresh key.
 * Sending a different body with an old key would be rejected by the backend (IDEMPOTENCY_KEY_REUSED).
 */
export function useAttemptKey() {
    const ref = useRef<{ sig: string; key: string } | null>(null)
    return useMemo(() => ({
        keyFor(sig: string): string {
            if (!ref.current || ref.current.sig !== sig) ref.current = { sig, key: newIdempotencyKey() }
            return ref.current.key
        },
        reset() { ref.current = null },
    }), [])
}