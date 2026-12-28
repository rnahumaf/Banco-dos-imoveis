import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { chromium, devices, webkit } from 'playwright'

const base = 'http://127.0.0.1:8788'
const key = 'bdi:jogo:local:treino:circuit:v1'
const phone = devices['iPhone 13']
const desktop = { viewport: { width: 1280, height: 800 } }
const mobile = { viewport: phone.screen, isMobile: true, hasTouch: true }
const button = (page, name) => page.getByRole('button', { name, exact: true })
const press = (target, touch) => touch ? target.tap() : target.click()
const practice = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
const resume = async (page, state) => {
  await page.evaluate(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key, state })
  await page.reload()
  await turn(page, state.turn)
}
async function legacy(page) {
  const state = await practice(page)
  state.circuit = { city: { players: {} } }
  await resume(page, state)
  return state
}
async function readToTurn(page, touch) {
  const next = page.locator('.circuit-game[data-moving="false"]:not([data-reading]) [data-seat="0"][aria-current]')
  const more = button(page, 'Continuar')
  for (let i = 0; i < 4; i++) {
    await next.or(more).waitFor()
    if (await next.isVisible()) return
    await press(more, touch)
  }
  assert.fail('O treino não devolveu a vez.')
}
const turn = (page, i) =>
  page.locator(`.circuit-game[data-moving="false"] [data-seat="${i}"][aria-current="step"]`).waitFor({ timeout: 35_000 })
let errors = 0

async function open(context) {
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', () => errors++)
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.continue() : route.abort(),
  )
  return page
}

async function response(page, endpoint, perform) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url() === base + '/api/' + endpoint),
    perform(),
  ])
  assert.ok(res.ok())
  return res.json()
}

async function register(page, name) {
  const form = page.getByRole('dialog', { name: 'Criar conta' })
  await form.getByLabel('Nome no jogo').fill(name)
  await form.getByLabel('E-mail').fill(randomUUID() + '@example.invalid')
  await form.locator('input[type=password]').fill(randomBytes(16).toString('hex'))
  await response(page, 'signup', () => button(form, 'Criar conta').click())
}

async function layout(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    // No WebKit a mudança de orientação chega ao React depois do recálculo do CSS.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  const issues = await page.evaluate(() => {
    let overflow = 0, clipped = 0, hidden = 0, small = 0
    for (const node of document.querySelectorAll('html, #root, .circuit-game')) {
      if (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1) overflow++
    }
    for (const node of document.querySelectorAll('[data-seat], [data-step], [data-confirm], [data-power], .city-target, .play-card button')) {
      const box = node.getBoundingClientRect()
      if (box.x < -1 || box.y < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) clipped++
      if (!box.width || !box.height || node.scrollWidth > node.clientWidth + 1) clipped++
      if (parseFloat(getComputedStyle(node).fontSize) < 12) small++
      if (node.hasAttribute('data-seat')) continue
      if (box.width < 43.5 || box.height < 43.5) small++
      const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      if (!node.contains(center)) hidden++
    }
    return { overflow, clipped, hidden, small }
  })
  if (Object.values(issues).some(Boolean)) console.error({ ...page.viewportSize(), ...issues })
  assert.deepEqual(issues, { overflow: 0, clipped: 0, hidden: 0, small: 0 })
}

async function board(page, room) {
  await turn(page, room.turn)
  assert.equal(await page.locator('[data-seat]').count(), room.players.length)
  assert.equal(await page.locator('[data-seat][aria-current="step"]').count(), 1)
  for (const [i, player] of room.players.entries()) {
    const seat = page.locator(`[data-seat="${i}"]`)
    assert.equal(await seat.getAttribute('data-coins'), String(player.cash))
    assert.equal(await seat.getAttribute('data-laps'), String(player.laps ?? 0))
    await page.locator(`[data-pawn="${i}"][data-position="${player.pos}"]`).waitFor()
  }
}

async function choose(page, steps, touch) {
  const option = (n) => page.locator(`button[data-step="${n}"]`)
  const tile = (n) => page.locator(`[data-board-step="${n}"]`)
  const confirm = page.locator('[data-confirm]')
  assert.equal(await page.locator('button[data-step]').count(), 5)
  assert.equal(await page.locator('[data-board-step]').count(), 5)
  assert.equal(await confirm.count(), 0)
  await layout(page)
  for (let i = 1; i <= 5; i++) {
    assert.ok(await option(i).isEnabled())
    await press(tile(i), touch)
    await page.locator(`button[data-step="${i}"][aria-pressed="true"]`).waitFor()
    assert.equal(await page.locator('[data-step][aria-pressed="true"]').count(), 1)
    await confirm.waitFor()
  }
  await press(option(5), touch)
  await confirm.waitFor({ state: 'detached' })
  assert.equal(await page.locator('[data-step][aria-pressed="true"]').count(), 0)
  await press(option(steps), touch)
  await confirm.waitFor()
  await layout(page)
  return confirm
}

function moved(before, after, steps) {
  const i = before.turn
  const last = after.circuit.last
  assert.equal(after.version, before.version + 1)
  assert.equal(after.turn, (i + 1) % before.players.length)
  assert.equal(last.id, before.players[i].id)
  assert.equal(last.steps, steps)
  assert.equal(last.from, before.players[i].pos)
  assert.equal(last.to, last.from + steps)
  assert.equal(after.players[i].pos, last.to)
  assert.equal(after.players[i].cash, before.players[i].cash + last.result.coins)
}

// Mede os intervalos de rAF durante o movimento, sem contar a espera pela resposta.
function measureMotion() {
  const frames = []
  const positions = new Set()
  function sample(time) {
    const pawn = document.querySelector('.circuit-game[data-moving="true"] [data-pawn="0"]')
    if (pawn) {
      frames.push(time)
      const matrix = pawn.getScreenCTM()
      positions.add(Math.round(matrix.f))
    } else if (frames.length) {
      const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b)
      window.motionStats = {
        frames: frames.length,
        positions: positions.size,
        fps: Math.round(1000 * gaps.length / (frames.at(-1) - frames[0])),
        p95ms: Math.round(gaps[Math.ceil(gaps.length * 0.95) - 1]),
      }
      return
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
}

async function training(browser, options) {
  const context = await browser.newContext(options)
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await press(button(page, 'Iniciar treino'), options.hasTouch)
    await turn(page, 0)
    const initial = await legacy(page)
    await board(page, initial)
    const confirm = await choose(page, 3, options.hasTouch)
    assert.deepEqual(await practice(page), initial)
    await page.evaluate(measureMotion)
    await press(confirm, options.hasTouch)
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).turn === 1, key)
    moved(initial, await practice(page), 3)
    const metrics = await page.waitForFunction(() => window.motionStats)
    const stats = await metrics.jsonValue()
    assert.ok(stats.frames >= 2 && stats.positions >= 2 && Number.isFinite(stats.fps))
    await readToTurn(page, options.hasTouch)
    const saved = await practice(page)
    assert.equal(saved.version, initial.version + initial.players.length)
    await page.reload()
    await turn(page, 0)
    const loadMs = await page.evaluate(async () => {
      const art = new Image()
      art.src = document.querySelector('.circuit-board image').href.baseVal
      await Promise.all([document.fonts.ready, art.decode()])
      return Math.round(performance.now())
    })
    assert.deepEqual(await practice(page), saved)
    await board(page, saved)
    return { loadMs, ...stats }
  } finally {
    await context.close()
  }
}

// Força apenas a situação inicial no armazenamento deste treino isolado.
// A chegada, o empate, o histórico e o reinício passam pelos controles reais.
async function closeGame(browser) {
  const context = await browser.newContext({ ...mobile, reducedMotion: 'reduce' })
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await button(page, 'Iniciar treino').tap()
    await turn(page, 0)
    const state = await practice(page)
    state.circuit = { city: { players: {} } }
    for (let i = 3; i < 6; i++) {
      const name = 'Participante de teste ' + i
      state.players.push({ ...state.players[1], id: 'bot' + i, name, color: i })
      state.rules['bot' + i] = { ...state.rules.bot1 }
    }
    for (const p of state.players) Object.assign(p, { pos: 22, laps: 2, cash: 104 })
    state.players[0].cash = 57
    await page.evaluate(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key, state })
    await page.reload()
    await board(page, state)
    assert.equal(await page.locator('.circuit-header button').count(), 2)
    const session = await context.newCDPSession(page)
    const box = await page.locator('.circuit-board').boundingBox()
    const pinch = (type, gap) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: gap ? [-1, 1].map((sign, id) => ({
        id, x: box.x + box.width / 2 + sign * gap, y: box.y + box.height / 2,
      })) : [],
    })
    await pinch('touchStart', 30)
    await pinch('touchMove', 68)
    await page.locator('.circuit-board[data-zoomed="true"]').waitFor()
    await pinch('touchMove', 22)
    await pinch('touchEnd')
    await page.locator('.circuit-board[data-zoomed="false"]').waitFor()
    await page.locator('[data-board-step="3"]').press('Enter')
    await page.locator('[data-confirm]').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('[data-confirm]').count(), 0)
    await page.locator('[data-step="2"]').tap()
    await page.locator('[data-confirm]').waitFor()
    for (const [width, height] of [[320, 568], [568, 320], [375, 667], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await layout(page)
    }
    await page.locator('[data-confirm]').tap()
    await page.getByRole('heading', { name: /Empate entre/ }).waitFor()
    await layout(page)
    const end = await practice(page)
    assert.equal(end.status, 'finished')
    assert.equal(end.players[0].laps, 3)
    assert.equal(end.players[0].cash, 57 + 8 + 4)
    assert.equal(await page.locator('[data-winner="true"]').count(), 5)
    assert.equal(await page.locator('[data-step]').count(), 0)
    await page.reload()
    await page.getByRole('heading', { name: /Empate entre/ }).waitFor()
    assert.deepEqual(await practice(page), end)
    await button(page, 'Jogar de novo').tap()
    await button(page, 'Iniciar treino').tap()
    await turn(page, 0)
    const next = await practice(page)
    assert.equal(next.version, end.version + 1)
    assert.equal(next.players[0].cash, 20)
    assert.equal(next.players[0].laps, 0)
    const { hands, ...rest } = next.circuit.specials
    assert.deepEqual(rest, { jammed: [], notes: [], rides: [] })
    openingCards(hands)
    assert.deepEqual(next.circuit.city.players, { treino: { hand: [] }, bot1: { hand: [] }, bot2: { hand: [] } })
  } finally {
    await context.close()
  }
}

async function diceFixture(page) {
  const state = await practice(page)
  state.circuit = { city: { die: 0, players: Object.fromEntries(state.players.map(p => [p.id, { hand: ['paddle'] }])) } }
  await resume(page, state)
  return state
}

async function shake(page) {
  const die = page.locator('.shake-die')
  await die.waitFor()
  const box = await die.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (const offset of [35, -35, 30, -20]) await page.mouse.move(x + offset, y, { steps: 3 })
  await page.mouse.up()
}

function openingCards(hands) {
  assert.deepEqual(Object.keys(hands).sort(), ['bot1', 'bot2', 'treino'])
  for (const hand of Object.values(hands)) {
    assert.equal(hand.length, 1)
    assert.ok(['paddle', 'boat', 'extra4', 'extra6', 'jam', 'discard'].includes(hand[0]))
  }
}

async function specials(browser, options) {
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' })
  try {
    const page = await open(context)
    if (options.hasTouch) await page.addInitScript(() => {
      if (window.DeviceMotionEvent) Object.defineProperty(DeviceMotionEvent, 'requestPermission',
        { value: async () => 'granted', configurable: true })
    })
    await page.goto(base + '/treino')
    await press(button(page, 'Iniciar treino'), options.hasTouch)
    await turn(page, 0)
    const state = await practice(page)
    openingCards(state.circuit.specials.hands)
    assert.equal(await page.locator('[data-space][data-special]').count(), 8)
    assert.equal(await page.locator('[data-card]').count(), 1)
    assert.equal(await page.locator('[data-seat] .hand-count i').count(), 3)
    assert.equal(await page.locator('[data-connection]').count(), 0)
    const noon = structuredClone(state)
    noon.round = 2
    noon.players[0].pos = 2
    noon.players[2].pos = 3
    await resume(page, noon)
    await press(page.locator('[data-space="3"]'), options.hasTouch)
    const stop = page.getByRole('region', { name: 'Consultar casa' })
    assert.match(await stop.innerText(), /Vitória-régia.*Ponta Negra.*Vazante.*1 moeda/s)
    assert.equal(await page.locator('[data-connection]').count(), 0)
    await press(button(page, 'Fechar casa'), options.hasTouch)
    await press(page.locator('[data-space="20"]'), options.hasTouch)
    assert.match(await stop.innerText(), /Tambaqui assado.*-2/s)
    assert.equal(await page.locator('[data-connection]').count(), 0)
    assert.deepEqual(await practice(page), noon)
    noon.circuit.city.active = { event: 'low', from: 3, owner: 'bot2', until: 5 }
    await resume(page, noon)
    assert.equal(await page.locator('[data-connection]').count(), 1)
    assert.equal(await page.locator('[data-connection="3-20"]:not([data-route])').count(), 1)
    for (const at of [20, 3]) {
      await press(page.locator('[data-space="' + at + '"]'), options.hasTouch)
      assert.match(await stop.innerText(), /Vazante no Igarapé.*Caio/s)
      if (at === 20) assert.match(await stop.innerText(), /Prato do dia.*-1/s)
      else assert.doesNotMatch(await stop.innerText(), /Cheia/)
      await layout(page)
      await press(button(page, 'Fechar casa'), options.hasTouch)
    }
    await page.reload()
    await page.locator('[data-connection="3-20"]').waitFor()
    assert.deepEqual(await practice(page), noon)
    await resume(page, state)
    assert.equal(await page.locator('.shake-control').getAttribute('data-theme'), 'brick')
    for (const [width, height] of options.hasTouch ? [[320, 568], [568, 320], [390, 844]] : [[859, 940], [860, 940], [1280, 800]]) {
      await page.setViewportSize({ width, height })
      await layout(page)
    }
    const die = page.locator('.shake-die')
    await press(die, options.hasTouch)
    assert.deepEqual(await practice(page), state)
    for (const index of [1, 4]) {
      await press(page.locator('[data-space="' + index + '"]'), options.hasTouch)
      assert.equal(await page.locator('.symbol-list [data-symbol]').count(), 6)
      await press(button(page, 'Fechar casa'), options.hasTouch)
    }
    const hands = state.circuit.specials.hands
    hands.treino = ['paddle', 'boat', 'steal', 'extra4', 'boat']
    hands.bot1 = ['boat', 'jam']
    hands.bot2 = ['extra6']
    state.players[1].pos = 4
    await resume(page, state)
    assert.equal(await page.locator('[data-seat="0"] .hand-count i').count(), 3)
    assert.equal(await page.locator('[data-seat="1"] .hand-count i').count(), 2)
    assert.equal(await page.locator('[data-seat="2"] .hand-count i').count(), 1)
    assert.equal(await page.locator('[data-seat="0"] .hand-count em').innerText(), '3+')
    assert.equal(await page.locator('[data-card="steal"]').count(), 0)
    assert.equal(await page.locator('[data-card]').count(), 3)
    if (options.hasTouch) {
      await button(page, 'Ver mais cartas').tap()
      await page.locator('[data-card="extra4"]').waitFor()
      await button(page, 'Ver mais cartas').tap()
    }
    await page.getByText('2 ações disponíveis').waitFor()
    await press(page.locator('[data-card="paddle"]'), options.hasTouch)
    await press(page.locator('.special-targets button').first(), options.hasTouch)
    await button(page, 'Remo de 4 faces').waitFor()
    assert.deepEqual((await practice(page)).circuit.specials.hands.treino, hands.treino)
    await press(button(page, 'Guardar'), options.hasTouch)
    await press(page.locator('[data-card="paddle"]'), options.hasTouch)
    await press(page.locator('.special-targets button').first(), options.hasTouch)
    await button(page, 'Remo de 4 faces').waitFor()
    await page.reload()
    await button(page, 'Remo de 4 faces').waitFor()
    await shake(page)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).circuit.specials.roll, key)
    const played = await practice(page)
    assert.equal(played.circuit.specials.roll.kind, 'paddle')
    assert.equal(played.players[1].pos, 4 - played.circuit.specials.roll.face)
    assert.equal(played.players[0].pos, 0)
    assert.equal(played.turn, 0)
    assert.deepEqual(played.circuit.specials.hands.treino, ['boat', 'steal', 'extra4', 'boat'])
    // O armazenamento é atualizado antes da pintura do React. O atacante ainda está na vez.
    await page.locator('[data-pawn="1"][data-position="' + played.players[1].pos + '"]').waitFor()
    await board(page, played)

    state.round = 3
    state.circuit.specials.blackout = 'bot2'
    await resume(page, state)
    assert.equal(await page.locator('[data-blackout]').count(), 8)
    if (options.hasTouch) await button(page, 'Ver mais cartas').tap()
    await press(page.locator('[data-card="steal"]'), options.hasTouch)
    await press(page.locator('.special-targets button').first(), options.hasTouch)
    await page.getByText('Mão de Bia').waitFor()
    await page.reload()
    await page.getByText('Mão de Bia').waitFor()
    await press(page.locator('[data-card="jam"]'), options.hasTouch)
    await button(page, 'Dado comum de 6 faces').waitFor()
    const after = await practice(page)
    assert.deepEqual(after.circuit.specials.hands.bot1, ['boat'])
    assert.deepEqual(after.circuit.specials.hands.treino, ['paddle', 'boat', 'extra4', 'boat', 'jam'])
    assert.equal(await page.locator('[data-card]').count(), 0)
    await page.reload()
    assert.deepEqual(await practice(page), after)
    await button(page, 'Dado comum de 6 faces').waitFor()
    if (options.hasTouch && await button(page, 'Ativar movimento do celular').isVisible()) {
      await button(page, 'Ativar movimento do celular').tap()
      await page.getByText('Chacoalhe o celular ou gire o dado').waitFor()
      await page.evaluate(() => {
        for (const x of [0, 19, -13, 15, -14, 21]) {
          const sample = new Event('devicemotion')
          Object.defineProperty(sample, 'acceleration', { value: { x, y: 0, z: 0 } })
          window.dispatchEvent(sample)
        }
      })
    } else await shake(page)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).circuit.specials.roll, key)
    const deciding = await practice(page)
    assert.equal(deciding.circuit.specials.deciding, true)
    assert.equal(deciding.players[0].pos, 0)
    await page.locator('.destination-row').waitFor()
    await layout(page)
    await page.reload()
    await page.getByText('Onde parar?').waitFor()
    const distance = deciding.circuit.specials.roll.face
    assert.equal(await page.locator('[data-board-step]').count(), distance === 1 ? 2 : 3)
    await press(page.locator('[data-board-step="' + distance + '"]'), options.hasTouch)
    await press(button(page, 'Fechar casa'), options.hasTouch)
    assert.deepEqual(await practice(page), deciding)
    await press(page.locator('[data-delta="0"]'), options.hasTouch)
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).turn === 1, key)
    const moved = await practice(page)
    assert.equal(moved.players[0].pos, moved.circuit.specials.roll.face + (moved.circuit.last.result.extra ?? 0))
    assert.equal(moved.circuit.specials.roll.kind, 'move')
    assert.equal(moved.turn, 1)
    state.round = 1
    state.circuit.specials.hands.treino = ['extra4']
    state.circuit.specials.moved = true
    state.circuit.specials.notes = ['Você recebeu uma carta especial.']
    await resume(page, state)
    await press(page.locator('[data-card="extra4"]'), options.hasTouch)
    await press(button(page, 'Preparar dado'), options.hasTouch)
    await page.locator('.shake-die').waitFor()
    await layout(page)
    await press(button(page, 'Voltar às cartas'), options.hasTouch)
    await press(page.locator('[data-card="extra4"]'), options.hasTouch)
    await press(button(page, 'Preparar dado'), options.hasTouch)
    await press(button(page, 'Guardar e encerrar'), options.hasTouch)
    await turn(page, 1)
    const kept = await practice(page)
    assert.deepEqual(kept.circuit.specials.hands.treino, ['extra4'])
    assert.equal(kept.circuit.specials.pending, undefined)
    await page.reload()
    await turn(page, 1)
    assert.deepEqual((await practice(page)).circuit.specials.hands.treino, ['extra4'])

    const risk = structuredClone(state)
    delete risk.circuit.specials.blackout
    risk.players[0].pos = 5
    Object.assign(risk.circuit.specials, { deciding: true, mayDiscard: true, notes: [],
      roll: { kind: 'move', face: 3, id: 'treino', sequence: 1 }, sequence: 1 })
    risk.circuit.specials.hands.treino = ['boat','extra6']
    await resume(page, risk)
    assert.equal(await page.locator('.arrival').allTextContents().then(a => a.join('|')), 'Sem efeito|-2|Sem efeito')
    await press(page.locator('.avoid-stop'), options.hasTouch)
    await press(page.locator('[data-card=extra6]'), options.hasTouch)
    assert.deepEqual(await practice(page), risk)
    await press(page.locator('[data-discard=extra6]'), options.hasTouch)
    await page.locator('[data-position="8"][data-pawn="0"]').waitFor()
    await press(page.locator('[data-card=boat]'), options.hasTouch)
    const protectedTurn = await practice(page)
    assert.equal(protectedTurn.players[0].cash, 20)
    assert.deepEqual(protectedTurn.circuit.specials.hands.treino, ['boat'])
    await page.reload()
    await page.locator('[data-card=boat]').waitFor()
    assert.deepEqual(await practice(page), protectedTurn)

    risk.players[0].pos = 0
    risk.round = 4
    risk.circuit.specials.roll.face = 2
    delete risk.circuit.specials.mayDiscard
    await resume(page, risk)
    await press(page.locator('[data-delta="0"]'), options.hasTouch)
    await page.locator('.tale-art[data-scene="snake"] .serpent').waitFor()
    await layout(page)
    assert.match(await page.locator('.tale-route').innerText(), /Ponte.*Igarapé/s)
    assert.doesNotMatch(await page.locator('.tale-card').innerText(), /Matinta/)
    assert.equal((await practice(page)).players[0].cash, 21)
    assert.equal(await page.locator('[data-connection="2-3"][data-lit]').count(), 1)
    assert.equal(await page.locator('[data-flying=coins]').count(), 0)
    await press(button(page, 'Continuar'), options.hasTouch)
    await page.locator('.tale-card').waitFor({ state: 'hidden' })
    assert.equal(await page.locator('[data-connection]').count(), 0)
    await page.reload()
    await turn(page, 0)
    assert.equal(await page.locator('[data-connection]').count(), 0)
  } finally {
    await context.close()
  }
}

async function online(browser) {
  const host = await browser.newContext(desktop)
  const guest = await browser.newContext(mobile)
  try {
    const ana = await open(host)
    const bia = await open(guest)
    await ana.goto(base)
    await button(ana, 'Criar sala').click()
    await register(ana, 'Ana')
    const form = ana.getByRole('dialog', { name: 'Criar sala' })
    await form.getByLabel('Nome da sala').fill('Passeio')
    const created = await response(ana, 'create', () => button(form, 'Criar sala privada').click())
    assert.deepEqual(created.circuit.specials.hands, {})
    const url = base + '/sala/' + created.code
    await bia.goto(url)
    await button(bia, 'Não tem conta? Cadastre-se').tap()
    await response(bia, 'join', () => register(bia, 'Bia'))
    await ana.getByText('Jogadores (2/6)').waitFor()
    let state = await response(ana, 'act', () => button(ana, 'Iniciar partida').click())
    await board(bia, state)
    assert.equal(await bia.locator('[data-connection]').count(), 0)
    assert.equal(await bia.locator('.shake-die').count(), 0)
    await bia.locator('[data-space="8"]').tap()
    assert.match(await bia.locator('.stop-value').innerText(), /Sanduíche de tucumã.*-2/s)
    await button(bia, 'Fechar casa').tap()
    await bia.locator('[data-space="20"]').tap()
    assert.match(await bia.locator('.stop-value').innerText(), /Tambaqui assado.*-2/s)
    await button(bia, 'Fechar casa').tap()
    for (const [i, actor, spectator] of [[0, ana, bia], [1, bia, ana]]) {
      await board(actor, state)
      for (let n = 0; state.turn === i; n++) {
        assert.ok(n < 40)
        const next = button(actor, 'Continuar')
        const pass = button(actor, 'Guardar e encerrar')
        const destination = actor.locator('[data-delta="0"]')
        await actor.locator('.circuit-game:not([data-rolling])[data-moving="false"]').waitFor()
        await next.or(actor.locator('.shake-die')).or(pass).or(destination).first().waitFor()
        if (await next.isVisible()) await next.click()
        const before = state
        const s = before.circuit.specials
        state = await response(actor, 'act', () => s.deciding ? destination.click() :
          s.moved && !s.pending ? pass.click() : shake(actor))
        if (s.deciding) {
          assert.equal(state.circuit.last.steps, s.roll.face)
          assert.equal(state.players[i].pos, s.roll.face)
        }
        assert.equal(state.version, before.version + 1)
        if (n === 0) {
          const { face, kind } = state.circuit.specials.roll
          assert.equal(kind, 'move')
          assert.ok(face >= 1 && face <= 6)
          assert.equal(state.circuit.specials.deciding, true)
          assert.deepEqual(state.players, before.players)
          await actor.locator('.dice-curtain[data-landed="' + face + '"]').waitFor()
          await destination.waitFor()
          const resumed = await response(actor, 'join', () => actor.reload())
          assert.deepEqual(resumed.players, state.players)
          assert.deepEqual(resumed.circuit, state.circuit)
        }
      }
      // Uma história permanece aberta enquanto o adversário joga. Termine a
      // leitura do autor para poder observar a atualização da jogada seguinte.
      if (state.circuit.specials.event) await button(actor, 'Continuar').click()
      // A consulta periódica devolve o turno mesmo sem recarregar a outra aba.
      await board(spectator, state)
      const spectatorId = state.players[1-i].id
      const mine = (await response(spectator, 'join', () => spectator.reload())).circuit.specials.hands
      assert.ok(!(state.players[i].id in mine))
      await board(spectator, state)
      assert.equal(await spectator.locator('[data-card]').count(), new Set(mine[spectatorId] ?? []).size)
    }
    const saved = await response(ana, 'join', () => ana.reload())
    assert.equal(saved.version, state.version)
    assert.deepEqual(saved.players, state.players)
    assert.deepEqual(saved.circuit.specials.counts, state.circuit.specials.counts)
    await board(ana, saved)
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
}

async function nightActions(browser) {
  const context = await browser.newContext(mobile)
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await button(page, 'Iniciar treino').tap()
    await turn(page, 0)
    const state = await practice(page)
    state.circuit = { city: { players: {} } }
    state.round = 4
    state.circuit.city.players.treino = { hand: ['shield', 'jam'] }
    await page.evaluate(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key, state })
    await page.reload()
    await page.locator('[data-hour="0"]').waitFor()
    await page.locator('[data-power="jam"]').tap()
    await page.locator('[data-target="1"]').tap()
    await page.locator('[data-step="3"]').tap()
    assert.deepEqual(await practice(page), state)
    await page.getByText('Trânsito para Bia', { exact: true }).waitFor()
    for (const [width, height] of [[320, 568], [568, 320], [375, 667], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await layout(page)
    }
    await page.locator('[data-confirm]').tap()
    await page.locator('[data-flying="jam"] .city-token').waitFor()
    await page.locator('[data-flying="coins"] .circuit-coin').first().waitFor()
    const result = await practice(page)
    assert.deepEqual(result.circuit.city.players.treino.hand, ['shield'])
    assert.equal(result.circuit.city.players.bot1.jam, 'Você')
    assert.ok(['owl', 'urutau', 'matinta'].includes(result.circuit.last.result.event))
    assert.equal(await page.locator('[data-effect]').getAttribute('data-effect'), result.circuit.last.result.event)
    assert.equal(await page.locator('.city-info:visible').count(), 0)
    await page.reload()
    await turn(page, 1)
    await button(page, 'Continuar').tap()
    await page.reload()
    await turn(page, 1)
    assert.equal(await page.locator('[data-effect]').count(), 0)
    assert.deepEqual(await practice(page), result)
  } finally {
    await context.close()
  }
}

async function diceTraining(browser, options) {
  const context = await browser.newContext(options)
  const touch = options.hasTouch
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await press(button(page, 'Iniciar treino'), touch)
    await turn(page, 0)
    const state = await diceFixture(page)
    assert.equal(state.circuit.city.die, 0)
    assert.deepEqual(state.circuit.city.players.treino.hand, ['paddle'])
    assert.equal(await page.locator('[data-board-step]').count(), 0)
    await layout(page)
    await press(button(page, 'Jogar dado'), touch)
    await page.locator('[data-confirm]').waitFor()
    const rolled = await practice(page)
    assert.ok(rolled.circuit.city.die >= 1 && rolled.circuit.city.die <= 6)
    assert.equal(await page.locator('.die-face').getAttribute('data-rolled'), 'true')
    assert.equal(rolled.version, state.version + 1)
    assert.deepEqual(rolled.players, state.players)
    await page.reload()
    await turn(page, 0)
    assert.deepEqual(await practice(page), rolled)
    assert.equal(await page.locator('.die-face').getAttribute('data-rolled'), 'false')
    assert.equal(await page.locator('[data-board-step]').count(), 1)
    assert.equal(await page.locator('[data-board-step]').getAttribute('data-space'), String(rolled.circuit.city.die))

    // Situação fictícia com canto noturno garantido e dois alvos além do próprio jogador.
    state.round = 4
    state.players[0].pos = 0 // Três casas até o Igarapé.
    state.players[1].pos = 7
    state.circuit.city.die = 3
    state.circuit.city.players.treino.hand.push('jam')
    await resume(page, state)
    const paddle = page.locator('button[data-power="paddle"]')
    const shift = async (seat, amount) => {
      await press(paddle, touch)
      await press(page.locator('[data-target="' + seat + '"]'), touch)
      if (seat === 2) assert.ok(await page.locator('[data-shift="-2"]').isDisabled())
      await press(page.locator('[data-shift="' + amount + '"]'), touch)
    }
    await shift(0, -2)
    assert.equal(await page.locator('[data-board-step]').getAttribute('data-space'), '1')
    await press(paddle, touch)
    await shift(2, 2)
    await press(paddle, touch)
    await shift(1, -2)
    assert.deepEqual(await practice(page), state)
    assert.equal(await page.locator('[data-board-step]').getAttribute('data-space'), '3')
    await layout(page)
    await page.evaluate(measureMotion)
    await press(page.locator('[data-confirm]'), touch)
    const next = button(page, 'Continuar')
    await next.waitFor()
    const end = await practice(page)
    assert.equal(end.players[1].pos, 5)
    assert.equal(end.players[1].cash, 20)
    assert.equal(end.players[0].pos, 3)
    assert.deepEqual(end.circuit.city.players.treino.hand, ['jam'])
    assert.equal(end.circuit.last.shift, -2)
    assert.equal(await page.locator('.story-scene').getAttribute('data-scene'), 'bird')
    const stats = await (await page.waitForFunction(() => window.motionStats)).jsonValue()
    assert.ok(stats.frames >= 2 && stats.positions >= 2 && Number.isFinite(stats.fps))
    await page.reload()
    await next.waitFor()
    const loadMs = await page.evaluate(async () => {
      const image = new Image()
      image.src = document.querySelector('.circuit-board image').href.baseVal
      await Promise.all([document.fonts.ready, image.decode()])
      return Math.round(performance.now())
    })
    if (touch) for (const [width, height] of [[320, 568], [568, 320], [375, 667], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await layout(page)
      assert.equal(await button(page, 'Recolher cartão').isVisible(), height > width)
      assert.ok(await next.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
      assert.ok(await page.locator('.circuit-board').evaluate(el => el.clientWidth === el.parentElement.clientWidth &&
        el.clientHeight === el.parentElement.clientHeight))
    }
    // O treino esperava no máximo 3,6 s antes desta mudança.
    await page.waitForTimeout(3800)
    assert.deepEqual(await practice(page), end)
    await press(next, touch)
    await page.reload()
    await turn(page, 1)
    assert.equal(await page.locator('.story-card').count(), 0)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).circuit.city.die > 0, key)
    return { loadMs, ...stats }
  } finally {
    await context.close()
  }
}

async function squareAtNight(browser, options) {
  const context = await browser.newContext({ ...options, viewport: { width: 393, height: 650 }, reducedMotion: 'reduce' })
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await button(page, 'Iniciar treino').tap()
    await turn(page, 0)
    const state = await diceFixture(page)
    assert.equal(state.circuit.size, undefined)
    assert.equal(await page.locator('.circuit-header button').count(), 2)
    state.players.pop()
    state.players[0].cash = 48
    state.players[0].pos = 15
    state.players[1].pos = 20
    state.circuit.city.players.treino.jam = 'Bia'
    state.circuit.city.die = 5
    for (const [round, hour, lights] of [[1, 6, '0'], [2, 12, '0'], [4, 0, '1'], [3, 18, '1']]) {
      state.round = round
      await resume(page, state)
      await layout(page)
      assert.equal(await page.locator('.circuit-game').getAttribute('data-hour'), String(hour))
      for (const selector of ['.city-lights', '.night-sky']) {
        assert.equal(await page.locator(selector).evaluate(el => getComputedStyle(el).opacity), lights)
      }
      const centered = await page.locator('.circuit-board').evaluate(board => {
        const matrix = board.querySelector('image').getScreenCTM()
        const middle = new DOMPoint(300, 300).matrixTransform(matrix)
        const stops = Array.from(board.querySelectorAll('[data-space]'))
        const boxes = stops.map(el => el.getBoundingClientRect())
        const x = (Math.min(...boxes.map(r => r.left)) + Math.max(...boxes.map(r => r.right))) / 2
        const y = (Math.min(...boxes.map(r => r.top)) + Math.max(...boxes.map(r => r.bottom))) / 2
        return Math.abs(middle.x - x) < 1 && Math.abs(middle.y - y) < 1 &&
          Math.abs(matrix.a - matrix.d) < .001 && stops.length === 24 &&
          boxes.every((r, i) => stops[i].contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
      })
      assert.ok(centered)
    }
    const panel = page.locator('.die-panel')
    assert.ok((await panel.boundingBox()).height < 165)
    assert.equal(await panel.locator('.stop-balance span').innerText(), '48 → 46')
    assert.equal(await panel.locator('.stop-balance strong').innerText(), '−2')
    assert.doesNotMatch(await panel.innerText(), /Trânsito|sem pagar moedas/)
    assert.ok(await panel.locator('.place-art').isVisible())
    await page.locator('[data-confirm]').tap()
    await turn(page, 1)
    const played = await practice(page)
    assert.equal(played.players[0].cash, 46)
    assert.equal(played.circuit.last.notice, undefined)
    assert.equal(await panel.locator('h2').innerText(), 'Vez de Bia')
    assert.equal(await panel.locator('.stop-balance strong').innerText(), '−2')
    state.players[0].pos = 0
    state.circuit.city.die = 1
    await resume(page, state)
    assert.match(await panel.innerText(), /Trânsito de Bia · −2 moedas/)
    assert.equal(await panel.locator('.stop-balance span').innerText(), '48 → 48')
    assert.deepEqual(await practice(page), state)
  } finally {
    await context.close()
  }
}

async function verticalTraining(browser, options) {
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' })
  const touch = options.hasTouch
  try {
    const page = await open(context)
    const tap = selector => press(page.locator(selector), touch)
    const inspect = async at => {
      await tap('[data-space="' + at + '"]')
      const card = page.locator('[data-inspection="' + at + '"]')
      await card.waitFor()
      return card
    }
    await page.goto(base + '/treino')
    await press(button(page, 'Iniciar treino'), touch)
    await turn(page, 0)
    const state = await diceFixture(page)
    state.circuit.size = 36 // Retomar a configuração persistida de um treino da V16.0.
    await resume(page, state)
    assert.equal((await practice(page)).circuit.size, 36)
    assert.equal(await page.locator('[data-space][role="button"]').count(), 36)
    assert.ok(await button(page, 'Jogar dado').isEnabled())
    if (touch) {
      for (const [width, height] of [[320, 568], [375, 667], [412, 915], [390, 844]]) {
        await page.setViewportSize({ width, height })
        await page.waitForFunction(() => {
          const svg = document.querySelector('.circuit-board > svg')
          return svg.clientWidth === innerWidth && svg.clientHeight === innerHeight && svg.viewBox.baseVal.height === innerHeight
        })
        await layout(page)
        const fits = await page.locator('.circuit-board image').evaluate(image => {
          // O desenho original mede 600 × 600. Somente as margens ultrapassam esse quadrado.
          const matrix = image.getScreenCTM()
          const start = new DOMPoint(0, 0).matrixTransform(matrix)
          const end = new DOMPoint(600, 600).matrixTransform(matrix)
          const tile = i => document.querySelector('[data-space="' + i + '"] > rect').getBoundingClientRect()
          return Math.abs(start.x + end.x - innerWidth) < 1 && Math.abs(start.y + end.y - innerHeight) < 1 &&
            Math.abs(matrix.a - matrix.d) < .001 && start.x >= tile(6).right && end.x <= tile(24).left &&
            start.y >= tile(15).bottom && end.y <= tile(33).top
        })
        assert.ok(fits)
        const visible = await page.locator('[data-space]').evaluateAll(nodes => nodes.filter(el => {
          const box = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        }).length)
        assert.equal(visible, 36)
      }
    }
    const offers = {
      paddle: [1, 5, 10, 15, 20, 22, 29, 31], jam: [6, 13, 14, 16, 33],
      shield: [11, 21, 28], boat: [19, 26, 35],
    }
    const effect = { paddle: /recue 2 casas/, jam: /prêmio cai em até 2 moedas/, shield: /não perde moedas/, boat: /avance mais 2 casas/ }
    for (let i = 0; i < 36; i++) {
      const card = await inspect(i)
      assert.match(await card.innerText(), /moeda/)
      const gift = Object.keys(offers).find(k => offers[k].includes(i))
      const reward = card.locator('[data-card]')
      if (gift) {
        assert.equal(await reward.getAttribute('data-card'), gift)
        assert.match(await reward.innerText(), effect[gift])
      } else assert.equal(await reward.count(), 0)
      if (touch) await button(card, 'Recolher cartão').tap()
    }
    if (touch) await tap('.space-card .card-reopen')
    await press(button(page, 'Voltar à jogada'), touch)
    assert.deepEqual(await practice(page), state)

    state.players[0].pos = 9
    state.circuit.city.die = 3
    await resume(page, state)
    const card = await inspect(14)
    assert.match(await card.innerText(), /Com o Remo, avance 2 casas[\s\S]*20 para 18[\s\S]*Você ganha a carta Trânsito/)
    await press(button(page, 'Voltar à jogada'), touch)
    await tap('button[data-power="paddle"]')
    await tap('[data-target="0"]')
    await tap('[data-shift="2"]')
    if (touch) {
      await button(page, 'Recolher cartão').tap()
      assert.match(await page.locator('.die-panel .card-reopen').innerText(), /Dado 3/)
      await tap('.die-panel .card-reopen')
    }
    await layout(page)
    assert.deepEqual(await practice(page), state)
    await tap('[data-confirm]')
    await button(page, 'Continuar').waitFor()
    const result = await practice(page)
    assert.equal(result.players[0].pos, 14)
    assert.equal(result.players[0].cash, 18)
    assert.deepEqual(result.circuit.city.players.treino.hand, ['jam'])
    const story = await inspect(13)
    assert.match(await story.innerText(), /Trânsito grátis/)
    await press(button(page, 'Voltar à história'), touch)
    assert.ok(await button(page, 'Continuar').isVisible())
    assert.deepEqual(await practice(page), result)
  } finally {
    await context.close()
  }
}

async function inspectCards(browser, options) {
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' })
  const touch = options.hasTouch
  try {
    const page = await open(context)
    const tap = selector => press(page.locator(selector), touch)
    const read = async (at) => {
      await tap('[data-space="' + at + '"]')
      const card = page.locator('[data-inspection="' + at + '"]')
      await card.waitFor()
      assert.ok(await card.locator('h2').innerText())
      assert.equal(await page.locator('[data-inspected]').getAttribute('data-space'), String(at))
      return card.innerText()
    }
    await page.goto(base + '/treino')
    await press(button(page, 'Iniciar treino'), touch)
    await turn(page, 0)
    const state = await diceFixture(page)
    assert.equal(state.circuit.size, undefined)
    assert.equal(await page.locator('[data-space][role="button"]').count(), 24)
    await tap('button[data-power="paddle"]')
    const info = page.locator('.picker-info')
    assert.match(await info.innerText(), /na mesma jogada/)
    assert.match(await info.innerText(), /Mercado.*Feira de artesanato.*Porto/)
    await press(button(page, 'Voltar'), touch)
    for (let i = 0; i < 24; i++) {
      const text = await read(i)
      assert.match(text, /moeda/)
      if (i === 7) assert.match(text, /\+10 moedas[\s\S]*−4 moedas/)
      if (i === 8) assert.match(text, /carta Trânsito/)
    }
    await page.keyboard.press('Escape')
    assert.ok(await button(page, 'Jogar dado').isEnabled())
    assert.deepEqual(await practice(page), state)

    state.players[0].pos = 5
    state.circuit.city.die = 3
    state.circuit.city.players.treino.hand = ['shield', 'boat']
    await resume(page, state)
    const details = page.locator('.die-info')
    await tap('button[data-power="shield"]')
    assert.match(await details.innerText(), /Quiosque de sucos ou na Horta comunitária/)
    assert.equal(await details.locator('.stop-balance span').innerText(), '20 → 20')
    await tap('button[data-power="boat"]')
    assert.match(await details.innerText(), /Torre de observação ou na Banca de lembranças/)
    assert.equal(await details.locator('.stop-balance span').innerText(), '20 → 18')
    assert.match(await details.innerText(), /→ Arena/)
    assert.deepEqual(await practice(page), state)

    state.round = 4
    state.players[0].pos = 15
    state.circuit.city.active = { event: 'submerged', owner: 'bot1', until: 3 }
    state.circuit.city.players.treino.hand = ['paddle', 'jam']
    await resume(page, state)
    await page.locator('[data-space="17"]').press('Enter')
    const dock = page.locator('[data-inspection="17"]')
    assert.match(await dock.innerText(), /2 moedas, como o Quiosque/)
    assert.match(await dock.innerText(), /só passa por aqui/)
    const withPaddle = await read(16)
    assert.match(withPaddle, /Com o Remo, recue 2 casas/)
    assert.match(withPaddle, /20 para 21/)
    assert.match(withPaddle, /ganha a carta Escudo/)
    await press(button(page, 'Voltar à jogada'), touch)
    await tap('button[data-power="jam"]')
    assert.match(await info.innerText(), /anda 3 casas.*gasta a carta ao confirmar/)
    assert.match(await info.innerText(), /ação extra · 0 moedas/)
    assert.match(await info.innerText(), /A carta Trânsito não volta sozinha.*Lanchonete ou na Feira da Banana/)
    await layout(page)
    await tap('[data-target="1"]')
    assert.match(await details.innerText(), /Bia ganha até 2 moedas a menos/)
    assert.match(await details.innerText(), /gasta a carta Trânsito e guarda o Remo/)
    assert.match(await read(18), /20 para 23/)
    await press(button(page, 'Voltar à jogada'), touch)
    assert.equal(await page.locator('[data-power="jam"]').getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await practice(page), state)
    await tap('[data-confirm]')
    await button(page, 'Continuar').waitFor()
    const end = await practice(page)
    assert.equal(end.players[0].pos, 18)
    assert.equal(end.players[0].cash, 23)
    assert.equal(end.circuit.city.players.bot1.jam, 'Você')
    assert.deepEqual(end.circuit.city.players.treino.hand, ['paddle'])
    assert.match(await page.locator('#story-body').innerText(), /Saldo de 20 para 23/)
    await read(8)
    await press(button(page, 'Voltar à história'), touch)
    await button(page, 'Continuar').waitFor()
    assert.deepEqual(await practice(page), end)
  } finally {
    await context.close()
  }
}

async function airport(browser) {
  const context = await browser.newContext({ ...mobile, reducedMotion: 'reduce' })
  try {
    const page = await open(context)
    await page.goto(base + '/treino')
    await button(page, 'Iniciar treino').tap()
    await turn(page, 0)
    const state = await diceFixture(page)
    state.players[0].pos = 1 // Seis casas até o Aeroporto.
    state.circuit.city.die = 6
    state.circuit.city.players.treino.hand = ['boat', 'shield']
    for (let i = 3; i < 6; i++) state.players.push({
      ...state.players[1], id: 'bot' + i, name: 'Participante de teste ' + i, color: i,
    })
    await resume(page, state)
    for (const [width, height] of [[320, 568], [568, 320], [375, 667], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await layout(page)
      assert.equal(await page.locator('.die-actions button').count(), 3)
      await button(page, 'Trânsito grátis').tap()
      await layout(page)
      assert.equal(await page.locator('[data-target]').count(), 5)
      await button(page, 'Voltar').tap()
    }
    await button(page, 'Trânsito grátis').tap()
    await page.locator('[data-target="4"]').tap()
    await page.locator('[data-confirm]').tap()
    await button(page, 'Continuar').waitFor()
    const after = await practice(page)
    assert.equal(after.circuit.city.players.bot4.jam, 'Você')
    assert.deepEqual(after.circuit.city.players.treino.hand, ['boat', 'shield'])
    assert.equal(await page.locator('.city-flights').count(), 0)
    assert.equal(await page.locator('.story-scene').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  } finally {
    await context.close()
  }
}

async function run() {
  const metrics = {}
  const chrome = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
  try {
    await specials(chrome, desktop)
    await specials(chrome, mobile)
    await online(chrome)
    await squareAtNight(chrome, mobile)
    await verticalTraining(chrome, desktop)
    await verticalTraining(chrome, mobile)
    await inspectCards(chrome, desktop)
    await inspectCards(chrome, mobile)
    metrics.dice = await diceTraining(chrome, desktop)
    metrics.diceMobile = await diceTraining(chrome, mobile)
    await airport(chrome)
    metrics.desktop = await training(chrome, desktop)
    metrics.mobile = await training(chrome, mobile)
    await nightActions(chrome)
    await closeGame(chrome)
  } finally {
    await chrome.close()
  }
  const safari = await webkit.launch()
  try {
    await specials(safari, phone)
    await squareAtNight(safari, phone)
    await verticalTraining(safari, phone)
    await inspectCards(safari, phone)
    metrics.diceWebkit = await diceTraining(safari, phone)
    await airport(safari)
    metrics.webkit = await training(safari, phone)
    await nightActions(safari)
  } finally {
    await safari.close()
  }
  assert.equal(errors, 0)
  console.log(JSON.stringify(metrics))
}

// Os erros do navegador podem conter o endereço da sala ou valores de formulário.
run().catch((error) => {
  const lines = Array.from(error.stack?.matchAll(/circuit-browser\.mjs:(\d+)/g) ?? [], m => Number(m[1]))
  console.error(JSON.stringify({ lines, errors }))
  process.exitCode = 1
})
