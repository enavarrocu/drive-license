/**
 * Séance d'étude en cours (ordre des questions + position), pour la retrouver après un
 * rafraîchissement de la page. Ce n'est PAS le progrès de l'utilisateur (il est en BD, via
 * l'API, à chaque réponse) : seulement l'état de l'écran, par onglet (sessionStorage), qui
 * expire au bout de quelques heures.
 */

export interface SessionStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface Saved {
  v: 1
  ids: string[]
  index: number
  at: number
}

/** Au-delà, on repart d'une séance neuve (les échéances de révision ont changé). */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000

export function sessionKey(userId: string | number, mode: string): string {
  return `permis:study:${userId}:${mode}`
}

export function saveSession(store: SessionStore | null, key: string, ids: string[], index: number, now = Date.now()): void {
  if (!store) return
  try {
    store.setItem(key, JSON.stringify({ v: 1, ids, index, at: now } satisfies Saved))
  } catch {
    // stockage plein ou bloqué : on perd seulement la reprise après rafraîchissement
  }
}

/**
 * Séance sauvegardée, avec seulement les questions qui existent encore (une question retirée
 * du banc disparaît ; une question corrigée garde son id et s'affiche dans sa nouvelle version).
 * `null` s'il n'y a rien d'utilisable.
 */
export function loadSession<T extends { id: string }>(store: SessionStore | null, key: string, byId: Record<string, T | undefined>, now = Date.now()): { pool: T[]; index: number } | null {
  if (!store) return null
  let raw: string | null = null
  try {
    raw = store.getItem(key)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<Saved>
    if (s.v !== 1 || !Array.isArray(s.ids) || typeof s.index !== 'number' || typeof s.at !== 'number') return null
    if (now - s.at > SESSION_TTL_MS || now < s.at) return null
    // position recalculée sur la liste filtrée : on compte les questions encore présentes avant l'index
    const kept: T[] = []
    let index = 0
    s.ids.forEach((id, i) => {
      const q = byId[id]
      if (!q) return
      if (i < s.index!) index++
      kept.push(q)
    })
    if (!kept.length || index >= kept.length) return null
    return { pool: kept, index }
  } catch {
    return null
  }
}

export function clearSession(store: SessionStore | null, key: string): void {
  try {
    store?.removeItem(key)
  } catch {
    // rien
  }
}
