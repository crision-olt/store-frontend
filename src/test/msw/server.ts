import type { RequestHandler } from 'msw'
import { setupServer } from 'msw/node'

/**
 * Starts an MSW server for the current Vitest file and wires its lifecycle:
 * listen before all tests, reset handlers between tests, close at the end.
 * Unhandled requests fail the test so missing mocks surface immediately.
 *
 * Usage: `const server = setupMswServer(...handlers)`, then `server.use(...)`
 * inside a test for per-test overrides.
 */
export function setupMswServer(...handlers: RequestHandler[]) {
  const server = setupServer(...handlers)
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterEach(() => server.resetHandlers())
  afterAll(() => server.close())
  return server
}
