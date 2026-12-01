import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'

import { invalidToken, user, wrongCredentials } from './answers.ts'

const TOKEN = 'header.payload.signature'

function answer(body: string, authorization?: string): object {
  const { query, variables } = JSON.parse(body)
  if (query.includes('query User')) {
    return authorization === `Bearer ${TOKEN}` ? user('Jane', 'Doe') : invalidToken
  }
  if (variables.password !== 'correct-horse') return wrongCredentials
  return { data: { login: { jwt: TOKEN, user: { id: '1' } } } }
}

createServer((request, response) => {
  if (request.method !== 'POST') {
    response.end()
    return
  }
  response.setHeader('content-type', 'application/json')
  void text(request).then((body) =>
    response.end(JSON.stringify(answer(body, request.headers.authorization))),
  )
}).listen(4175)
