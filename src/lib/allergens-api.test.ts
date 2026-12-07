import { listAllergens } from './allergens-api'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('allergens API', () => {
  it('requests the allergens catalog from the auth service with cookies', async () => {
    vi.stubEnv('VITE_AUTH_SERVICE_URL', 'https://auth.example.test')
    const fetch = vi.fn().mockResolvedValue(Response.json([]))
    vi.stubGlobal('fetch', fetch)

    await expect(listAllergens(new AbortController().signal)).resolves.toEqual([])
    expect(fetch).toHaveBeenCalledWith(
      'https://auth.example.test/allergens',
      expect.objectContaining({ credentials: 'include' }),
    )
  })
})
