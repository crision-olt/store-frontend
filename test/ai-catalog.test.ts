import fs from 'node:fs'
import path from 'node:path'

describe('agent discovery manifests', () => {
  test('publishes ARD manifests with valid entries', () => {
    for (const manifestPath of [
      'public/.well-known/ard.json',
      'public/.well-known/ai-catalog.json',
      'public/ai-catalog.json',
    ]) {
      const manifest = JSON.parse(fs.readFileSync(path.resolve(manifestPath), 'utf8'))

      expect(manifest.specVersion).toBe('1.0')
      expect(Array.isArray(manifest.entries)).toBe(true)
      expect(manifest.entries).not.toHaveLength(0)

      for (const entry of manifest.entries) {
        expect(entry.identifier).toMatch(/^urn:air:[a-zA-Z0-9.-]+:/)
        expect(entry.displayName).toBeTruthy()
        expect(entry.type).toBeTruthy()
        expect(entry.url || entry.data).toBeTruthy()
        expect(entry.url && entry.data).toBeFalsy()
      }
    }
  })

  test('keeps robots.txt compatible with Lighthouse', () => {
    const robots = fs.readFileSync(path.resolve('public/robots.txt'), 'utf8')
    expect(robots).not.toMatch(/^Agentmap\s*:/im)
  })

  test('advertises the current ARD manifest from the document head', () => {
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8')

    expect(html).toContain('rel="ard"')
    expect(html).toContain('href="/.well-known/ard.json"')
  })
})
