import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')

describe('version of the app', () => {
  const versions = [...read('CHANGELOG.md').matchAll(/^- \*\*(\d+\.\d+\.\d+)\*\*/gm)].map(m => m[1])

  it('is the latest one in the changelog, in package.json and its lock file', () => {
    const lock = JSON.parse(read('package-lock.json'))
    expect(JSON.parse(read('package.json')).version).toBe(versions[0])
    expect([lock.version, lock.packages[''].version]).toEqual([versions[0], versions[0]])
  })

  it('the changelog goes from the latest to the first version, with none missing', () => {
    expect(versions.at(-1)).toBe('0.1.0')
    for (let i = 1; i < versions.length; i++) {
      const [, x, y] = versions[i].split('.').map(Number)
      expect([`0.${x}.${y + 1}`, `0.${x + 1}.0`], versions[i]).toContain(versions[i - 1])
    }
  })
})
