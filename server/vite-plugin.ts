import type { IncomingMessage, ServerResponse } from 'node:http'

import type { Connect, Plugin } from 'vite'

import { handle } from './session-proxy.ts'

const PATHS = ['/graphql', '/logout']
const MAX_BODY = 10_000

export function sessionProxy(endpoint: string): Plugin {
  const install = ({ middlewares }: { middlewares: Connect.Server }) => {
    middlewares.use((request, response, next) => {
      if (!PATHS.includes(request.url ?? '')) return next()
      answer(request, response, endpoint).catch((error: unknown) => {
        if (!response.destroyed) next(error)
      })
    })
  }
  return { name: 'session-proxy', configureServer: install, configurePreviewServer: install }
}

async function answer(request: IncomingMessage, response: ServerResponse, endpoint: string) {
  let body = ''
  for await (const chunk of request.setEncoding('utf8')) {
    body += String(chunk)
    if (body.length > MAX_BODY) {
      response.writeHead(413, { connection: 'close' }).end()
      return
    }
  }
  const { method = 'GET', url = '/', headers } = request
  const result = await handle(
    new Request(`http://${headers.host}${url}`, {
      method,
      headers: {
        origin: headers.origin ?? '',
        cookie: headers.cookie ?? '',
        'content-type': headers['content-type'] ?? '',
      },
      ...(method === 'POST' ? { body } : {}),
    }),
    endpoint,
  )
  for (const [name, value] of result.headers) response.appendHeader(name, value)
  response.writeHead(result.status).end(await result.text())
}
