import { GraphQLError, buildSchema, graphql as execute } from 'graphql'
import { graphql } from 'msw/graphql'
import { HttpResponse, http } from 'msw/http'
import { setupServer } from 'msw/node'

import sdl from '../../schema.graphql?raw'
import { DEFAULT_ENDPOINT } from '../../server/endpoint'
import { handle } from '../../server/session-proxy'

export const API = DEFAULT_ENDPOINT

const schema = buildSchema(sdl)

export const jane = {
  email: 'jane@example.com',
  password: 'correct-horse',
  token: 'token-jane',
  user: { id: '1', firstName: 'Jane', lastName: 'Doe' },
}
export const john = {
  email: 'john@example.com',
  password: 'battery-staple',
  token: 'token-john',
  user: { id: '2', firstName: 'John', lastName: 'Smith' },
}

export const strapiError = {
  messageId: (id: string) =>
    new GraphQLError('Bad Request', {
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        exception: { data: { message: [{ messages: [{ id }] }] }, output: { statusCode: 400 } },
      },
    }),
  status: (statusCode: number, message: string) =>
    new GraphQLError(message, {
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        exception: { data: null, output: { statusCode } },
      },
    }),
}

const accounts = [jane, john]

const resolvers = {
  login({ input }: { input: { identifier: string; password: string } }) {
    const account = accounts.find(
      ({ email, password }) => email === input.identifier && password === input.password,
    )
    if (!account) throw strapiError.messageId('Auth.form.error.invalid')
    const { email } = account
    return { jwt: account.token, user: { id: account.user.id, username: email, email } }
  },
  user({ id }: { id: string }, { token }: { token: string | undefined }) {
    if (!token) throw strapiError.status(403, 'Forbidden')
    const account = accounts.find((candidate) => candidate.token === token)
    if (!account) throw strapiError.status(401, 'Invalid token.')
    return account.user.id === id ? account.user : null
  },
}

type Request = { operation: string | undefined; authorization: string | null }
export const requests: Request[] = []

const api = graphql.link(API)

export const respondWith = (overrides: object = {}) =>
  api.operation(async ({ query, variables, operationName, request }) => {
    const authorization = request.headers.get('authorization')
    requests.push({ operation: operationName, authorization })
    const result = await execute({
      schema,
      source: query,
      variableValues: variables,
      rootValue: { ...resolvers, ...overrides },
      contextValue: { token: authorization?.replace('Bearer ', '') },
    })
    return HttpResponse.json(JSON.parse(JSON.stringify(result)))
  })

const PROXY = /\/(graphql|logout)$/

export const cookies = new Map<string, string>()

function store(cookie: string) {
  const [pair = '', ...attributes] = cookie.split('; ')
  const [name = '', value = ''] = pair.split('=')
  if (!attributes.includes('HttpOnly')) document.cookie = cookie
  if (attributes.includes('Max-Age=0')) {
    cookies.delete(name)
    return
  }
  cookies.set(name, value)
}

export function storeSession({ token, user }: Pick<typeof jane, 'token' | 'user'>) {
  store(`account_session=${user.id}.${token}; Path=/; HttpOnly`)
  store(`account_user=${user.id}; Path=/`)
}

export function clearCookies() {
  cookies.clear()
  document.cookie = 'account_user=; Path=/; Max-Age=0'
}

const proxy = http.post(PROXY, async ({ request }) => {
  if (request.url.startsWith(API)) return undefined
  const headers = new Headers(request.headers)
  headers.set('origin', window.location.origin)
  headers.set('cookie', [...cookies].map((cookie) => cookie.join('=')).join('; '))
  const body = await request.text()
  const response = await handle(new Request(request.url, { method: 'POST', headers, body }), API)
  response.headers.getSetCookie().forEach(store)
  response.headers.delete('set-cookie')
  return response
})

export const server = setupServer(proxy, respondWith())

export const respondWithHtml = (status: number) =>
  http.post(API, () => new HttpResponse('<html>', { status }))

export const loseConnection = () => http.post('/graphql', () => HttpResponse.error())

export function gate() {
  const { promise, resolve } = Promise.withResolvers<void>()
  return { opened: promise, open: () => resolve() }
}
