import { dig } from '../src/lib/dig.ts'
import { DOCUMENTS } from './documents.ts'

const TIMEOUT_MS = 12_000
const ID = /^[\w-]+$/
const SESSION_COOKIE = /(?:^|; )account_session=([\w-]+)\.([^;]+)/

export async function handle(request: Request, endpoint: string): Promise<Response> {
  const { pathname, host } = new URL(request.url)
  const origin = request.headers.get('origin') ?? ''
  if (request.method !== 'POST') return reply(405)
  if (!URL.canParse(origin) || new URL(origin).host !== host) return reply(403)

  const secure = origin.startsWith('https:') ? '; Secure' : ''
  if (pathname === '/logout') {
    return reply(204, null, sessionCookies('', '', `${secure}; Max-Age=0`))
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415)

  const body: unknown = await request.json().catch(() => null)
  const variables = dig(body, 'variables')

  switch (dig(body, 'operationName')) {
    case 'Login':
      return logIn(endpoint, variables, secure)
    case 'User':
      return readUser(endpoint, variables, request.headers.get('cookie') ?? '')
    default:
      return reply(400)
  }
}

async function logIn(endpoint: string, variables: unknown, secure: string) {
  const { status, json } = await call(endpoint, { query: DOCUMENTS.Login, variables })
  const jwt = dig(json, 'data', 'login', 'jwt')
  const id = dig(json, 'data', 'login', 'user', 'id')

  if (typeof jwt !== 'string' || typeof id !== 'string' || !jwt || !ID.test(id)) {
    const errors = dig(json, 'errors')
    return reply(status, json && { data: { login: null }, ...(errors ? { errors } : {}) })
  }
  const login = {
    __typename: 'UsersPermissionsLoginPayload',
    user: { __typename: 'UsersPermissionsMe', id },
  }
  return reply(200, { data: { login } }, sessionCookies(`${id}.${jwt}`, id, secure))
}

async function readUser(endpoint: string, variables: unknown, cookie: string) {
  const [, id, jwt] = SESSION_COOKIE.exec(cookie) ?? []
  if (!id || id !== dig(variables, 'id')) return reply(401)
  const { status, json } = await call(endpoint, { query: DOCUMENTS.User, variables: { id } }, jwt)
  return reply(status, json)
}

async function call(endpoint: string, body: object, jwt?: string) {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (jwt) headers.set('authorization', `Bearer ${jwt}`)
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const json: unknown = await response.json().catch(() => null)
    return { status: response.ok && !json ? 502 : response.status, json }
  } catch {
    return { status: 502, json: null }
  }
}

function sessionCookies(session: string, user: string, attributes: string) {
  return [
    `account_session=${session}; Path=/; SameSite=Strict; HttpOnly${attributes}`,
    `account_user=${user}; Path=/; SameSite=Strict${attributes}`,
  ]
}

function reply(status: number, json: unknown = null, cookies: string[] = []) {
  const response = json ? Response.json(json, { status }) : new Response(null, { status })
  response.headers.set('cache-control', 'no-store')
  for (const cookie of cookies) response.headers.append('set-cookie', cookie)
  return response
}
