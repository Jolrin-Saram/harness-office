import { expect, test } from 'claude-code/testing'

import type { Run } from '../types'
import { CLD_HOLD_MS, EMPTY, applyCall, applyVerdict, deskPoint, doorPoint, finishSub, goStation, leaveClient, logEvent, mailboxPoint, receiveMail, setMainTool, spawnClient, stationOf, placePoint, route, skillKey, spawnSub, subTool } from './office'
import { actorBody, backgroundSvg, esc, flowOf, fxOf, nameTag } from './scene'

const walk = (skills: string[], from: Run = EMPTY) => skills.reduce(applyCall, from)
const PRE = [
  'cld-orchestrator', 'cld-harness', 'cld-project-setup-applier', 'cld-cooperation-memory',
  'cld-cooperator', 'cld-project-workflow', 'cld-project-control-guard', 'cld-obsidian-kb',
  'cld-failure-asset-index-reader', 'cld-failure-pattern-guard', 'cld-shared-module-index-reader',
  'cld-planner-role', 'cld-linter', 'cld-step-scheduler', 'cld-generator-role',
]
const REGATE = ['cld-project-control-guard', 'cld-failure-asset-index-reader', 'cld-failure-pattern-guard', 'cld-linter']

test('skill names resolve with or without plugin prefix', async () => {
  expect(skillKey('cld-harness:cld-harness')).toBe('cld-harness')
  expect(skillKey('linter')).toBe('cld-linter')
  expect(skillKey('ponytail:ponytail')).toBe(null)
})

test('pipeline phases follow the coverage map and re-gates land in phase 8', async () => {
  const r = walk([...PRE, ...REGATE])
  expect(r.phase).toBe(8)
  expect(r.visited).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  expect(r.retry).toBe(0)
})

test('auto-loop retry sends work back to the generator and counts it', async () => {
  const r = walk([...PRE, ...REGATE, 'cld-evaluator-role', 'cld-auto-loop-guard', 'cld-generator-role', ...REGATE])
  expect(r.retry).toBe(1)
  expect(r.phase).toBe(8)
  expect(r.log.some(e => e.kind === 'retry')).toBe(true)
})

test('context save is an interrupt that keeps the phase and sends Claude to room 11', async () => {
  const r = walk([...PRE, 'cld-context-guard'])
  expect(r.phase).toBe(7)
  expect(r.interrupt).toBe(true)
  expect(r.actors[0]?.place.room).toBe(11)
  const back = applyCall(r, 'cld-project-control-guard')
  expect(back.phase).toBe(8)
  expect(back.interrupt).toBe(false)
  expect(back.actors[0]?.place.room).toBe(8)
})

test('orchestrator after a run starts a new run but keeps the people', async () => {
  const r = applyCall(spawnSub(walk(PRE), 'a1', 'Explore'), 'cld-orchestrator')
  expect(r.phase).toBe(0)
  expect(r.visited).toEqual([0])
  expect(r.actors.some(a => a.id === 'a1')).toBe(true)
})

test('verdicts are kept per skill and phase', async () => {
  const r = applyVerdict(walk([...PRE, ...REGATE]), 'cld-linter', 'block', 'hardcoded path')
  expect(r.gates['cld-linter@8']).toBe('block')
  expect(r.gates['cld-linter@5']).toBe(undefined)
})

test('a move records the walking path from the old desk and bumps the move id', async () => {
  const a = walk(['cld-orchestrator'])
  const b = applyCall(a, 'cld-project-setup-applier')
  const before = a.actors[0]!
  const after = b.actors[0]!
  expect(after.move).toBe(before.move + 1)
  expect(after.path[0]).toEqual([Math.round(before.x), Math.round(before.y)])
  expect(after.path[after.path.length - 1]).toEqual([Math.round(after.x), Math.round(after.y)])
  const same = applyVerdict(b, 'cld-project-setup-applier', 'continue', '')
  expect(same.actors[0]!.move).toBe(after.move)
})

test('subagents enter by the door, take free desks, work, and leave', async () => {
  let r = spawnSub(EMPTY, 'a1', 'Research <x>')
  r = spawnSub(r, 'a2', 'Fix tests')
  const subs = r.actors.filter(a => a.kind === 'sub')
  expect(subs.map(a => a.place.room)).toEqual(['hot', 'hot'])
  expect(subs[0]!.place.spot).not.toBe(subs[1]!.place.spot)
  expect(subs[0]!.path[0]).toEqual([placePoint({ room: 'exit', spot: 0 }, 'sub').x, placePoint({ room: 'exit', spot: 0 }, 'sub').y])
  r = subTool(r, 'a1', 'Skill · linter', 'cld-linter')
  expect(r.actors.find(a => a.id === 'a1')!.place.room).toBe(5)
  expect(r.phase).toBe(null)
  r = finishSub(r, 'a2', false)
  const done = r.actors.find(a => a.id === 'a2')!
  expect(done.isDone).toBe(true)
  expect(done.place.room).toBe('exit')
  r = spawnSub(r, 'a3', 'Next')
  expect(r.actors.find(a => a.id === 'a3')!.place.spot).toBe(0)
})

test('name tags keep the part that tells sibling subagents apart', async () => {
  const tags = ['Office tour: planning wing', 'Office tour: build and QA wing', 'Office tour: knowledge'].map(nameTag)
  expect(tags).toEqual(['planning…', 'build an…', 'knowledge'])
  expect(nameTag('Fix tests')).toBe('Fix tests')
  expect(nameTag('리뷰 - 보안 점검')).toBe('보안 점검')
  expect(nameTag('a:')).toBe('a:')
})

test('routes leave and enter rooms through their doors, along corridors and aisles', async () => {
  const pts = route({ x: 26, y: 74 }, { x: 500, y: 500 })
  const has = (p: { x: number; y: number }) => pts.some(q => q.x === p.x && q.y === p.y)
  expect(has(doorPoint(0))).toBe(true)
  expect(has(doorPoint('hot'))).toBe(true)
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!]
    expect(a.x === b.x || a.y === b.y).toBe(true)
    expect(b.x).toBeGreaterThanOrEqual(0)
  }
  expect(route({ x: 26, y: 74 }, { x: 61, y: 74 }).length).toBe(2)
})

test('the workflow panel lists every department, its staff, stamps and who is working', async () => {
  const r = applyVerdict(walk(['cld-orchestrator', 'cld-planner-role']), 'cld-planner-role', 'narrow', '')
  const flow = flowOf(r)
  expect(flow.length).toBe(13)
  expect(flow[5]!.dept).toBe('기획팀')
  expect(flow[5]!.state).toBe('here')
  expect(flow[0]!.state).toBe('done')
  const planner = flow[5]!.staff.find(m => m.job === '기획자')!
  expect([planner.v, planner.on, planner.act]).toEqual(['조정', true, '기획서 작성 중'])
  expect(flow[7]!.staff.every(m => !m.on && m.v === null)).toBe(true)
})

test('drawings escape labels and mark the active desk', async () => {
  const r = spawnSub(applyCall(EMPTY, 'cld-orchestrator'), 'a1', 'Look <here> & "there"')
  const body = actorBody(r.actors.find(a => a.id === 'a1')!)
  expect(body).toContain(esc('Look <he'))
  expect(body).not.toContain('<here>')
  expect(backgroundSvg(r)).toContain('npc-on')
  expect(backgroundSvg(EMPTY)).not.toContain('npc-on')
})

const PANE = {
  plugin: 'harness-office',
  component: 'Pane',
  requestId: 'cld-office',
  props: {
    title: 'CLD 가상 오피스',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

type On = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]

// stand-ins for the host: an in-memory disk; `sid` is the session this engine runs as
function host(on: On, files: Map<string, string>, sid: { id: string }, clock = { now: 1000 }) {
  on('command.register', () => ({ value: { command: 'cld-office' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__harness-office__verdict' } }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: sid.id }))
  on('session.cwd', () => ({ value: 'C:\\work\\shop' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, percent: 42 }, rateLimits: [] } }))
  on('tool.call', () => ({ result: {} }))
  on('prompt.submit', (_, e) => e as never)
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('clock.now', () => ({ value: clock.now }))
  on('clock.sleep', () => ({ value: undefined }))
  on('env.get', () => ({ value: 'C:\\Users\\me' }))
  on('fs.read', (_, e) => {
    const p = String((e as { path?: string }).path ?? '').replace(/\\/g, '/')
    if (p.endsWith('web/office.html')) return { value: '<html></html>' }
    const v = files.get(p)
    if (v === undefined) throw new Error('ENOENT')
    return { value: v }
  })
  on('fs.write', (_, e) => {
    const w = e as { path?: string; text?: string }
    files.set(String(w.path ?? '').replace(/\\/g, '/'), String(w.text ?? ''))
    return { value: undefined }
  })
}

// writes to the popup run after the hook returns: let them land
const settle = async () => { for (let i = 0; i < 3000; i++) await Promise.resolve() }
const STATE = 'C:/Users/me/.claude/cld-office/state.js'
const OWNER = 'C:/Users/me/.claude/cld-office/owner.txt'

test('the popup follows the session the person is in, or the one doing cld work', async ($, on) => {
  const files = new Map<string, string>()
  const sid = { id: 'aaaa1111-session' }
  const clock = { now: 100000 }
  host(on, files, sid, clock)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Skill', skill: 'cld-harness:cld-orchestrator' })
  await settle()
  expect(files.get(OWNER)).toBe('aaaa1111-session 100000')
  expect(files.get(STATE)).toContain('"sid":"aaaa1111-session"')
  expect(files.get(STATE)).toContain('shop · aaaa1111')

  // the person just typed in another session: cld work here leaves the popup alone for a while
  files.set(OWNER, 'bbbb2222-other 95000')
  files.set(STATE, 'other')
  await $.tool.call({ tool: 'Skill', skill: 'cld-harness:cld-project-setup-applier' })
  await settle()
  expect(files.get(STATE)).toBe('other')

  // plain tool calls never take it over, even from a quiet owner
  clock.now = 200000
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  await settle()
  expect(files.get(STATE)).toBe('other')

  // that session went quiet: cld work here takes the popup over
  await $.tool.call({ tool: 'mcp__harness-office__verdict', skill: 'cld-project-setup-applier', verdict: 'continue' } as never)
  await settle()
  expect(files.get(OWNER)).toBe('aaaa1111-session 200000')
  expect(files.get(STATE)).toContain('"sid":"aaaa1111-session"')

  // the person types here: the popup comes back at once
  files.set(OWNER, 'bbbb2222-other 200000')
  await $.prompt.submit({ text: 'go on' } as never)
  await settle()
  expect(files.get(OWNER)).toBe('aaaa1111-session 200000')
})

test('the newest gate plays once as a pop over its desk', async () => {
  const called = walk(['cld-orchestrator', 'cld-planner-role'])
  expect(fxOf(called)?.text).toBe('!')
  const judged = applyVerdict(called, 'cld-planner-role', 'block', 'too broad')
  const fx = fxOf(judged)!
  expect([fx.text, fx.color, fx.stamp]).toEqual(['반려', '#D93A3F', true])
  expect(fx.x).toBe(deskPoint(5, 0).x)
  expect(fxOf(spawnSub(judged, 'a1', 'helper'))).toBe(null)
  expect(fxOf(EMPTY)).toBe(null)
})

test('every kind of tool has its room; mixed or unknown tools have none', async () => {
  expect(stationOf('Read', {})).toBe('read')
  expect(stationOf('Edit', {})).toBe('edit')
  expect(stationOf('Bash', { command: 'git status' })).toBe('git')
  expect(stationOf('Bash', { command: 'cd x && gh pr list' })).toBe('git')
  expect(stationOf('Bash', { command: 'py -3 tests/test_all.py' })).toBe('test')
  expect(stationOf('Bash', { command: 'ls -la' })).toBe('shell')
  expect(stationOf('mcp__Claude_Browser__navigate', {})).toBe('web')
  expect(stationOf('mcp__github__list_issues', {})).toBe('mcp')
  expect(stationOf('AskUserQuestion', {})).toBe('ask')
  expect(stationOf('Agent', {})).toBe(null)
})

test('outside cld work Claude walks to the room of the tool; recent cld work keeps him in the phase room', async () => {
  const main = (r: Run) => r.actors.find(a => a.kind === 'main')!
  const reading = goStation(setMainTool(EMPTY, 'Read · a.ts', 'read'), 1000, 'read')
  expect(main(reading).place.room).toBe(4)
  expect(main(reading).prop).toBe('read')
  const cld = { ...applyCall(reading, 'cld-orchestrator'), cldAt: 5000 }
  expect(main(cld).place.room).toBe(0)
  expect(cld.station).toBe(null)
  expect(main(goStation(cld, 5000 + 1000, 'edit')).place.room).toBe(0)
  expect(main(goStation(cld, 5000 + CLD_HOLD_MS + 1, 'edit')).place.room).toBe(7)
})

test('a request arrives as a client at reception who then leaves; failures pop over Claude', async () => {
  const r = spawnClient(EMPTY, 'c1')
  const c = r.actors.find(a => a.id === 'c1')!
  expect([c.kind, c.place.room, c.tool]).toEqual(['client', 'lobby', '요청서 전달'])
  expect(spawnClient(r, 'c2').actors.filter(a => a.kind === 'client').length).toBe(1)
  const gone = leaveClient(r, 'c1').actors.find(a => a.id === 'c1')!
  expect([gone.isDone, gone.place.room]).toEqual([true, 'exit'])
  expect(actorBody(c)).toContain('고객')
  const failed = logEvent(setMainTool(EMPTY, 'Bash · npm', 'shell'), 'error', 'Bash')
  expect(fxOf(failed)?.text).toBe('실패')
  expect(fxOf(r)).toBe(null)
})

test('plain tools and a request show up in the popup as general work', async ($, on) => {
  const files = new Map<string, string>()
  host(on, files, { id: 'dddd4444' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: 'C:\\x\\secret-free.ts' } as never)
  await settle()
  expect(files.get(STATE)).toContain('일반 근무 · 자료실')
  expect(files.get(STATE)).toContain('Read · secret-free.ts')
  await $.tool.call({ tool: 'Bash', command: 'git push --token=abc123' } as never)
  await settle()
  expect(files.get(STATE)).toContain('Bash · git')
  expect(files.get(STATE)).not.toContain('abc123')
  await $.prompt.submit({ text: 'next task' } as never)
  await settle()
  expect(files.get(STATE)).toContain('고객 요청 접수')
})

test('mail raises the mailbox flag and pops an envelope over it', async () => {
  const r = receiveMail(EMPTY, '작업 알림')
  expect(r.mail).toBe(1)
  expect(fxOf(r)).toEqual({ x: mailboxPoint().x + 14, y: mailboxPoint().y - 30, color: '#3F8FE0', text: '✉', burst: false })
  expect(backgroundSvg(r)).toContain('안 읽은 우편 1통')
  expect(backgroundSvg(EMPTY)).not.toContain('안 읽은 우편')
})

test('Claude from another session is drawn as a coworker named after his folder', async () => {
  const main = setMainTool(EMPTY, 'Edit · a.ts', 'edit').actors[0]!
  const body = actorBody(main, { name: '☆ shop', shirt: '#9B6BE0' })
  expect(body).toContain('☆ shop')
  expect(body).toContain('#9B6BE0')
  expect(body).toContain('다른 세션의 Claude')
  expect(body).not.toContain('★ Claude')
})

test('every session writes its coworker file and joins the list, owner or not', async ($, on) => {
  const files = new Map<string, string>()
  host(on, files, { id: 'eeee5555-sess' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  files.set(OWNER, 'ffff6666-other 1000')
  await $.tool.call({ tool: 'Read', file_path: 'a.ts' } as never)
  await settle()
  const peer = files.get('C:/Users/me/.claude/cld-office/peer-eeee5555-sess.js') ?? ''
  expect(peer).toContain('window.__peer(')
  expect(peer).toContain('☆ shop')
  expect(files.get('C:/Users/me/.claude/cld-office/peers.js')).toContain('eeee5555-sess')
  expect(JSON.parse(files.get('C:/Users/me/.claude/cld-office/peers.json')!).map((p: { sid: string }) => p.sid)).toEqual(['eeee5555-sess'])
})

test('a cld skill typed as a slash command moves Claude like a Skill call', async ($, on) => {
  const files = new Map<string, string>()
  host(on, files, { id: 'cccc' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.skill.prompt({ skill: 'cld-harness:cld-harness', text: 'body', frontmatter: {}, source: 'plugin' } as never)
  await $.skill.prompt({ skill: 'cld-harness:cld-project-setup-applier', text: 'body', frontmatter: {}, source: 'plugin' } as never)
  await $.skill.prompt({ skill: 'ponytail:ponytail', text: 'body', frontmatter: {}, source: 'plugin' } as never)
  await settle()
  const state = files.get(STATE) ?? ''
  expect(state).toContain('1단계 · 부트스트랩')
})

test('sessions with the verdict tool are told to enter cld through the Skill tool', async ($, on) => {
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'hi', scope: 'shared' as const }] }))
  const base = { model: 'm', promptModel: 'm', surfaces: [], outputStyle: null, traits: [] }
  const withTool = await $.prompt.compose({ ...base, tools: ['Skill', 'mcp__harness-office__verdict'] } as never)
  expect(withTool.sections.map(x => x.id)).toEqual(['intro', 'harness-office:entry'])
  expect(withTool.sections[1]?.text).toContain('Skill tool')
  const without = await $.prompt.compose({ ...base, tools: ['Skill'] } as never)
  expect(without.sections.map(x => x.id)).toEqual(['intro'])
})

test('the pane shows phase, people and a popup button on every surface', async ($, on) => {
  const writes: string[] = []
  on('command.register', () => ({ value: { command: 'cld-office' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__harness-office__verdict' } }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, percent: 42 }, rateLimits: [] } }))
  on('tool.call', () => ({ result: {} }))
  on('clock.now', () => ({ value: 1000 }))
  on('clock.sleep', () => ({ value: undefined }))
  on('env.get', () => ({ value: 'C:\\Users\\me' }))
  on('session.id', () => ({ value: 'cccc3333' }))
  on('session.cwd', () => ({ value: 'C:\\work\\shop' }))
  on('fs.read', (_, e) => ({ value: String((e as { path?: string }).path ?? '').includes('owner') ? 'cccc3333' : '<html></html>' }))
  on('fs.write', (_, e) => { writes.push(String((e as { path?: string }).path ?? '')); return { value: undefined } })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const skill of [...PRE, ...REGATE, 'cld-evaluator-role', 'cld-auto-loop-guard', 'cld-generator-role']) {
    await $.tool.call({ tool: 'Skill', skill: `cld-harness:${skill}` })
  }
  await $.tool.call({ tool: 'mcp__harness-office__verdict', skill: 'cld-generator-role', verdict: 'continue', note: '좁힌 패킷' } as never)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^7단계 · 구현/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /재시도 1회/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /42%/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /개발자/ }))?.text).toBeTruthy()
    expect(await ui.find({ type: 'Button', key: 'open-window' })).toBeTruthy()
    await ui.unmount()
  }
  expect(writes.some(p => /\.claude[\\/]cld-office[\\/]office\.html$/.test(p))).toBe(true)
  expect(writes.some(p => /\.claude[\\/]cld-office[\\/]state\.js$/.test(p))).toBe(true)
})
