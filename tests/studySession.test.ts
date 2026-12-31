import { describe, expect, it } from 'vitest'
import { loadSession, saveSession, SESSION_TTL_MS, type SessionStore } from '../app/lib/studySession'

function mem(): SessionStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}
const byId: Record<string, { id: string } | undefined> = { a: { id: 'a' }, b: { id: 'b' }, c: { id: 'c' }, d: { id: 'd' } }

describe('studySession', () => {
  it('restaura orden y posición', () => {
    const s = mem()
    saveSession(s, 'k', ['c', 'a', 'd', 'b'], 2, 1000)
    const r = loadSession(s, 'k', byId, 2000)
    expect(r?.pool.map((q) => q.id)).toEqual(['c', 'a', 'd', 'b'])
    expect(r?.index).toBe(2)
  })
  it('quita preguntas retiradas y ajusta la posición', () => {
    const s = mem()
    saveSession(s, 'k', ['a', 'x', 'b', 'c'], 3, 1000)
    const r = loadSession(s, 'k', byId, 2000)
    expect(r?.pool.map((q) => q.id)).toEqual(['a', 'b', 'c'])
    expect(r?.pool[r.index]?.id).toBe('c')
  })
  it('ignora sesiones caducadas, terminadas o corruptas', () => {
    const s = mem()
    saveSession(s, 'k', ['a', 'b'], 0, 0)
    expect(loadSession(s, 'k', byId, SESSION_TTL_MS + 1)).toBeNull()
    saveSession(s, 'k', ['a', 'b'], 2, 0)
    expect(loadSession(s, 'k', byId, 10)).toBeNull()
    s.setItem('k', '{no json')
    expect(loadSession(s, 'k', byId, 10)).toBeNull()
    expect(loadSession(null, 'k', byId, 10)).toBeNull()
  })
})
