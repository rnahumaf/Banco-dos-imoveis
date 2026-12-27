import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// O navegador pode disparar requestAnimationFrame sem que o motor desenhe nada.
// Contamos só os quadros em que a cena de jogo enviou comandos de desenho ao WebGL.
function watchScene() {
  const frames = []
  const inputs = []
  let frame = 0
  let pressed
  function tick() {
    frame++
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyV') return
    pressed = {
      at: event.timeStamp,
      view: document.querySelector('.aerial .map-stage') ? 'chase' : 'aerial',
    }
  }, true)
  const gl = WebGL2RenderingContext.prototype
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = gl[name]
    gl[name] = function (...args) {
      const previous = frames.at(-1)
      if (previous?.frame === frame) previous.calls++
      else if (this.canvas.isConnected && this.canvas.closest('.map-stage')) {
        const at = performance.now()
        frames.push({ frame, at, calls: 1 })
        if (pressed && this.canvas.closest('.' + pressed.view)) {
          inputs.push(at - pressed.at)
          pressed = undefined
        }
      }
      return draw.apply(this, args)
    }
  }
  window.sceneMeter = { frames, inputs }
}
const round = (n) => Math.round(n * 10) / 10
function sample(frames) {
  assert.ok(frames.length > 1, 'A amostra precisa ter pelo menos dois quadros WebGL')
  const intervals = frames.slice(1).map(({ at }, i) => at - frames[i].at).sort((a, b) => a - b)
  const p = (n) => round(intervals[Math.ceil(intervals.length * n) - 1])
  return {
    fps: round(1000 * intervals.length / (frames.at(-1).at - frames[0].at)),
    p50ms: p(0.5),
    p95ms: p(0.95),
    maxMs: p(1),
    over33msPct: round(100 * intervals.filter((dt) => dt > 33.34).length / intervals.length),
    draws: round(frames.reduce((n, f) => n + f.calls, 0) / frames.length),
  }
}
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [width, height, cpu] of [[1280, 800, 1], [390, 844, 4]]) {
    const touch = cpu !== 1
    const page = await browser.newPage({
      viewport: { width, height }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch,
    })
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const heap = async () => round((await session.send('Runtime.getHeapUsage')).usedSize / 1048576)
    await page.addInitScript(watchScene)
    await page.goto('http://127.0.0.1:8788/treino/classico')
    const training = page.getByRole('dialog', { name: 'Treino', exact: true })
    await training.getByRole('button', { name: 'Iniciar treino', exact: true }).click()
    const ready = async () => {
      await page.locator('.map-stage.detailed:not(.launch)').waitFor()
      await page.waitForFunction(() => window.sceneMeter.frames.length >= 2)
      return page.evaluate(() => ({
        firstFrameMs: Math.round(window.sceneMeter.frames[0].at),
        transferredKiB: Math.round(performance.getEntriesByType('resource')
          .reduce((total, entry) => total + entry.transferSize, 0) / 1024),
      }))
    }
    const cold = await ready()
    await page.waitForTimeout(1500)
    const measure = async (start) => sample(await page.evaluate(
      (from) => window.sceneMeter.frames.filter((f) => f.at > from), start,
    ))
    const start = await page.evaluate(() => performance.now())
    await page.waitForTimeout(5000)
    const street = await measure(start)
    const heapStreetMiB = await heap()
    const turn = await page.evaluate(() => performance.now())
    for (let i = 1; i <= 6; i++) {
      await page.keyboard.press('v')
      await page.waitForFunction((n) => window.sceneMeter.inputs.length === n, i)
      // Janela de amostragem que inclui o deslocamento até a câmera de destino.
      await page.waitForTimeout(1000)
    }
    const camera = await measure(turn)
    const inputToDrawMs = (await page.evaluate(() => window.sceneMeter.inputs)).map(round)
    const heapCameraMiB = await heap()
    await page.reload()
    const warm = await ready()
    await page.evaluate(() => {
      const key = 'bdi:jogo:local:treino:v3'
      const g = JSON.parse(localStorage.getItem(key))
      g.stage = 'explore'
      g.walk = { tiles: [1, 2, 3, 4, 5, 6], index: 0 }
      g.players[0].pos = 1
      g.last = { id: 'treino', n: 1, dice: [4, 2], steps: 6, from: 0, path: [], free: true }
      localStorage.setItem(key, JSON.stringify(g))
    })
    await page.reload()
    await ready()
    const click = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
    await click('Casas liberadas')
    await click(/6 · Pelourinho/)
    await click('Caminhar até lá')
    await page.locator('dialog[open]').waitFor({ state: 'hidden' })
    const departure = await page.evaluate(() => performance.now())
    await page.locator('.street-label').filter({ hasText: 'Pelourinho' }).waitFor()
    await page.getByRole('button', { name: 'Interagir', exact: true }).waitFor()
    const walking = await measure(departure)
    console.log(JSON.stringify({
      chrome: browser.version(), width, height, cpu, cold, warm, street, camera,
      walking, heapStreetMiB, heapCameraMiB, inputToDrawMs,
    }))
    await page.close()
  }
} finally {
  await browser.close()
}
