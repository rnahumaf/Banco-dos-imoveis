import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { chromium, devices, webkit } from 'playwright'

const base = 'http://127.0.0.1:8788'
const practiceKey = 'bdi:jogo:local:treino:manaus:v2'
const desktop = { viewport: { width: 1280, height: 800 } }
const phone = devices['iPhone 13']
const mobile = { viewport: phone.screen, hasTouch: true, isMobile: true }
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const practice = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), practiceKey)
const failures = []

async function open(context) {
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', (error) => failures.push(error.name))
  return page
}

async function response(page, endpoint, perform) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url() === base + '/api/' + endpoint),
    perform(),
  ])
  assert.ok(res.ok(), endpoint + ' respondeu ' + res.status())
  return res.json()
}

async function register(page, name) {
  const form = page.getByRole('dialog', { name: 'Criar conta' })
  await form.getByLabel('Nome no jogo').fill(name)
  await form.getByLabel('E-mail').fill(randomUUID() + '@example.invalid')
  await form.locator('input[type=password]').fill(randomBytes(16).toString('hex'))
  await response(page, 'signup', () => click(form, 'Criar conta'))
}

async function selectDestination(page, tile, touch = false) {
  const press = (locator) => touch ? locator.tap() : locator.click()
  await press(button(page, 'Explorar'))
  await press(page.locator('[data-destination="' + tile + '"]'))
  await page.locator('[data-move="' + tile + '"]').waitFor()
}

// O cookie sobrevive à aba fechada. Cada pessoa usa um contexto de navegador diferente.
async function online(browser) {
  const host = await browser.newContext(desktop)
  const guest = await browser.newContext(mobile)
  try {
    const ana = await open(host)
    const bia = await open(guest)
    await ana.goto(base)
    await click(ana, 'Criar sala')
    await register(ana, 'Ana')
    const form = ana.getByRole('dialog', { name: 'Criar sala' })
    // Reproduz a criação feita por um cliente da V12. O circuito usa a API sem interceptação.
    await ana.route('**/api/create', async (route) => {
      const data = route.request().postDataJSON()
      assert.equal(data.world, 'circuit')
      await route.continue({ postData: JSON.stringify({ ...data, world: 'manaus' }) })
    }, { times: 1 })
    await form.getByLabel('Nome da sala').fill('Visita à Feira')
    assert.equal(await form.getByLabel('Rodadas').count(), 0)
    const created = await response(ana, 'create', () => click(form, 'Criar sala privada'))
    assert.equal(created.name, 'Visita à Feira')
    assert.equal(created.rounds, 0)
    assert.equal(created.manaus.version, 2)
    await ana.getByText('Jogadores (1/6)').waitFor()
    const url = base + '/sala/' + created.code
    assert.ok(ana.url() === url)
    await bia.goto(url)
    await click(bia, 'Não tem conta? Cadastre-se')
    const joined = await response(bia, 'join', () => register(bia, 'Bia'))
    assert.deepEqual(joined.players.map((p) => p.name), ['Ana', 'Bia'])
    await ana.getByText('Jogadores (2/6)').waitFor()
    const started = await response(ana, 'act', () => click(ana, 'Iniciar partida'))
    assert.equal(started.status, 'playing')
    await bia.locator('[data-manaus-header]').waitFor()
    await bia.close()
    assert.equal(started.manaus.remaining, 8)
    assert.equal(started.manaus.actions, 4)
    await ana.locator('[data-legacy]').click()
    await ana.locator('[data-dimension="Cultura"]').click()
    await ana.locator('[data-plan="casarao"] summary').click()
    const initiative = await response(ana, 'act', () => ana.locator('[data-project="casarao"]').click())
    assert.equal(initiative.manaus.actions, 3)
    assert.equal(initiative.manaus.projects[0].stage, 1)
    await selectDestination(ana, 1)
    const moved = await response(ana, 'act', () => ana.locator('[data-move="1"]').click())
    assert.equal(moved.players[0].pos, 1)
    const bought = await response(ana, 'act', () => ana.locator('[data-invest="buy"]').click())
    assert.equal(bought.lots[1].owner, joined.players[0].id)
    const passed = await response(ana, 'act', () => click(ana, 'Encerrar turno'))
    const back = await open(guest)
    const resumed = await response(back, 'join', () => back.goto(url))
    assert.equal(resumed.version, passed.version)
    assert.equal(resumed.turn, 1)
    assert.deepEqual(resumed.players, passed.players)
    assert.deepEqual(resumed.lots, passed.lots)
    assert.deepEqual(resumed.manaus.projects, initiative.manaus.projects)
    assert.equal(resumed.manaus.actions, 4)
    const recap = back.getByRole('dialog', { name: 'Desde sua última vez' })
    await recap.getByText('Ciclo 1 · Sua vez').waitFor()
    await button(recap, 'Explorar').tap()
    await recap.waitFor({ state: 'hidden' })
    await selectDestination(back, 2, true)
    const next = await response(back, 'act', () => back.locator('[data-move="2"]').tap())
    assert.equal(next.turn, 1)
    assert.equal(next.manaus.remaining, 7)
    const closed = await response(back, 'act', () => button(back, 'Encerrar turno').tap())
    assert.equal(closed.round, 2)
    assert.equal(closed.turn, 0)
    // A própria consulta periódica precisa devolver o turno à primeira aba.
    await button(ana, 'Ações aqui').waitFor({ timeout: 35_000 })
    await ana.getByRole('button', { name: /Banca da Feira.*Ciclo 2/ }).waitFor()
    const current = await response(ana, 'join', () => ana.reload())
    assert.equal(current.version, closed.version)
    assert.deepEqual(current.players, closed.players)
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
}

// Um callback de animação sem desenho não conta como quadro. A latência termina
// no primeiro envio de geometria após o clique, antes da apresentação na tela.
function watchScene() {
  const frames = []
  const inputs = []
  let frame = 0
  let clicked
  function tick() {
    frame++
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.addEventListener('click', (event) => {
    if (event.target.closest('button')) clicked = performance.now()
  }, true)
  const gl = WebGL2RenderingContext.prototype
  for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = gl[method]
    gl[method] = function (...args) {
      const previous = frames.at(-1)
      if (previous?.frame === frame) previous.draws++
      else if (this.canvas.isConnected && this.canvas.closest('.manaus-city')) {
        const at = performance.now()
        if (clicked !== undefined) {
          inputs.push(at - clicked)
          clicked = undefined
        }
        frames.push({ frame, at, draws: 1 })
      }
      return draw.apply(this, args)
    }
  }
  window.sceneMeter = { frames, inputs }
}

const round = (n) => Math.round(n * 10) / 10
function sample(frames) {
  assert.ok(frames.length >= 2, 'A cena não produziu quadros suficientes')
  const intervals = frames.slice(1).map((f, i) => f.at - frames[i].at).sort((a, b) => a - b)
  const percentile = (n) => round(intervals[Math.ceil(intervals.length * n) - 1])
  return {
    fps: round(1000 * intervals.length / (frames.at(-1).at - frames[0].at)),
    p50ms: percentile(0.5),
    p95ms: percentile(0.95),
    maxMs: percentile(1),
    over33msPct: round(100 * intervals.filter((v) => v > 33.34).length / intervals.length),
    draws: round(frames.reduce((sum, f) => sum + f.draws, 0) / frames.length),
  }
}

async function layout(page) {
  await page.evaluate(() => document.fonts.ready)
  const issues = await page.evaluate(() => {
    const errors = []
    if (document.documentElement.scrollWidth > innerWidth + 1) errors.push('rolagem horizontal')
    if (document.documentElement.scrollHeight > innerHeight + 1) errors.push('rolagem vertical')
    const controls = '[data-manaus-header] button, [data-manaus-zoom] button, [data-manaus-panel] nav button'
    for (const button of document.querySelectorAll(controls)) {
      const box = button.getBoundingClientRect()
      if (!box.width || !box.height) continue
      const label = button.getAttribute('aria-label') ?? button.innerText
      if (box.x < -1 || box.y < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
        errors.push('fora da tela · ' + label)
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      if (!button.contains(hit)) errors.push('encoberto · ' + label)
    }
    return errors
  })
  const { width, height } = page.viewportSize()
  assert.deepEqual(issues, [], 'Controles em ' + width + ' × ' + height + ' · ' + issues.join(', '))
}

async function loading(page) {
  await page.locator('[data-manaus-header]').waitFor()
  await page.waitForFunction(() => window.sceneMeter.frames.length > 2)
  return page.evaluate(() => {
    const canvas = document.querySelector('.manaus-city canvas')
    return {
      firstFrameMs: Math.round(window.sceneMeter.frames[0].at),
      drawingBuffer: [canvas.width, canvas.height],
      transferredKiB: Math.round(performance.getEntriesByType('resource')
        .reduce((sum, item) => sum + item.transferSize, 0) / 1024),
    }
  })
}

async function zoom(page, tap, session) {
  const theater = page.locator('button[data-place="2"]')
  await theater.waitFor()
  const before = await theater.evaluate((button) => button.style.transform)
  if (session) {
    // Mantém os dois contatos sobre a área livre da cidade durante a pinça.
    const [left, right] = await page.evaluate(() => {
      for (let y = 165; y < innerHeight / 2; y += 10) {
        const pair = [{ x: 132, y, id: 1 }, { x: 258, y, id: 2 }]
        if (pair.every((p) => document.elementFromPoint(p.x, p.y)?.closest('canvas'))) return pair
      }
      throw new Error('Não há espaço na cidade para o gesto de zoom.')
    })
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', left)
    await touch('touchStart', left, right)
    await touch('touchMove', { ...left, x: 114 }, { ...right, x: 276 })
    await touch('touchEnd')
  } else await tap('Aproximar')
  await page.waitForFunction((original) =>
    document.querySelector('button[data-place="2"]').style.transform !== original, before)
}

async function training(browser, settings, cpu) {
  const context = await browser.newContext(settings)
  try {
    const page = await open(context)
    const session = cpu ? await context.newCDPSession(page) : null
    if (session) await session.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const heap = async () => session ? round((await session.send('Runtime.getHeapUsage')).usedSize / 1048576) : null
    const press = (locator) => settings.hasTouch ? locator.tap() : locator.click()
    const tap = (name) => press(button(page, name))
    const mark = () => page.evaluate(() => window.sceneMeter.frames.length)
    const since = async (index) =>
      sample(await page.evaluate((start) => window.sceneMeter.frames.slice(start), index))
    await page.addInitScript(watchScene)
    await page.goto(base + '/treino/legado')
    await tap('Iniciar treino')
    const cold = await loading(page)
    await button(page, 'Ações aqui').waitFor()
    assert.equal(await page.getByText('Lançar dados').count(), 0)
    await layout(page)
    // Janelas fixas de medição para a cena em repouso e em movimento.
    const idleStart = await mark()
    await page.waitForTimeout(3500)
    const idle = await since(idleStart)
    const beforeMiB = await heap()
    const movingStart = await mark()
    await zoom(page, tap, settings.hasTouch && session)
    await page.waitForTimeout(800)
    for (const name of ['Afastar', 'Mapa de Manaus', 'Centralizar no meu personagem']) {
      await tap(name)
      await page.waitForTimeout(800)
    }
    const moving = await since(movingStart)
    const bufferAfterMotion = await page.locator('.manaus-city canvas')
      .evaluate((canvas) => [canvas.width, canvas.height])
    await press(page.locator('[data-legacy]'))
    await press(page.locator('[data-dimension="Cultura"]'))
    await press(page.locator('[data-plan="casarao"] summary'))
    await page.locator('[data-project="casarao"]').waitFor()
    await layout(page)
    await tap('Fechar ficha')
    const start = await practice(page)
    assert.equal(start.manaus.remaining, 8)
    assert.equal(start.manaus.actions, 4)
    assert.equal(start.version, 1)
    await tap('Ações aqui')
    await press(page.locator('[data-resident="0"] summary'))
    await press(page.locator('[data-resident="0"] button').first())
    await page.locator('[data-resident="0"] button[aria-expanded=true] + p').waitFor()
    assert.deepEqual(await practice(page), start)
    await tap('Fechar ficha')
    await press(page.locator('button[data-place="2"]'))
    await button(page, 'Ir ao Teatro').waitFor()
    await layout(page)
    if (!settings.hasTouch) {
      await page.keyboard.press('Escape')
      await page.locator('[data-move="2"]').waitFor({ state: 'hidden' })
    }
    await selectDestination(page, 1, settings.hasTouch)
    assert.equal((await practice(page)).version, start.version)
    await press(page.locator('[data-move="1"]'))
    await page.locator('[data-invest="buy"]').waitFor()
    const moved = await practice(page)
    assert.equal(moved.players[0].pos, 1)
    assert.equal(moved.manaus.remaining, start.manaus.remaining - 1)
    await press(page.locator('[data-invest="buy"]'))
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).lots[1]?.owner === 'treino', practiceKey)
    const bought = await practice(page)
    assert.equal(bought.players[0].cash, moved.players[0].cash - 220)
    assert.equal(bought.manaus.actions, 2)
    await tap('Entrar')
    await tap('Sair')
    await press(page.locator('[data-experience="feira"]'))
    await press(page.locator('[data-choice="0"]'))
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).manaus.visited === 'feira', practiceKey)
    const visited = await practice(page)
    assert.equal(visited.players[0].cash, bought.players[0].cash + 40)
    assert.equal(visited.manaus.actions, 1)
    const afterMiB = await heap()
    const inputs = await page.evaluate(() => window.sceneMeter.inputs)
    assert.ok(inputs.length > 2)
    const startToDrawMs = round(inputs.shift())
    const clickToDrawMs = inputs.map(round)
    await page.reload()
    const warm = await loading(page)
    assert.deepEqual(await practice(page), visited)
    await page.getByRole('button', { name: /Banca da Feira.*Ciclo 1/ }).waitFor()
    for (const name of ['Imóveis', 'Eventos', 'Contratos', 'Menu']) {
      await tap(name)
      await page.getByRole('region', { name, exact: true }).waitFor()
      await layout(page)
    }
    await tap('Fechar ficha')
    if (!session) {
      for (const [width, height] of [[844, 390], [768, 1024], [320, 568], [390, 844]]) {
        await page.setViewportSize({ width, height })
        await page.waitForFunction((h) => visualViewport.height === h, height)
        await layout(page)
      }
    }
    await tap('Menu')
    await tap('Reiniciar treino')
    await tap('Iniciar treino')
    await button(page, 'Ações aqui').waitFor()
    const fresh = await practice(page)
    assert.equal(fresh.version, visited.version + 1)
    assert.equal(fresh.players[0].pos, 0)
    assert.deepEqual(fresh.lots, {})
    console.log(JSON.stringify({
      engine: browser.browserType().name(), version: browser.version(), ...settings.viewport, cpu,
      cold, warm, idle, moving, bufferAfterMotion, beforeMiB, afterMiB, startToDrawMs, clickToDrawMs,
    }))
  } finally {
    await context.close()
  }
}

// Percurso reproduzível no treino, sem modificar a sala ou o saldo em disco.
async function riverTrip(browser) {
  const context = await browser.newContext(desktop)
  try {
    const page = await open(context)
    await page.goto(base + '/treino/legado')
    await click(page, 'Iniciar treino')
    await page.locator('.manaus-city canvas[data-ready]').waitFor()
    const streets = page.locator('.manaus-avenue:visible')
    assert.deepEqual(await streets.allTextContents(), ['Av. Constantino Nery', 'Av. Djalma Batista', 'Av. das Torres'])
    await page.getByRole('button', { name: /8 pontos de deslocamento · 4 PA/ }).waitFor()
    const initial = await practice(page)
    const center = async (selector) => {
      const box = await page.locator(selector).boundingBox()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const pawn = await center('[data-avatar]')
    const stall = await center('[data-place="1"]')
    await page.mouse.move(pawn.x, pawn.y)
    await page.mouse.down()
    await page.mouse.move(stall.x + 40, stall.y + 30, { steps: 10 })
    await page.mouse.up()
    await page.locator('[data-move="1"]').waitFor()
    assert.deepEqual(await practice(page), initial)
    await page.locator('[data-move="1"]').click()
    await page.locator('[data-invest="buy"]').click()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).lots[1]?.owner === 'treino', practiceKey)
    await selectDestination(page, 11)
    await page.locator('.manaus-signs .water .path').waitFor()
    await page.locator('[data-move="11"]').click()
    await page.locator('[data-experience="encontro"]').click()
    const arrived = await practice(page)
    assert.equal(arrived.players[0].cash, initial.players[0].cash - 220 - 40)
    assert.equal(arrived.players[0].pos, 11)
    assert.equal(arrived.manaus.remaining, 2)
    assert.equal(arrived.manaus.actions, 2)
    await page.locator('[data-choice="0"]').click()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).manaus.visited === 'encontro', practiceKey)
    const visited = await practice(page)
    assert.equal(visited.players[0].cash, arrived.players[0].cash + 45)
    assert.equal(visited.manaus.actions, 1)
    assert.equal(visited.manaus.journals.treino.reputation, 1)
    await click(page, 'Encerrar turno')
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).turn === 1, practiceKey)
    const rivers = page.locator('.manaus-river:visible')
    await rivers.nth(1).waitFor()
    assert.deepEqual(await rivers.allTextContents(), ['Rio Negro', 'Rio Solimões'])
  } finally {
    await context.close()
  }
}

const chrome = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  await training(chrome, desktop, 1)
  await training(chrome, mobile, 4)
  await riverTrip(chrome)
  await online(chrome)
} finally {
  await chrome.close()
}
const safari = await webkit.launch()
try {
  await training(safari, phone, null)
} finally {
  await safari.close()
}
assert.deepEqual(failures, [])
console.log('OK · treino, câmera, compra, feira, passeio fluvial, projeto, reconexão e troca de ciclo.')
