import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  extractRateLimitEvent,
  findLatestRateLimit,
  normalizeRateLimit,
  resolveCodexHome,
  toChatGptPlan,
} from '../lib/chatgpt-quota.mjs'

const RESET_PRIMARY = 1798818525
const RESET_SECONDARY = 1799374920

function eventLine(timestamp, { primaryUsed = 31, secondaryUsed = 12 } = {}) {
  return JSON.stringify({
    timestamp,
    ordinal: 1,
    type: 'event_msg',
    payload: {
      type: 'token_count',
      info: { total_token_usage: { total_tokens: 135 } },
      rate_limits: {
        limit_id: 'codex',
        limit_name: null,
        primary: { used_percent: primaryUsed, window_minutes: 300, resets_at: RESET_PRIMARY },
        secondary: { used_percent: secondaryUsed, window_minutes: 10080, resets_at: RESET_SECONDARY },
        credits: { has_credits: false, unlimited: false, balance: '0' },
        plan_type: null,
        rate_limit_reached_type: null,
      },
    },
  })
}

async function withTempCodex(fn) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-whale-chatgpt-'))
  try {
    return await fn(root)
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
}

test('local Codex reader extracts only quota fields', () => {
  const event = extractRateLimitEvent(eventLine('2027-01-01T13:16:54.035Z', { primaryUsed: 100, secondaryUsed: 31 }))
  assert.equal(event.capturedAtMs, Date.parse('2027-01-01T13:16:54.035Z'))
  assert.equal(event.snapshot.windows[0].usedPercent, 100)
  assert.equal(event.snapshot.windows[1].usedPercent, 31)
  assert.equal(event.snapshot.credits, null)
  assert.equal(normalizeRateLimit({ primary: null, secondary: null }), null)
  assert.equal(resolveCodexHome({ CODEX_HOME: 'D:\\codex' }, 'C:\\Users\\demo'), path.resolve('D:\\codex'))
})

test('reader finds the newest snapshot across session files and inside a large file', async () => {
  await withTempCodex(async (codexHome) => {
    const day = path.join(codexHome, 'sessions', '2027', '01', '01')
    await fs.mkdir(day, { recursive: true })
    await fs.writeFile(path.join(day, 'a.jsonl'),
      eventLine('2027-01-01T13:00:00.000Z', { primaryUsed: 10, secondaryUsed: 5 }) + '\n', 'utf8')
    const filler = JSON.stringify({ type: 'response_item', payload: { text: 'x'.repeat(50000) } })
    const block = [
      eventLine('2027-01-01T10:00:00.000Z', { primaryUsed: 20, secondaryUsed: 8 }),
      ...Array.from({ length: 24 }, () => filler),
      eventLine('2027-01-01T13:16:54.035Z', { primaryUsed: 100, secondaryUsed: 31 }),
    ].join('\n') + '\n'
    await fs.writeFile(path.join(day, 'b.jsonl'), block, 'utf8')
    const result = await findLatestRateLimit({
      codexHome,
      now: Date.parse('2027-01-01T13:32:00.000Z'),
      tailBytes: 32 * 1024,
    })
    assert.equal(result.ok, true)
    assert.equal(result.capturedAt, '2027-01-01T13:16:54.035Z')
    assert.equal(result.windows[0].usedPercent, 100)
    assert.equal(result.windows[1].usedPercent, 31)
    assert.equal(Object.hasOwn(result, 'info'), false)
  })
})

test('missing Codex data becomes a readable quota plan error', async () => {
  await withTempCodex(async (codexHome) => {
    const result = await findLatestRateLimit({ codexHome })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'NO_CODEX_SESSIONS')
    const plan = toChatGptPlan(result)
    assert.equal(plan.ok, false)
    assert.equal(plan.code, 'NO_CODEX_SESSIONS')
    assert.match(plan.error, /Codex/)
  })
})

test('plan adapter exposes 5-hour and weekly windows for the original widget UI', () => {
  const now = Date.parse('2027-01-01T13:32:00.000Z')
  const plan = toChatGptPlan({
    ok: true,
    capturedAt: '2027-01-01T13:16:54.035Z',
    windows: [
      { id: 'primary', usedPercent: 100, windowMinutes: 300, resetAt: '2027-01-01T15:48:45.000Z' },
      { id: 'secondary', usedPercent: 31, windowMinutes: 10080, resetAt: '2027-01-08T02:22:00.000Z' },
    ],
  }, { now })
  assert.equal(plan.ok, true)
  assert.equal(plan.usedPct, 100)
  assert.equal(plan.remainPct, 0)
  assert.equal(plan.weeklyUsedPct, 31)
  assert.equal(plan.resetAt, '2027-01-01T15:48:45.000Z')
  assert.deepEqual(plan.windows, [
    { key: 'rolling', label: '5h', usedPct: 100, resetAt: '2027-01-01T15:48:45.000Z', expired: false },
    { key: 'weekly', label: '周', usedPct: 31, resetAt: '2027-01-08T02:22:00.000Z', expired: false },
  ])
})

test('expired windows stop showing stale percentages', () => {
  const now = Date.parse('2027-01-01T16:00:00.000Z')
  const plan = toChatGptPlan({
    ok: true,
    capturedAt: '2027-01-01T13:16:54.035Z',
    windows: [
      { id: 'primary', usedPercent: 100, windowMinutes: 300, resetAt: '2027-01-01T15:48:45.000Z' },
      { id: 'secondary', usedPercent: 31, windowMinutes: 10080, resetAt: '2027-01-08T02:22:00.000Z' },
    ],
  }, { now })
  assert.equal(plan.ok, true)
  assert.equal(plan.windows[0].usedPct, 0)
  assert.equal(plan.windows[0].resetAt, null)
  assert.equal(plan.windows[0].expired, true)
  assert.equal(plan.windows[1].usedPct, 31)
  assert.equal(plan.windows[1].resetAt, '2027-01-08T02:22:00.000Z')
  assert.equal(plan.windows[1].expired, false)
  assert.equal(plan.usedPct, 0)
  assert.equal(plan.remainPct, 100)
})

test('manifest, client registration and locale metadata are namespaced for DSH', async () => {
  const manifest = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.name, 'dsh-whale-widget-chatgpt')
  assert.equal(manifest.version, '0.5.1-chatgpt.9')
  assert.equal(manifest.private, true)
  assert.equal(manifest.exports['./client'], './assets/whale-client.js')
  assert.equal(manifest.engines.dsh, '^0.4.0-rc.2')
  assert.equal(manifest.dsh.client.immediately, true)
  assert.ok(manifest.files.includes('tests'))

  const clientEntry = await fs.readFile(new URL('../assets/whale-client.js', import.meta.url), 'utf8')
  assert.ok(clientEntry.includes("id: 'dsh-whale-widget-chatgpt'"))
  assert.ok(clientEntry.includes("name: 'dsh-whale-widget-chatgpt'"))
  assert.ok(clientEntry.includes("new URL('dsh-whale/', document.baseURI)"))
  assert.ok(clientEntry.includes(`widget.js?v=${manifest.version}`))
  assert.ok(clientEntry.includes(`asset/whale-mods.js?v=${manifest.version}`))

  const hostEntry = await fs.readFile(new URL('../lib/index.js', import.meta.url), 'utf8')
  assert.ok(hostEntry.includes(`const BUILD_VERSION = '${manifest.version}'`))

  const patch = await fs.readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.ok(patch.includes('id: dsh-whale-widget-chatgpt'))
  assert.ok(patch.includes('name: dsh-whale-widget-chatgpt'))

  for (const language of ['zh', 'en']) {
    const locale = JSON.parse(await fs.readFile(new URL(`../locale/${language}.json`, import.meta.url), 'utf8'))
    assert.match(locale.meta.title, /ChatGPT/)
    assert.match(locale.meta.description, /Codex/)
  }
})

test('client remounts the shared kernel if another package unmounts it', async () => {
  const js = await fs.readFile(new URL('../assets/whale-client.js', import.meta.url), 'utf8')
  assert.ok(js.includes('function watchKernel()'))
  assert.ok(js.includes('function mountKernel()'))
  assert.ok(js.includes("typeof kernel.isMounted !== 'function'"))
  assert.ok(js.includes('if (!mounted) mountKernel()'))
  assert.ok(js.includes('healTimer = window.setInterval('))
  assert.ok(js.includes('window.clearInterval(healTimer)'))
  assert.ok(js.includes('}, 1000)'))
})

test('the original UI is retained while its main data defaults to ChatGPT limits', async () => {
  const js = await fs.readFile(new URL('../assets/whale-widget.js', import.meta.url), 'utf8')
  const host = await fs.readFile(new URL('../lib/index.js', import.meta.url), 'utf8')

  // The complete original interaction engine is still present.
  for (const marker of ['function whaleClick()', 'function dshwKernelMount(', 'function bubbleRowsTo(', 'function buildUsageSettingsArea()', 'dshWhaleWidget', 'whale-mods.js']) {
    assert.ok(js.includes(marker) || host.includes(marker), `missing original marker: ${marker}`)
  }

  // First-click bubble is subscription quota, not the DeepSeek wallet.
  const start = js.indexOf('var BUBBLE_DEFAULT_ITEMS = [')
  const end = js.indexOf('function bubbleDefaultSecondModules()', start)
  assert.ok(start > 0 && end > start)
  const defaults = js.slice(start, end)
  assert.ok(defaults.includes('"text": "ChatGPT 限额"'))
  assert.ok(defaults.includes('"modelId": "chatgpt"'))
  assert.ok(defaults.includes('"windowKey": "rolling"'))
  assert.ok(defaults.includes('"windowKey": "weekly"'))
  assert.ok(defaults.includes('"tpl": "剩 {plan_left}"'))
  assert.ok(defaults.includes('"view": "bar"'))
  assert.ok(defaults.includes('"fill": "remaining"'))
  assert.equal(defaults.includes('DeepSeek'), false)
  assert.equal(defaults.includes('"type": "balance"'), false)
  assert.ok(js.includes("var fillRemaining = m.fill === 'remaining'"))
  assert.ok(js.includes("fillRemaining ? '额度剩余' : '额度已用'"))
  assert.ok(defaults.includes('"tpl": "5h 窗口 · {plan_reset_long}"'))
  assert.ok(js.includes("plan_reset_long:resetLong"))
  assert.ok(js.includes("reset + ' 后重置'"))

  // DeepSeek wallet polling and peak-price ticks are off; task-end reminders stay on GPT data.
  assert.ok(js.includes("ChatGPT/Codex edition: do not fetch or display the DeepSeek wallet"))
  assert.ok(js.includes("Peak/off-peak pricing is a DeepSeek feature"))
  assert.ok(js.includes("function bubbleChatGptTaskEndMods()"))
  assert.ok(js.includes("title = '任务结束 · ChatGPT 限额'"))
  assert.ok(js.includes("body = chatGptTaskNoticeText()"))
  assert.ok(js.includes("if (item.kind === 'cost') item.mods = bubbleChatGptTaskEndMods()"))
  assert.ok(js.includes("mods: bubbleChatGptTaskEndMods()"))
  assert.ok(js.includes("if (!bubbleOn || !turnCostOn) return"))
  assert.ok(js.includes("expired:row.expired === true"))
  assert.ok(js.includes("if (w.expired) return '已重置 · 待刷新'"))
  assert.ok(js.includes("menuHeadTitle.textContent = '小鲸鱼 ChatGPT 限额'"))
  assert.ok(js.includes("ChatGPT 版说明：DeepSeek 每轮费用、峰谷提示与校时已停用；任务结束提醒改为 ChatGPT 限额摘要"))
  assert.ok(js.includes("tcEnt.row.title = '任务结束提醒：显示 ChatGPT 限额摘要（气泡与系统通知）'"))
  assert.ok(js.includes("if (tcBub && tcBub.parentNode) tcBub.parentNode.style.display = 'none'"))
  assert.ok(js.includes("tcSoundRow.firstChild.textContent = '任务结束音量'"))
  assert.ok(js.includes("ptEnt.row.style.display = 'none'"))
  assert.ok(js.includes("addRow.style.display = 'none'"))
  assert.equal(js.includes("{ key: 'balance', label: '总余额(充值金额+赠金)'"), false)
  assert.equal(js.includes("{key:'token',label:'token以及用量'"), false)
  assert.ok(js.includes("menuBtnHide = false"))

  // Permission / question / approval wait prompts remain on the original path.
  for (const marker of ['function pollWaitState()', 'function showWaitBubble(', "WAIT_URL = dshwUrl('wait.json')", 'pollWaitState()']) {
    assert.ok(js.includes(marker), `missing retained wait prompt marker: ${marker}`)
  }

  // Host uses the local Codex snapshot through the existing subscription UI.
  assert.ok(host.includes("findLatestRateLimit as findLatestChatGptLimit"))
  assert.ok(host.includes("const CHATGPT_MODEL_ID = 'chatgpt'"))
  assert.ok(host.includes("const CHATGPT_PROVIDER = 'chatgpt_codex'"))
  assert.ok(host.includes('return [chatGptLocalModel()]'))
  assert.ok(host.includes("Object.keys(API_TEMPLATES).filter((k) => k === CHATGPT_PROVIDER)"))
  assert.ok(host.includes('entry.plan = toChatGptPlan'))
  assert.ok(host.includes("const DATA_DIR = path.join(DSH_HOME, 'whale-widget')"))
  assert.equal(host.includes('entry.plan = await fetchModelQuota(m)') && host.includes("m.provider === CHATGPT_PROVIDER"), true)

  const supervisor = await fs.readFile(new URL('../lib/desktop/supervisor.mjs', import.meta.url), 'utf8')
  assert.equal(js.includes('CUA_VERIFY_TEMP'), false)
  assert.equal(supervisor.includes('CUA_VERIFY_TEMP'), false)
  assert.ok(supervisor.includes("if (saved.mode==='desktop' && position) mode='desktop'"))
})
