import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Entry, Run, Station, Verdict } from '../types'
import {
  DEPT, EMPTY, JOB, MAIL_KIND, PHASES, STATION_NAME, VERDICTS, VIEW_H, VIEW_W, applyCall, applyVerdict, finishSub,
  goStation, isCldMode, leaveClient, logEvent, receiveMail, removeSub, setMainTool, skillKey, spawnClient, spawnSub, staffOf,
  stationOf, subTool,
} from './office'
import { actorBody, backgroundSvg, flowOf, fxOf, nameTag } from './scene'

const PANE = 'cld-office'
const TITLE = 'CLD 가상 오피스'
// Bumped with the Run shape: what an older shape stored is read as EMPTY.
const run = atom({ plugin: 'harness-office', key: 'run' } as const, EMPTY, { shape: 'run-3' })

const GLYPH: Record<Verdict, [string, string]> = {
  continue: ['●', 'success'], narrow: ['◐', 'warning'], handoff: ['→', 'suggestion'],
  block: ['■', 'error'], skip: ['○', 'subtle'],
}
const TONE: Record<Verdict, string> = { continue: 'ok', narrow: 'warn', handoff: 'info', block: 'bad', skip: '' }
const VLABEL: Record<Verdict, string> = {
  continue: '승인', narrow: '조정', handoff: '인계', block: '반려', skip: '생략',
}

function entryText(e: Entry): string {
  const who = JOB[e.skill] ?? e.skill
  const desk = `${e.phase}단계 ${DEPT[e.phase] ?? ''} ${who}`
  if (e.kind === 'verdict') return `${desk} [${VLABEL[e.verdict!]}]${e.note ? ` · ${e.note}` : ''}`
  if (e.kind === 'interrupt') return `인터럽트 · ${who} (컨텍스트 저장)`
  if (e.kind === 'retry') return '재작업 지시 → 7단계 개발팀으로 서류 반송'
  if (e.kind === 'run') return '새 작업 시작'
  if (e.kind === 'compact') return '자동 압축 실행'
  if (e.kind === 'spawn') return `외부 인력 출근 · ${e.skill}`
  if (e.kind === 'error') return `업무 차질 · ${e.skill} 실패`
  if (e.kind === 'abort') return '작업 중단 · 사용자가 멈춤'
  if (e.kind === 'prompt') return '고객 요청 접수'
  if (e.kind === 'mail') return `우편 도착 · ${e.skill}`
  if (e.kind === 'report') return `외부 인력 퇴근 · ${e.skill}${e.note === 'failed' ? ' (중단)' : ''}`
  return `${desk}에게 검토 요청`
}

const entryTone = (e: Entry) =>
  e.kind === 'error' ? 'bad' : e.kind === 'retry' || e.kind === 'interrupt' || e.kind === 'abort' ? 'warn' : e.verdict ? TONE[e.verdict]
    : e.kind === 'spawn' || e.kind === 'report' || e.kind === 'prompt' || e.kind === 'mail' ? 'info' : ''

function toolLabel(tool: string, input: Record<string, unknown>): string {
  if (tool === 'Skill') return `Skill · ${String(input.skill ?? '').split(':').pop()}`
  if (tool === 'Agent') return '위임 중'
  if (tool === 'AskUserQuestion') return '고객에게 질문 중'
  if (tool === 'ExitPlanMode') return '계획 승인 요청'
  const file = String(input.file_path ?? input.notebook_path ?? '').split(/[\\/]/).pop()
  if (file) return `${tool} · ${file}`
  if (tool === 'Bash' || tool === 'PowerShell') {
    const word = String(input.command ?? '').trim().split(/\s+/)[0]?.split(/[\\/]/).pop() ?? ''
    return word ? `${tool} · ${word.slice(0, 12)}` : tool
  }
  return tool.startsWith('mcp__') ? tool.split('__').pop() ?? tool : tool
}

function headline(r: Run, now: number) {
  const subs = r.actors.filter(a => a.kind === 'sub' && !a.isDone).length
  const general = r.station && !isCldMode(r, now)
  return {
    title: general ? `일반 근무 · ${STATION_NAME[r.station!]}` : r.phase === null ? '대기 중 · cld 작업 없음' : `${r.phase}단계 · ${PHASES[r.phase] ?? ''}${r.mode ? (r.mode === 'plan' ? ' [계획 모드]' : ' [실행 모드]') : ''}`,
    sub: `재시도 ${r.retry}회 · 서브에이전트 ${subs}명 · 컨텍스트 ${r.ctx === null ? '—' : `${r.ctx}%`}`,
    subs,
  }
}

// ---- the popup window reads ~/.claude/cld-office/state.js; module state only throttles writes ----
// Every session runs this mod and shares one popup: owner.txt holds "<session id> <ms>", the session
// it shows and when that session last did something. A person starting, resuming, opening or typing
// in a session claims it at once; cld work (a skill, a verdict, a subagent) takes it over once the
// owner has been quiet for HOLD_MS, so the popup follows the session that is actually working.
const HOLD_MS = 20000
// a run of one kind of tool for this long walks Claude to its room; mixed calls only change the bubble
const SETTLE_MS = 1500
const ASK_GRACE_MS = 900
const CLIENT_STAY_MS = 4000
let lastStation: Station | null = null
let asking: string | null = null
let waiting: string | null = null
const judged = new Set<string>()
let dir: string | null = null
let skillCalls = 0
let writing = false
let dirty = false

async function officeDir($: EngineInterface): Promise<string> {
  if (dir) return dir
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '.'
  dir = `${home.replace(/\\/g, '/')}/.claude/cld-office`
  return dir
}

async function writeState($: EngineInterface) {
  if (writing) { dirty = true; return }
  writing = true
  try {
    do {
      dirty = false
      await $.clock.sleep(120)
      const sid = await $.session.id()
      const r = await read($, run)
      await writePeer($, sid, r).catch(() => {})
      if ((await ownerOf($))?.sid !== sid) continue
      const head = headline(r, await $.clock.now())
      const payload = {
        v: await $.clock.now(),
        pv: 6, // web/office.html's PV: an open popup older than this reloads itself
        sid,
        where: `${(await $.session.cwd()).split(/[\\/]/).filter(Boolean).pop() ?? ''} · ${sid.slice(0, 8)}`,
        w: VIEW_W,
        h: VIEW_H,
        title: head.title,
        sub: head.sub,
        ctx: r.ctx,
        bg: backgroundSvg(r),
        actors: r.actors.map(a => ({ id: a.id, x: a.x, y: a.y, path: a.path, move: a.move, isDone: a.isDone, busy: !!a.tool, body: actorBody(a) })),
        fx: fxOf(r),
        flow: flowOf(r),
        log: r.log.slice(-5).reverse().map(e => ({ text: entryText(e), tone: entryTone(e) })),
      }
      await $.fs.write(`${await officeDir($)}/state.js`, `window.__office(${JSON.stringify(payload)})`)
    } while (dirty)
  } finally {
    writing = false
  }
}

// ---- other sessions: each writes peer-<sid>.js with its own Claude as a coworker; peers.json/.js list them ----
const PEER_TTL_MS = 30 * 60000
const SHIRT_OF = ['#4F8FE0', '#9B6BE0', '#2FB38A', '#E0609A', '#E0A43A', '#5BC0D8']
let listedAt = 0
let listedFor = ''

const hashOf = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

async function writePeer($: EngineInterface, sid: string, r: Run) {
  const d = await officeDir($)
  const now = await $.clock.now()
  const main = r.actors.find(a => a.kind === 'main')
  const folder = (await $.session.cwd()).split(/[\\/]/).filter(Boolean).pop() ?? sid.slice(0, 8)
  const h = hashOf(sid)
  const dx = ((h % 3) - 1) * 9 || 9 // stand beside, not on top of, the popup's own Claude
  const peer = main && {
    sid, at: now, where: `${folder} · ${sid.slice(0, 8)}`,
    x: main.x + dx, y: main.y, move: main.move, busy: !!main.tool,
    path: main.path.map(([x, y]) => [x + dx, y]),
    body: actorBody(main, { name: `☆ ${nameTag(folder)}`, shirt: SHIRT_OF[h % SHIRT_OF.length]! }),
  }
  await $.fs.write(`${d}/peer-${sid}.js`, `window.__peer(${JSON.stringify(peer ?? { sid, at: now, gone: true })})`)
  if (listedFor === sid && now - listedAt < 60000) return
  listedAt = now
  listedFor = sid
  let list: { sid: string; at: number }[] = []
  try { list = JSON.parse(await $.fs.read(`${d}/peers.json`)) } catch {}
  list = [...list.filter(p => p.sid !== sid && now - p.at < PEER_TTL_MS), { sid, at: now }]
  await $.fs.write(`${d}/peers.json`, JSON.stringify(list))
  await $.fs.write(`${d}/peers.js`, `window.__peers(${JSON.stringify(list.map(p => p.sid))})`)
}

async function ownerOf($: EngineInterface): Promise<{ sid: string; at: number } | null> {
  try {
    const [sid = '', at = ''] = (await $.fs.read(`${await officeDir($)}/owner.txt`)).trim().split(/\s+/)
    return sid ? { sid, at: Number(at) || 0 } : null
  } catch {
    return null
  }
}

async function takeOwner($: EngineInterface, sid: string) {
  await $.fs.write(`${await officeDir($)}/owner.txt`, `${sid} ${await $.clock.now()}`)
}

// Runs inside prompt.submit and session.load: a disk problem must never hold up the person.
async function claim($: EngineInterface) {
  try {
    await takeOwner($, await $.session.id())
    void writeState($).catch(() => {})
  } catch {}
}

// cld work in this session: keep the popup if it is ours, take it if its owner has gone quiet.
async function busyClaim($: EngineInterface) {
  try {
    const sid = await $.session.id()
    const owner = await ownerOf($)
    if (owner?.sid === sid || !owner || (await $.clock.now()) - owner.at > HOLD_MS) await takeOwner($, sid)
  } catch {}
}

// The run comes back with the conversation on resume, so each session shows its own office.
async function walkTo($: EngineInterface, station: Station, after: number, say?: string) {
  lastStation = station
  if (after) await $.clock.sleep(after)
  if (lastStation !== station) return
  const now = await $.clock.now()
  await change($, r => goStation(say ? setMainTool(r, say, station) : r, now, station))
}

async function change($: EngineInterface, fn: (r: Run) => Run) {
  await update($, run, fn, { lasts: 'transcript' })
  void writeState($)
}

async function refreshCtx($: EngineInterface) {
  const { context } = await $.session.usage()
  const pct = context.percent
  if (pct !== undefined) await change($, r => (r.ctx === pct ? r : { ...r, ctx: pct }))
}

async function installPage($: EngineInterface): Promise<string> {
  const d = await officeDir($)
  await $.fs.write(`${d}/office.html`, await $.fs.read(`${$.plugin.root}/web/office.html`))
  return `${d}/office.html`
}

async function openWindow($: EngineInterface): Promise<string> {
  const page = await installPage($)
  await claim($)
  const url = `file:///${encodeURI(page.replace(/^\/+/, ''))}`
  const popup = '가상 오피스 팝업 창을 열었어요. 창 크기를 자유롭게 조절할 수 있어요.'
  const tab = '기본 브라우저로 가상 오피스를 열었어요.'
  const ok = async (argv: string[]) => (await $.process.run(argv).catch(() => ({ exitCode: 1 }))).exitCode === 0
  const os = (await $.session.machine().catch(() => ({ sysname: 'Windows_NT' }))).sysname
  // an app-mode window where a Chromium browser can be started without waiting on it; else the default browser
  if (os === 'Darwin') {
    if (await ok(['open', '-na', 'Google Chrome', '--args', `--app=${url}`, '--window-size=1160,800'])) return popup
    if (await ok(['open', '-na', 'Microsoft Edge', '--args', `--app=${url}`, '--window-size=1160,800'])) return popup
    if (await ok(['open', url])) return tab
  } else if (os === 'Linux') {
    if (await ok(['xdg-open', url])) return tab
  } else {
    if (await ok(['cmd', '/c', 'start', '', 'msedge', `--app=${url}`, '--window-size=1160,800'])) return popup
    if (await ok(['cmd', '/c', 'start', '', url])) return tab
  }
  return `팝업을 열지 못했어요. 브라우저에서 직접 여세요: ${url}`
}

// The entry point: cld work done "from memory" leaves no trace the office can see, so every
// session that has the verdict tool is told to enter cld through the Skill tool and report gates.
export const ENTRY = [
  '# CLD virtual office (harness-office)',
  'When work follows cld rules (any cld-* skill, or a cld harness or orchestrator phase), including when you start it on your own without the person naming a skill, make each step visible in the office:',
  '1. Enter through the Skill tool: cld-orchestrator, or cld-harness for a full gated run. Invoke each gate skill with the Skill tool too, instead of applying cld rules from memory.',
  '2. Right after each gate decides, call mcp__harness-office__verdict with skill, verdict (continue | narrow | handoff | block | skip), a one-line note, and mode (plan | exec) at phase 0.',
  'Work that has nothing to do with cld needs none of this.',
].join('\n')

export const register: Register = on => {
  on('prompt.compose', async ($, e, next) => {
    const out = await next(e)
    if (!e.tools.includes('mcp__harness-office__verdict')) return out
    return { sections: [...out.sections, { id: 'harness-office:entry', text: ENTRY, scope: 'session' as const }] }
  })

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({ name: 'cld-office', description: 'CLD 가상 오피스 팝업 창 열기 (pane: 패널, reset: 초기화)' })
    await $.tool.register({
      name: 'verdict',
      title: 'CLD 판정 기록',
      description:
        'Record a cld harness gate verdict in the CLD virtual office pane. Call once right after each cld-* skill (gate) returns its verdict. skill: the cld skill name (e.g. cld-linter). verdict: continue | narrow | handoff | block | skip. note: one short line on why. phase: harness phase 0-12 (optional; inferred when left out). mode: plan | exec, given once at phase 0.',
      inputSchema: {
        type: 'object',
        properties: {
          skill: { type: 'string' },
          verdict: { type: 'string', enum: VERDICTS },
          note: { type: 'string' },
          phase: { type: 'integer', minimum: 0, maximum: 12 },
          mode: { type: 'string', enum: ['plan', 'exec'] },
        },
        required: ['skill', 'verdict'],
      },
      isDeferred: false,
      isReadOnly: true,
      isConcurrencySafe: true,
    })
    await installPage($)
    await claim($)
    void $.ui.open({ id: PANE, title: TITLE })
    return started
  })

  // resume, /clear, branch, rewind: a new conversation starts empty, a resumed one brings its run back
  on('session.load', async ($, e, next) => {
    const out = await next(e)
    if (out.skip === undefined) {
      if (e.id === undefined && e.messages === undefined) await change($, () => EMPTY)
      await claim($)
    }
    return out
  })

  // a value the engine restores lands here, not through change()
  on('state.set', { plugin: 'harness-office', key: 'run' }, async ($, e, next) => {
    const out = await next(e)
    void writeState($)
    return out
  })

  on('session.attach', async ($, e, next) => {
    const out = await next(e)
    await claim($)
    return out
  })

  on('prompt.submit', async ($, e, next) => {
    await claim($)
    const id = `client-${await $.clock.now()}`
    await change($, r => spawnClient(r, id)).catch(() => {})
    void walkTo($, 'ask', 0, '요청 접수').catch(() => {})
    void (async () => {
      await $.clock.sleep(CLIENT_STAY_MS)
      await change($, r => leaveClient(r, id))
      await $.clock.sleep(CLIENT_STAY_MS)
      await change($, r => removeSub(r, id))
    })().catch(() => {})
    return next(e)
  }).catch(($, e, next) => next(e))
  // a call the person has to approve: Claude waits outside the approval office with a sign.
  // In auto mode a classifier answers instead (tool.judge fires), and that is no wait.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    const id = e.tool_use_id
    if (!e.agentId && id && verdict.decision === 'ask') {
      asking = id
      void (async () => {
        await $.clock.sleep(ASK_GRACE_MS)
        if (asking !== id || judged.has(id)) return
        waiting = id
        await change($, r => setMainTool(r, '승인 대기', 'wait'))
        await walkTo($, 'wait', 0)
      })().catch(() => {})
    }
    return verdict
  }).catch(($, e, next) => next(e))
  on('tool.judge', async ($, e, next) => {
    judged.add(e.tool_use_id)
    if (judged.size > 50) judged.delete(judged.values().next().value!)
    return next(e)
  }).catch(($, e, next) => next(e))
  on('tool.run', async ($, e, next) => {
    if (e.tool_use_id === asking) asking = null
    if (!e.agentId && e.tool_use_id === waiting) {
      waiting = null
      const input = e as unknown as Record<string, unknown>
      await change($, r => setMainTool(r, toolLabel(String(e.tool), input), stationOf(String(e.tool), input) ?? null)).catch(() => {})
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'cld-office' }, async ($, e) => {
    const arg = String(e.args ?? '').trim()
    if (arg === 'reset') {
      await change($, () => EMPTY)
      return { text: '가상 오피스를 초기화했어요.' }
    }
    if (arg === 'pane') {
      await $.ui.open({ id: PANE, title: TITLE })
      return { text: '가상 오피스 패널을 열었어요.' }
    }
    return { text: await openWindow($) }
  })

  on('tool.call', { tool: 'mcp__harness-office__verdict' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    const skill = skillKey(String(input.skill ?? ''))
    const verdict = input.verdict as Verdict
    if (!skill || !VERDICTS.includes(verdict)) {
      return { result: `ignored: unknown cld skill or verdict (${String(input.skill)}, ${String(input.verdict)})` }
    }
    const phase = typeof input.phase === 'number' ? input.phase : undefined
    const mode = input.mode === 'plan' || input.mode === 'exec' ? input.mode : undefined
    await busyClaim($)
    const now = await $.clock.now()
    await change($, r => ({ ...applyVerdict(r, skill, verdict, String(input.note ?? ''), phase, mode), cldAt: now }))
    await refreshCtx($)
    return { result: 'recorded' }
  })

  on('tool.call', async ($, e, next) => {
    if (e.tool === 'mcp__harness-office__verdict') return next(e)
    const input = e as unknown as Record<string, unknown>
    const label = toolLabel(String(e.tool), input)
    const skill = e.tool === 'Skill' ? skillKey(String(input.skill ?? '')) : null
    const agentId = e.agentId
    if (skill) await busyClaim($)
    const station = agentId || skill ? null : stationOf(String(e.tool), input)
    if (agentId) await change($, r => subTool(r, agentId, label, skill))
    else if (skill) {
      const now = await $.clock.now()
      await change($, r => ({ ...applyCall(r, skill), cldAt: now }))
    } else await change($, r => setMainTool(r, label, station ?? undefined))
    if (skill && !agentId) await refreshCtx($)
    if (station) void walkTo($, station, station === 'ask' ? 0 : SETTLE_MS).catch(() => {})
    if (e.tool !== 'Skill') {
      const done = await next(e)
      if (!agentId && 'isError' in done && done.isError) await change($, r => logEvent(r, 'error', String(e.tool)))
      return done
    }
    // skill.prompt fires inside this call; it is already counted here
    skillCalls++
    try {
      return await next(e)
    } finally {
      skillCalls--
    }
  })

  // A skill entered without the Skill tool: `/cld-harness …` typed by the person, or preloaded.
  on('skill.prompt', async ($, e, next) => {
    const skill = skillCalls > 0 ? null : skillKey(e.skill)
    if (skill) {
      await busyClaim($)
      const now = await $.clock.now()
      await change($, r => ({ ...applyCall(r, skill), cldAt: now }))
      await refreshCtx($)
    }
    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const out = await next(e)
    if (out.agentId) {
      const id = out.agentId
      const label = e.description || e.subagentType
      await busyClaim($)
      await change($, r => spawnSub(r, id, label))
    }
    return out
  })

  on('agent.report', async ($, e, next) => {
    const out = await next(e)
    await change($, r => finishSub(r, e.agentId, e.status !== 'completed'))
    void $.clock.sleep(8000).then(() => change($, r => removeSub(r, e.agentId)))
    return out
  })

  on('turn.step', async function* ($, e, next) {
    const it = next(e)
    let last = ''
    while (true) {
      const step = await it.next()
      if (step.done) return step.value
      const kind = step.value.kind
      if (!e.agentId && kind !== last && (kind === 'thinking' || kind === 'text')) {
        last = kind
        void change($, r => setMainTool(r, kind === 'thinking' ? '생각 중…' : '답변 작성 중…')).catch(() => {})
      } else if (kind === 'tool') last = kind
      yield step.value
    }
  })
  // notifications and messages that reach the session land in the lobby mailbox
  on('session.receive', async ($, e, next) => {
    const done = await next(e)
    const what = e.agentId ? null : MAIL_KIND[e.origin.kind]
    if (what) {
      await change($, r => receiveMail(r, what))
      void walkTo($, 'mail', 0, '우편 확인').catch(() => {})
    }
    return done
  }).catch(($, e, next) => next(e))
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId) return done
    asking = waiting = null
    await change($, r => ({ ...r, mail: 0 }))
    await change($, r => (e.reason === 'aborted' ? logEvent(setMainTool(r, null, null), 'abort', '') : setMainTool(r, '휴식 중', 'rest')))
    await walkTo($, 'rest', 0).catch(() => {})
    await refreshCtx($)
    return done
  })

  on('session.compact', async ($, e, next) => {
    const out = await next(e)
    if (!('skip' in out)) {
      await change($, r => ({
        ...r,
        log: [...r.log, { kind: 'compact' as const, skill: 'cld-context-guard', phase: r.phase ?? 11 }].slice(-40),
      }))
    }
    return out
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const r = await read($, run)
    const head = headline(r, await $.clock.now())
    const cols = e.props.bodyColumns ?? e.viewport?.columns ?? 40
    const ctx = r.ctx
    const barW = Math.max(10, Math.min(30, cols - 22))
    const filled = ctx === null ? 0 : Math.round((Math.min(ctx, 100) / 100) * barW)
    const ctxColor = ctx === null ? 'subtle' : ctx >= 50 ? 'error' : ctx >= 40 ? 'warning' : 'success'
    const here = r.phase === null ? [] : staffOf(r.phase)
    const subs = r.actors.filter(a => a.kind === 'sub' && !a.isDone)
    const main = r.actors.find(a => a.kind === 'main')

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold wrap="truncate-end">{head.title}</Text>
          <Text wrap="truncate-end">{head.sub}</Text>
          <Text>
            <Text color={ctxColor}>{'█'.repeat(filled)}</Text>
            <Text dimColor>{'░'.repeat(barW - filled)}</Text>
            <Text dimColor> 40%저장 50%압축</Text>
          </Text>
        </Box>
        <Button key="open-window" label="가상 오피스 팝업 창 열기" onPress={async () => { $.ui.toast(await openWindow($)) }} />
        {here.length > 0 && (
          <Box flexDirection="column">
            {here.map(k => {
              const v = r.gates[`${k}@${r.phase}`]
              return (
                <Text wrap="truncate-end" color={v ? GLYPH[v][1] : undefined} dimColor={!v && r.active !== k}>
                  {r.active === k ? '▶ ' : v ? `${GLYPH[v][0]} ` : '· '}
                  {JOB[k]} <Text dimColor>{k.slice(4)}</Text>
                </Text>
              )
            })}
          </Box>
        )}
        <Box flexDirection="column">
          <Text bold>지금 일하는 사람</Text>
          <Text wrap="truncate-end">{`Claude · ${main?.tool ?? '대기'}`}</Text>
          {subs.map(a => (
            <Text wrap="truncate-end" color="suggestion">{`서브에이전트 ${a.label} · ${a.tool ?? '대기'}`}</Text>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text bold>최근 기록</Text>
          {r.log.length === 0 && <Text dimColor>cld 스킬이나 서브에이전트가 움직이면 여기에 쌓여요.</Text>}
          {r.log.slice(-6).reverse().map(entry => (
            <Text wrap="truncate-end" color={entry.kind === 'retry' || entry.kind === 'interrupt' ? 'warning' : entry.verdict ? GLYPH[entry.verdict][1] : undefined}>
              {entryText(entry)}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })
}
