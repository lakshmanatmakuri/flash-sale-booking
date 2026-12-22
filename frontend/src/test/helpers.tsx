import { vi } from 'vitest'

export const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export function loginAs(): void {
    sessionStorage.setItem('booking.session', JSON.stringify({
        token: 't', userId: 'u1', email: 'a@b.com', roles: ['USER'], expiresAt: Date.now() + 3_600_000,
    }))
}

type Handler = (init?: RequestInit) => Response | Promise<Response>

/** Routes fetch by "METHOD /path". Anything unmocked is a 404, so a test cannot silently hit the wrong endpoint. */
export function mockApi(handlers: Record<string, Handler>) {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = new URL(String(input))
        const h = handlers[`${init?.method ?? 'GET'} ${url.pathname}`]
        return h ? h(init) : json(404, { status: 404, code: 'NOT_FOUND', message: `unmocked ${url.pathname}` })
    })
}

export const headerOf = (init: RequestInit | undefined, name: string) =>
    (init?.headers as Record<string, string> | undefined)?.[name]