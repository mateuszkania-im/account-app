import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest'

import { clearCookies, requests, server } from './backend'

const unhandled: string[] = []

beforeAll(() =>
  server.listen({
    onUnhandledFrame({ frame, defaults }) {
      unhandled.push(frame.protocol)
      defaults.error()
    },
  }),
)

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
  window.scrollTo = () => {}
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function close() {
    this.open = false
  }
  vi.spyOn(console, 'error')
  vi.spyOn(console, 'warn')
})

afterEach(() => {
  cleanup()
  const strayRequests = unhandled.splice(0)
  const logged = [vi.mocked(console.error), vi.mocked(console.warn)].flatMap(
    ({ mock }) => mock.calls,
  )
  server.resetHandlers()
  requests.length = 0
  vi.restoreAllMocks()
  clearCookies()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  expect(strayRequests).toEqual([])
  expect(logged).toEqual([])
})

afterAll(() => server.close())
