import { expect, it, vi, beforeEach, afterEach } from 'vitest'

import { handle } from './session-proxy.ts'

const API = 'https://api.test/graphql'
const upstream = vi.fn<typeof fetch>()

beforeEach(() => vi.stubGlobal('fetch', upstream))
afterEach(() => {
  vi.unstubAllGlobals()
  upstream.mockReset()
})

const request = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:5173${path}`, {
    method: 'POST',
    headers: {
      origin: 'http://localhost:5173',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  })

const credentials = { email: 'jane@example.com', password: 'correct-horse' }
const login = { operationName: 'Login', variables: credentials }
const user = { operationName: 'User', variables: { id: '1' } }
const loggedIn = { cookie: 'other=x; account_session=1.aaa.bbb.ccc' }
const sent = () => {
  const [url, init] = upstream.mock.calls[0] ?? []
  return {
    url,
    headers: new Headers(init?.headers),
    body: JSON.parse(typeof init?.body === 'string' ? init.body : 'null'),
  }
}

it('keeps the token out of reach of scripts', async () => {
  // given
  upstream.mockResolvedValue(
    Response.json({ data: { login: { jwt: 'aaa.bbb.ccc', user: { id: '1' } } } }),
  )
  // when
  const response = await handle(request('/graphql', login), API)
  // then
  expect(response.headers.getSetCookie()).toEqual([
    'account_session=1.aaa.bbb.ccc; Path=/; SameSite=Strict; HttpOnly',
    'account_user=1; Path=/; SameSite=Strict',
  ])
  expect(response.headers.get('cache-control')).toBe('no-store')
  const text = await response.text()
  expect(JSON.parse(text)).toMatchObject({ data: { login: { user: { id: '1' } } } })
  expect(text).not.toContain('aaa.bbb.ccc')
})

it.each([
  ['https://app.test', true],
  ['http://192.168.0.5:4173', false],
])('marks the cookies of %s as secure: %s', async (origin, secure) => {
  // given
  upstream.mockResolvedValue(Response.json({ data: { login: { jwt: 'a', user: { id: '1' } } } }))
  const forwarded = origin.replace('https:', 'http:')
  // when
  const response = await handle(
    new Request(`${forwarded}/graphql`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(login),
    }),
    API,
  )
  // then
  const cookies = response.headers.getSetCookie()
  expect(cookies).toHaveLength(2)
  expect(cookies.every((cookie) => cookie.includes('; Secure'))).toBe(secure)
})

it('passes on why a login failed, and sets nothing', async () => {
  // given
  const errors = [{ message: 'Bad Request', extensions: { exception: {} } }]
  upstream.mockResolvedValue(Response.json({ errors, data: null }))
  // when
  const response = await handle(request('/graphql', login), API)
  // then
  expect(await response.json()).toEqual({ data: { login: null }, errors })
  expect(response.headers.getSetCookie()).toEqual([])
})

it('adds the token to the query for the user', async () => {
  // given
  upstream.mockResolvedValue(Response.json({ data: { user: { id: '1' } } }))
  // when
  const response = await handle(request('/graphql', user, loggedIn), API)
  // then
  expect(sent().url).toBe(API)
  expect(sent().headers.get('authorization')).toBe('Bearer aaa.bbb.ccc')
  expect(await response.json()).toEqual({ data: { user: { id: '1' } } })
})

it('sends its own documents, whatever the browser asks for', async () => {
  // given
  upstream.mockResolvedValue(Response.json({ data: { user: null } }))
  // when
  await handle(request('/graphql', { ...user, query: '{ secrets }' }, loggedIn), API)
  // then
  expect(sent().body.query).toContain('query User')
  expect(sent().body.query).not.toContain('secrets')
})

it.each([
  ['nobody is logged in', user, {}],
  ['the cookie is broken', user, { cookie: 'account_session=%E0.x' }],
  ['the id is somebody else’s', { ...user, variables: { id: '2' } }, loggedIn],
])('answers 401 when %s', async (_, body, headers) => {
  // when
  const response = await handle(request('/graphql', body, headers), API)
  // then
  expect(response.status).toBe(401)
  expect(upstream).not.toHaveBeenCalled()
})

it('removes both cookies on logout', async () => {
  // when
  const response = await handle(request('/logout', {}, loggedIn), API)
  // then
  expect(response.status).toBe(204)
  expect(response.headers.getSetCookie()).toEqual([
    'account_session=; Path=/; SameSite=Strict; HttpOnly; Max-Age=0',
    'account_user=; Path=/; SameSite=Strict; Max-Age=0',
  ])
})

it.each([
  [
    'from another site',
    request('/graphql', user, { origin: 'https://evil.test', ...loggedIn }),
    403,
  ],
  ['without an origin', request('/logout', {}, { origin: '' }), 403],
  ['with an unknown operation', request('/graphql', { operationName: 'Users' }), 400],
  ['that is not JSON', request('/graphql', login, { 'content-type': 'text/plain' }), 415],
])('rejects a request %s', async (_, rejected, status) => {
  // when
  const response = await handle(rejected, API)
  // then
  expect(response.status).toBe(status)
  expect(response.headers.getSetCookie()).toEqual([])
  expect(upstream).not.toHaveBeenCalled()
})

it('sets no cookies for an id that would break out of them', async () => {
  // given
  upstream.mockResolvedValue(
    Response.json({ data: { login: { jwt: 'aaa.bbb.ccc', user: { id: '1; Path=/x' } } } }),
  )
  // when
  const response = await handle(request('/graphql', login), API)
  // then
  expect(response.headers.getSetCookie()).toEqual([])
  expect(await response.json()).toEqual({ data: { login: null } })
})

it.each([
  ['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
  ['answers with something other than JSON', () => Promise.resolve(new Response('<html>'))],
])('answers 502 when the API %s', async (_, answer) => {
  // given
  upstream.mockImplementation(answer)
  // when
  const response = await handle(request('/graphql', login), API)
  // then
  expect(response.status).toBe(502)
})
