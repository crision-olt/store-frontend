import { loadZoneMap, saveZoneMap } from '@/lib/zone-maps-api'

beforeEach(() => vi.stubEnv('VITE_AUTH_SERVICE_URL', 'https://service.example.test'))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('loads legacy maps and transports configured dimensions on save', async () => {
  const configured = { version: 1, width: 3000, height: 1800, items: [] }
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ version: 0, items: [] })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...configured, version: 2 })))
  vi.stubGlobal('fetch', fetchMock)
  expect(await loadZoneMap(1, new AbortController().signal)).toEqual({ version: 0, items: [] })
  expect(await saveZoneMap(1, configured)).toEqual({ ...configured, version: 2 })
  expect(fetchMock.mock.calls[1][1]).toMatchObject({
    method: 'PUT',
    credentials: 'include',
    body: JSON.stringify(configured),
  })
})

test('rejects invalid or incomplete map dimension responses instead of using defaults', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  for (const size of [
    { width: 3000 },
    { width: 319, height: 1800 },
    { width: 3000, height: 10001 },
  ]) {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ version: 1, items: [], ...size })),
    )
    await expect(loadZoneMap(1, new AbortController().signal)).rejects.toThrow()
  }
})
