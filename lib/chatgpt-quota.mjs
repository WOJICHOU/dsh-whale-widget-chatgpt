import { promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

const DEFAULT_MAX_FILES = 12
const DEFAULT_TAIL_BYTES = 1024 * 1024
const MAX_SESSION_DEPTH = 5

/**
 * Resolve the directory that holds Codex's local state.
 * The plugin only reads the sessions/ subtree under this directory.
 */
export function resolveCodexHome(env = process.env, home = homedir()) {
  const configured = typeof env.CODEX_HOME === 'string' ? env.CODEX_HOME.trim() : ''
  return path.resolve(configured || path.join(home, '.codex'))
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text.slice(0, maxLength) : null
}

function normalizeWindow(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const usedPercent = Number(raw.used_percent)
  if (!Number.isFinite(usedPercent)) return null
  const minutes = Number(raw.window_minutes)
  const resetRaw = Number(raw.resets_at)
  let resetAtMs = null
  if (Number.isFinite(resetRaw) && resetRaw > 0) {
    resetAtMs = resetRaw > 1e12 ? resetRaw : resetRaw * 1000
  }
  return {
    usedPercent: Math.min(100, Math.max(0, usedPercent)),
    windowMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
    resetAtMs,
  }
}

/**
 * Convert one rate_limits payload into the small set of fields this widget
 * displays. Token usage, prompts, account identifiers and credentials are
 * deliberately not part of the result.
 */
export function normalizeRateLimit(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const primary = normalizeWindow(raw.primary)
  const secondary = normalizeWindow(raw.secondary)
  if (!primary && !secondary) return null

  let credits = null
  if (raw.credits && typeof raw.credits === 'object' && !Array.isArray(raw.credits)) {
    const hasCredits = raw.credits.has_credits === true
    const unlimited = raw.credits.unlimited === true
    const balanceRaw = raw.credits.balance
    const balance = typeof balanceRaw === 'string' || typeof balanceRaw === 'number'
      ? String(balanceRaw).trim().slice(0, 40)
      : null
    if (hasCredits || unlimited) {
      credits = { hasCredits, unlimited, balance: balance || null }
    }
  }

  return {
    limitId: cleanText(raw.limit_id, 32) || 'codex',
    limitName: cleanText(raw.limit_name, 64),
    planType: cleanText(raw.plan_type, 32),
    reachedType: cleanText(raw.rate_limit_reached_type, 32),
    windows: [
      primary ? { id: 'primary', ...primary } : null,
      secondary ? { id: 'secondary', ...secondary } : null,
    ].filter(Boolean),
    credits,
  }
}

/**
 * Read one rollout JSONL line. Only Codex token_count events carrying
 * rate_limits can contribute a quota snapshot.
 */
export function extractRateLimitEvent(line) {
  if (typeof line !== 'string' || !line.includes('"rate_limits"') || !line.includes('"token_count"')) {
    return null
  }
  let event
  try {
    event = JSON.parse(line)
  } catch {
    return null
  }
  if (!event || event.type !== 'event_msg') return null
  const payload = event.payload
  if (!payload || payload.type !== 'token_count') return null
  const snapshot = normalizeRateLimit(payload.rate_limits)
  if (!snapshot) return null
  const timestampMs = Date.parse(event.timestamp)
  return {
    capturedAtMs: Number.isFinite(timestampMs) ? timestampMs : null,
    snapshot,
  }
}

async function listSessionFiles(fsImpl, sessionsDir, limit) {
  const found = []

  async function walk(dir, depth) {
    if (depth > MAX_SESSION_DEPTH) return
    let entries
    try {
      entries = await fsImpl.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(fullPath, depth + 1)
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        try {
          const info = await fsImpl.stat(fullPath)
          if (info.isFile() && info.size > 0) {
            found.push({ path: fullPath, size: info.size, mtimeMs: info.mtimeMs })
          }
        } catch {
          // A session may rotate while we list it. Skip that file this time.
        }
      }
    }
  }

  await walk(sessionsDir, 0)
  found.sort((a, b) => (b.mtimeMs - a.mtimeMs) || b.path.localeCompare(a.path))
  return found.slice(0, limit)
}

async function readTail(fsImpl, filePath, size, tailBytes) {
  const length = Math.min(size, tailBytes)
  if (length <= 0) return ''
  const buffer = Buffer.allocUnsafe(length)
  const handle = await fsImpl.open(filePath, 'r')
  try {
    const { bytesRead } = await handle.read(buffer, 0, length, size - length)
    let text = buffer.subarray(0, bytesRead).toString('utf8')
    if (size > bytesRead) {
      // The first line may be cut in the middle. Drop it before parsing.
      const newline = text.indexOf('\n')
      text = newline >= 0 ? text.slice(newline + 1) : ''
    }
    return text
  } finally {
    await handle.close()
  }
}

/**
 * Find the newest rate_limits snapshot without loading whole rollout files:
 * inspect only the tail of the most recently modified session files.
 */
export async function findLatestRateLimit({
  codexHome,
  now = Date.now(),
  maxFiles = DEFAULT_MAX_FILES,
  tailBytes = DEFAULT_TAIL_BYTES,
  fsImpl = fs,
} = {}) {
  const home = codexHome || resolveCodexHome()
  const sessionsDir = path.join(home, 'sessions')

  let dirInfo
  try {
    dirInfo = await fsImpl.stat(sessionsDir)
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        ok: false,
        code: 'NO_CODEX_SESSIONS',
        message: 'No Codex sessions directory was found.',
      }
    }
    throw error
  }
  if (!dirInfo.isDirectory()) {
    return {
      ok: false,
      code: 'NO_CODEX_SESSIONS',
      message: 'The Codex sessions path is not a directory.',
    }
  }

  const files = await listSessionFiles(fsImpl, sessionsDir, Math.max(1, maxFiles))
  let best = null

  for (const file of files) {
    let text
    try {
      text = await readTail(fsImpl, file.path, file.size, tailBytes)
    } catch {
      continue
    }
    if (!text) continue
    const lines = text.split(/\r?\n/)
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const event = extractRateLimitEvent(lines[index])
      if (!event) continue
      const capturedAtMs = event.capturedAtMs ?? file.mtimeMs
      if (
        !best
        || capturedAtMs > best.capturedAtMs
        || (capturedAtMs === best.capturedAtMs && file.mtimeMs > best.fileMtimeMs)
      ) {
        best = {
          capturedAtMs,
          fileMtimeMs: file.mtimeMs,
          snapshot: event.snapshot,
        }
      }
      // The newest usable snapshot in this file was found by walking backwards.
      break
    }
  }

  if (!best) {
    return {
      ok: false,
      code: 'NO_RATE_LIMIT_DATA',
      message: 'No Codex rate limit record was found in local sessions.',
    }
  }

  const windows = best.snapshot.windows.map((window) => ({
    id: window.id,
    usedPercent: window.usedPercent,
    windowMinutes: window.windowMinutes,
    resetAt: window.resetAtMs === null ? null : new Date(window.resetAtMs).toISOString(),
  }))

  return {
    ok: true,
    generatedAt: new Date(now).toISOString(),
    capturedAt: new Date(best.capturedAtMs).toISOString(),
    source: { kind: 'codex-sessions' },
    limit: {
      id: best.snapshot.limitId,
      name: best.snapshot.limitName,
      planType: best.snapshot.planType,
      reachedType: best.snapshot.reachedType,
    },
    windows,
    credits: best.snapshot.credits,
  }
}

function labelForWindow(window) {
  if (window.id === 'primary' || window.windowMinutes === 300) return { key: 'rolling', label: '5h' }
  if (window.id === 'secondary' || window.windowMinutes === 10080) return { key: 'weekly', label: '周' }
  const minutes = Number(window.windowMinutes)
  if (Number.isFinite(minutes) && minutes > 0) {
    if (minutes % 1440 === 0) return { key: String(window.id || 'window'), label: (minutes / 1440) + 'd' }
    if (minutes % 60 === 0) return { key: String(window.id || 'window'), label: (minutes / 60) + 'h' }
    return { key: String(window.id || 'window'), label: minutes + 'm' }
  }
  return { key: String(window.id || 'window'), label: '限额' }
}

/**
 * Adapt the local Codex snapshot to the same plan payload shape that the
 * original widget's vendor subscription UI already knows how to render.
 *
 * A window whose reset time has passed is reported as fresh (0% used) with no
 * reset time instead of continuing to display the stale percentage. The
 * `expired` flag lets the Client label it as waiting for Codex to refresh.
 */
export function toChatGptPlan(result, { now = Date.now() } = {}) {
  if (!result || result.ok !== true) {
    const code = (result && result.code) || 'NO_RATE_LIMIT_DATA'
    const error = code === 'NO_CODEX_SESSIONS' || code === 'NO_RATE_LIMIT_DATA'
      ? '尚无本机 Codex 限额记录，请先使用一次 Codex'
      : '读取本机 Codex 限额失败'
    return { ok: false, code, error }
  }

  const windows = []
  for (const raw of result.windows || []) {
    if (!raw) continue
    const { key, label } = labelForWindow(raw)
    const usedRaw = Number(raw.usedPercent)
    if (!Number.isFinite(usedRaw)) continue
    const resetMs = raw.resetAt ? Date.parse(raw.resetAt) : Number.NaN
    const hasReset = Number.isFinite(resetMs)
    const expired = hasReset && now >= resetMs
    const usedPct = expired ? 0 : Math.min(100, Math.max(0, usedRaw))
    windows.push({
      key,
      label,
      usedPct,
      resetAt: expired || !hasReset ? null : new Date(resetMs).toISOString(),
      expired,
    })
  }
  if (!windows.length) {
    return {
      ok: false,
      code: 'NO_RATE_LIMIT_DATA',
      error: '尚无本机 Codex 限额记录，请先使用一次 Codex',
    }
  }

  const order = { rolling: 0, weekly: 1 }
  windows.sort((a, b) => (order[a.key] ?? 9) - (order[b.key] ?? 9))
  const primary = windows.find((window) => window.key === 'rolling') || windows[0]
  const weekly = windows.find((window) => window.key === 'weekly') || null
  const remainPct = primary.usedPct === null || primary.usedPct === undefined
    ? null
    : Math.max(0, 100 - primary.usedPct)

  return {
    ok: true,
    usedPct: primary.usedPct,
    remainPct,
    resetAt: primary.resetAt,
    level: '',
    weeklyUsedPct: weekly ? weekly.usedPct : null,
    windows,
    capturedAt: result.capturedAt || null,
    source: 'codex-sessions',
  }
}
