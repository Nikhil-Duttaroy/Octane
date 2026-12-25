import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'

type Row = Record<string, unknown>
type Failure = (method: string, path: string) => number | undefined

export const USER = {
    id: '11111111-1111-4111-8111-111111111111',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'rider@example.com',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
}

/** In-memory stand-in for the parts of Supabase's HTTP API that Octane calls. */
export async function startFakeSupabase(port = 0) {
    const tables: Record<string, Row[]> = { vehicles: [], logs: [], service_schedules: [], push_subscriptions: [] }
    let failure: Failure = () => undefined
    let refusedKey: string | undefined
    let nextId = 1

    const server = createServer(async (req, res) => {
        const url = new URL(req.url!, 'http://localhost')
        const method = req.method!
        const send = (status: number, body?: unknown) => {
            res.writeHead(status, { 'Content-Type': 'application/json' })
            res.end(body === undefined ? undefined : JSON.stringify(body))
        }

        const failStatus = failure(method, url.pathname)
        if (failStatus) {
            // A paused project answers with an HTML page, not JSON.
            res.writeHead(failStatus, { 'Content-Type': 'text/html' })
            return res.end('<html>unavailable</html>')
        }

        if (refusedKey && req.headers.apikey === refusedKey) return send(401, { message: 'Invalid API key' })

        if (url.pathname === '/auth/v1/user') return send(200, USER)
        if (url.pathname === '/auth/v1/logout') return send(204)
        if (url.pathname === '/auth/v1/otp') return send(200, {})
        if (url.pathname === '/auth/v1/token') return send(200, session())

        const table = url.pathname.replace('/rest/v1/', '')
        if (!tables[table]) return send(404, { code: '42P01', message: `no table ${table}` })

        const filters = [...url.searchParams].filter(([, v]) => /^(eq|gte)\./.test(v))
        const matches = (row: Row) =>
            filters.every(([k, v]) => (v.startsWith('eq.') ? String(row[k]) === v.slice(3) : String(row[k]) >= v.slice(4)))

        if (method === 'POST') {
            const body = await readJson(req)
            const key = url.searchParams.get('on_conflict')
            const existing = key && tables[table].find((row) => row[key] === body[key])
            if (existing) {
                Object.assign(existing, body)
                return send(201)
            }
            tables[table].push({ id: `row-${nextId++}`, created_at: new Date().toISOString(), ...withDefaults(table, body) })
            const wantsRow = req.headers.prefer?.includes('return=representation')
            return wantsRow ? send(201, single(req, [tables[table].at(-1)!])) : send(201)
        }
        if (method === 'PATCH') {
            const body = await readJson(req)
            tables[table].filter(matches).forEach((row) => Object.assign(row, body))
            return send(204)
        }
        if (method === 'DELETE') {
            tables[table] = tables[table].filter((row) => !matches(row))
            return send(204)
        }

        let rows = tables[table].filter(matches)
        const order = url.searchParams.get('order')?.split(',').map((o) => o.split('.')) ?? []
        rows = [...rows].sort((a, b) => {
            for (const [column, direction, nulls] of order) {
                const [x, y] = [a[column] as number | null, b[column] as number | null]
                if (x === y) continue
                // Like Postgres: without being told otherwise, nulls come first when descending.
                const nullsFirst = nulls ? nulls === 'nullsfirst' : direction === 'desc'
                if (x === null || y === null) return (x === null) === nullsFirst ? -1 : 1
                return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1)
            }
            return 0
        })
        const limit = url.searchParams.get('limit')
        if (limit) rows = rows.slice(0, Number(limit))
        if (wantsSingle(req) && rows.length !== 1) {
            return send(406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object', details: `The result contains ${rows.length} rows`, hint: null })
        }
        return send(200, single(req, rows))
    })

    await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve))

    return {
        url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        tables,
        failWhen(rule: Failure) {
            failure = rule
        },
        refuseKey(key: string) {
            refusedKey = key
        },
        reset() {
            failure = () => undefined
            refusedKey = undefined
            for (const name of Object.keys(tables)) tables[name] = []
        },
        close: () => new Promise((resolve) => server.close(resolve)),
    }
}

const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

function session(expiresAt = Math.floor(Date.now() / 1000) + 3600) {
    return {
        access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USER.id, exp: expiresAt })}.c2ln`,
        refresh_token: 'refresh',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: expiresAt,
        user: USER,
    }
}

/** The cookie @supabase/ssr sets for a signed-in user of a 127.0.0.1 project. */
export function sessionCookie(expiresAt?: number) {
    return { name: 'sb-127-auth-token', value: `base64-${part(session(expiresAt))}` }
}

function withDefaults(table: string, body: Row): Row {
    if (table !== 'logs') return body
    return { date: '2026-01-01', cost: 0, notes: null, liters: null, price_per_liter: null, is_full_tank: false, service_type: null, ...body }
}

const wantsSingle = (req: IncomingMessage) => !!req.headers.accept?.includes('vnd.pgrst.object')
const single = (req: IncomingMessage, rows: Row[]) => (wantsSingle(req) ? rows[0] : rows)

async function readJson(req: IncomingMessage): Promise<Row> {
    let text = ''
    for await (const chunk of req) text += chunk
    const body = JSON.parse(text)
    return Array.isArray(body) ? body[0] : body
}
