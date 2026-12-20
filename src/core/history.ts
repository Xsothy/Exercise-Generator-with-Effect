import { Array, Option, Schema } from 'effect'

export const STORAGE_KEY = 'math-exercise-generator:history:v1'
export const MAX_SESSIONS = 100

export const SessionRecord = Schema.Struct({
  id: Schema.String,
  topicId: Schema.String,
  topicTitle: Schema.String,
  level: Schema.Number,
  seed: Schema.String,
  correct: Schema.Number,
  total: Schema.Number,
  completedAt: Schema.Number,
  dateKey: Schema.String,
})

export type SessionRecord = typeof SessionRecord.Type

export const HistoryState = Schema.Struct({
  version: Schema.Literal(1),
  sessions: Schema.Array(SessionRecord),
})

export type HistoryState = typeof HistoryState.Type

export type HistorySummary = Readonly<{
  totalSessions: number
  currentStreakDays: number
  longestStreakDays: number
  bestScoreByTopic: Readonly<Record<string, number>>
  attemptsByTopic: Readonly<Record<string, number>>
  recentSessions: ReadonlyArray<SessionRecord>
  lastSession: Option.Option<SessionRecord>
}>

export const emptyHistory: HistoryState = {
  version: 1,
  sessions: [],
}

/** Formats a timestamp as a local calendar date key `YYYY-MM-DD`. */
export const localDateKey = (timestampMs: number): string => {
  const date = new Date(timestampMs)
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const parseDateKeyUtcNoon = (dateKey: string): Option.Option<number> => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) {
    return Option.none()
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return Option.none()
  }
  return Option.some(Date.UTC(year, month - 1, day, 12, 0, 0))
}

const formatUtcDateKey = (utcMs: number): string => {
  const date = new Date(utcMs)
  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000

/** Returns the previous calendar date key (`YYYY-MM-DD`). */
export const previousDateKey = (dateKey: string): string =>
  Option.match(parseDateKeyUtcNoon(dateKey), {
    onNone: () => dateKey,
    onSome: utcMs => formatUtcDateKey(utcMs - ONE_DAY_MS),
  })

/** Percentage score (0..100) rounded to the nearest integer. */
export const scorePercent = (correct: number, total: number): number =>
  total > 0 ? Math.round((correct / total) * 100) : 0

const isSameSession = (a: SessionRecord, b: SessionRecord): boolean =>
  a.topicId === b.topicId &&
  a.level === b.level &&
  a.seed === b.seed &&
  a.correct === b.correct &&
  a.total === b.total

/** Records a completed practice session, deduplicating identical checks and capping history size. */
export const recordSession = (
  history: HistoryState,
  session: SessionRecord,
): HistoryState => {
  if (session.total <= 0) {
    return history
  }
  if (Array.some(history.sessions, existing => isSameSession(existing, session))) {
    return history
  }
  const nextSessions = [session, ...history.sessions].slice(0, MAX_SESSIONS)
  return {
    version: 1,
    sessions: nextSessions,
  }
}

const decodeHistoryOption = Schema.decodeUnknownOption(HistoryState)

/** Encodes history state into JSON for local storage. */
export const encodeHistory = (history: HistoryState): string =>
  JSON.stringify(history)

/** Decodes history state from JSON, falling back cleanly to empty history on invalid input. */
export const decodeHistory = (raw: string): HistoryState => {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Option.getOrElse(decodeHistoryOption(parsed), () => emptyHistory)
  } catch {
    return emptyHistory
  }
}

const computeStreaks = (
  sessions: ReadonlyArray<SessionRecord>,
  todayKey: string,
): Readonly<{ currentStreakDays: number; longestStreakDays: number }> => {
  const uniqueDates = new Set(sessions.map(session => session.dateKey))
  if (uniqueDates.size === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0 }
  }

  // Current streak: count backwards from today, or from yesterday if today has no session yet.
  let currentStreakDays = 0
  let cursor = uniqueDates.has(todayKey)
    ? todayKey
    : uniqueDates.has(previousDateKey(todayKey))
      ? previousDateKey(todayKey)
      : ''

  while (cursor !== '' && uniqueDates.has(cursor)) {
    currentStreakDays += 1
    const prev = previousDateKey(cursor)
    if (prev === cursor) {
      break
    }
    cursor = prev
  }

  // Longest streak across all recorded calendar dates.
  const sortedDates = [...uniqueDates].sort()
  let longestStreakDays = 0
  let runLength = 0
  let previousKey = ''

  for (const key of sortedDates) {
    if (previousKey !== '' && previousDateKey(key) === previousKey) {
      runLength += 1
    } else {
      runLength = 1
    }
    if (runLength > longestStreakDays) {
      longestStreakDays = runLength
    }
    previousKey = key
  }

  return { currentStreakDays, longestStreakDays }
}

/** Summarizes recorded sessions into streaks, per-topic best percentages, and recent replays. */
export const summarizeHistory = (
  history: HistoryState,
  todayKey: string,
): HistorySummary => {
  const { currentStreakDays, longestStreakDays } = computeStreaks(
    history.sessions,
    todayKey,
  )

  const bestScoreByTopic: Record<string, number> = {}
  const attemptsByTopic: Record<string, number> = {}

  for (const session of history.sessions) {
    const percent = scorePercent(session.correct, session.total)
    const previousBest = bestScoreByTopic[session.topicId]
    if (previousBest === undefined || percent > previousBest) {
      bestScoreByTopic[session.topicId] = percent
    }
    attemptsByTopic[session.topicId] =
      (attemptsByTopic[session.topicId] ?? 0) + 1
  }

  const recentSessions = history.sessions.slice(0, 5)
  const lastSession = Array.head(history.sessions)

  return {
    totalSessions: history.sessions.length,
    currentStreakDays,
    longestStreakDays,
    bestScoreByTopic,
    attemptsByTopic,
    recentSessions,
    lastSession,
  }
}

export const emptySummary: HistorySummary = summarizeHistory(emptyHistory, '')

/** Loads history from browser localStorage, falling back safely if unavailable or corrupt. */
export const loadHistoryFromStorage = (): HistoryState => {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return emptyHistory
    }
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) {
      return emptyHistory
    }
    return decodeHistory(raw)
  } catch {
    return emptyHistory
  }
}

/** Saves history to browser localStorage, ignoring quota or privacy-mode errors. */
export const saveHistoryToStorage = (history: HistoryState): void => {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return
    }
    window.localStorage.setItem(STORAGE_KEY, encodeHistory(history))
  } catch {
    // Ignore storage errors (private browsing, quota exceeded, SSR).
  }
}

/** Removes saved history from browser localStorage. */
export const clearHistoryFromStorage = (): void => {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return
    }
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}
