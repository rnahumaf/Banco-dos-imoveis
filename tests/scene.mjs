import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  // Mede só a saída do jogo no próprio navegador, sem gravar áudio nem usar microfone.
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination && !window.meter) {
        const meter = (window.meter = this.context.createAnalyser())
        meter.fftSize = 4096
        connect.call(this, meter)
      }
      if (this instanceof StereoPannerNode) window.steps.push(this.pan.value)
      return connect.call(this, node, ...args)
    }
    // Cada fonte Web Audio só pode iniciar uma vez. Os efeitos curtos não usam repetição.
    const start = AudioBufferSourceNode.prototype.start
    window.musicLoops = { started: 0, ended: 0 }
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args)
      if (this.loop) {
        window.musicLoops.started++
        this.addEventListener('ended', () => window.musicLoops.ended++)
      }
      return result
    }
    window.steps = []
    window.peak = () => {
      if (!window.meter) return -1
      const data = new Float32Array(window.meter.fftSize)
      window.meter.getFloatTimeDomainData(data)
      return data.reduce((peak, n) => Math.max(peak, Math.abs(n)), 0)
    }
  })
  const button = (name) => p.getByRole('button', { name, exact: true })
  const tap = (name) => button(name).tap()
  const ready = () => p.locator('.map-stage.detailed:not(.launch)').waitFor()
  const audible = () => p.waitForFunction(() => window.peak() > 0.003)
  const quiet = () => p.waitForFunction(() => window.peak() >= 0 && window.peak() < 0.00001)
  const continuous = async () => {
    await p.waitForFunction(() => window.musicLoops.started > 0)
    assert.deepEqual(await p.evaluate(() => window.musicLoops), { started: 1, ended: 0 })
  }
  const sound = p.getByRole('dialog', { name: 'Som e música' })
  await p.goto('http://127.0.0.1:8788/treino/classico')
  const training = p.getByRole('dialog', { name: 'Treino', exact: true })
  await training.waitFor()
  assert.equal(await p.evaluate(() => window.peak()), -1)
  const picker = training.getByRole('group', { name: 'Seu personagem' })
  assert.equal(await picker.getByRole('button').count(), 6)
  await picker.getByRole('button', { name: 'Onça', exact: true }).tap()
  await picker.getByRole('button', { name: 'Onça', exact: true, pressed: true }).waitFor()
  await tap('Iniciar treino')
  await p.locator('.street-view').waitFor()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('bdi:jogo:local:treino:v3')).players[0].avatar), 2)
  await tap('Menu da partida')
  await tap('Painel da partida')
  await ready()
  await tap('Som e música')
  await sound.getByText('Calçada', { exact: true }).waitFor()
  await continuous()
  await audible()
  await tap('Silenciar tudo')
  await quiet()
  await continuous()
  await tap('Ativar som')
  await audible()
  await continuous()
  await tap('Silenciar tudo')
  await quiet()
  // Monta a bifurcação com dois passos restantes em um treino isolado.
  await p.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('bdi:jogo:local:treino:v3'))
    g.lots[1] = { owner: 'treino', level: 0 }
    g.stage = 'route'
    g.last = { id: 'treino', dice: [2], from: 0, n: 1, path: [] }
    localStorage.setItem('bdi:jogo:local:treino:v3', JSON.stringify(g))
  })
  await p.reload()
  await ready()
  await tap('Som e música')
  await tap('Ativar som')
  await continuous()
  await audible()
  await p.getByRole('slider', { name: 'Música' }).press('Home')
  await quiet()
  await continuous()
  await tap('Fechar')
  await tap('Esquerda')
  await p.waitForFunction(() => window.steps.length > 0)
  await audible()
  await button('Comprar').waitFor()
  const steps = await p.evaluate(() => window.steps)
  assert.ok(steps.length >= 4 && steps.length <= 8)
  assert.ok(steps.some((v) => v < 0) && steps.some((v) => v > 0))
  await p.locator('.offering p').filter({ hasText: 'Aluguel R$ 83 com o par' }).waitFor()
  await p.locator('.turn .attraction').filter({ hasText: 'até 5 casas' }).waitFor()
  await button('Passar').waitFor()
  await tap('Comprar')
  const reveal = p.locator('.deed-reveal')
  await reveal.getByText('Concerto na floresta').waitFor()
  await p.locator('.cinema button:enabled').waitFor()
  await p.touchscreen.tap(80, 360)
  await audible()
  await reveal.getByRole('img', { name: '1 estrela' }).waitFor()
  assert.match(await reveal.innerText(), /R\$ 83/)
  await reveal.getByText('Casa cheia').waitFor()
  // Supera o intervalo de decisão do robô. O relógio da animação já parou.
  const savedTurn = () => p.evaluate(() => localStorage.getItem('bdi:jogo:local:treino:v3'))
  const atTheater = await savedTurn()
  await p.waitForTimeout(2200)
  assert.equal(await savedTurn(), atTheater)
  assert.ok(await reveal.getByText('Casa cheia').isVisible())
  assert.deepEqual(
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem('bdi:jogo:local:treino:v3')).players.map((player) => player.pos),
    ),
    [2, 2, 2],
  )
  await tap('OK')
  // Pula apenas os turnos dos dois robôs para a próxima visita, preservando as compras e melhorias.
  for (let level = 2; level <= 4; level++) {
    await p.evaluate(() => {
      const key = 'bdi:jogo:local:treino:v3'
      const g = JSON.parse(localStorage.getItem(key))
      g.turn = 0
      g.stage = 'manage'
      g.improved = false
      localStorage.setItem(key, JSON.stringify(g))
    })
    await p.reload()
    await ready()
    assert.equal(await p.evaluate(() => localStorage.getItem('bdi:music')), '0')
    const panel = p.locator('.turn')
    assert.equal(await panel.locator('.rating .lit').count(), level - 1)
    if (level === 4) {
      assert.equal(await panel.getByRole('button', { name: /Melhorar/ }).count(), 0)
      await p.touchscreen.tap(235, 184)
      const dialog = p.getByRole('dialog', { name: 'Teatro Amazonas' })
      await dialog.getByRole('img', { name: '3 estrelas' }).waitFor()
      await tap('Fechar')
      break
    }
    const expected = level === 2 ? 'R$ 165' : 'R$ 248'
    await panel
      .locator('.attraction')
      .filter({ hasText: 'até ' + (level + 4) + ' casas' })
      .waitFor()
    await panel.locator('.upgrade-preview').filter({ hasText: expected }).waitFor()
    await panel.getByRole('button', { name: /Melhorar/ }).tap()
    if (level === 3) {
      const skip = button('Pular animação')
      const bounds = await skip.boundingBox()
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390 && bounds.height >= 44)
      await skip.tap()
    }
    await reveal.getByText('Concerto na floresta').waitFor()
    await tap('OK')
    await reveal.getByRole('img', { name: level + ' estrelas' }).waitFor()
    assert.ok((await reveal.innerText()).includes(expected))
    await tap('OK')
  }
  await tap('Raio-X')
  await tap('Mais realces')
  await tap('Donos')
  assert.equal(await button('Teatro Amazonas').locator('.price-tag .lit').count(), 3)
  await tap('3ª pessoa')
  await tap('Som e música')
  const music = p.getByRole('slider', { name: 'Música' })
  await music.press('End')
  await continuous()
  await audible()
  await music.press('Home')
  await quiet()
  await continuous()
  await music.press('End')
  await audible()
  await continuous()
  await tap('Fechar')
  for (const name of ['Marco Zero', 'Catedral de Brasília', 'Edifício Copan']) {
    await tap('Casas do mapa')
    await p.locator('.map-list .row').filter({ hasText: name }).tap()
    await p.getByRole('dialog', { name }).waitFor()
    await tap('Som e música')
    await sound.getByText('Calçada', { exact: true }).waitFor()
    await audible()
    await continuous()
    await sound.getByRole('button', { name: 'Fechar' }).tap()
    await tap('Fechar')
  }
  // Um gesto no piso e um giro de câmera simultâneo não trocam o cenário.
  await p.evaluate(() => {
    const key = 'bdi:jogo:local:treino:v3'
    const room = JSON.parse(localStorage.getItem(key))
    room.stage = 'explore'
    room.walk = { tiles: [1, 2, 3, 4, 5, 6], index: 1 }
    room.players.forEach((player, i) => {
      player.pos = i === 0 ? 2 : 0
    })
    room.last = { id: 'treino', n: 11, dice: [4, 2], steps: 6, from: 0, path: [], free: true }
    room.lots = {}
    localStorage.setItem(key, JSON.stringify(room))
  })
  await p.reload()
  await ready()
  const canvas = await p.locator('canvas').elementHandle()
  await button('Conversar com Lia').waitFor()
  const touch = await p.context().newCDPSession(p)
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  // O toque no corpo do visitante deve conduzi-lo sem chamar o direcional,
  // girar a câmera ou abrir uma ficha ao soltar. A sala grava uma vez por chegada.
  const actor = { x: 176, y: 421, id: 3 }
  const version = JSON.parse(await savedTurn()).version
  for (const [sign, index, place] of [
    [1, 2, 'Festival de balões'],
    [-1, 1, 'Teatro Amazonas'],
  ]) {
    await send('touchStart', actor)
    await send('touchMove', { ...actor, x: actor.x + sign * 116, y: actor.y + sign * 29 })
    await p.locator('.street-label').filter({ hasText: place }).waitFor()
    assert.equal(await p.locator('[data-stick]').isVisible(), false)
    await send('touchEnd')
    const saved = JSON.parse(await savedTurn())
    assert.equal(saved.walk.index, index)
    assert.equal(saved.version, version + (sign === 1 ? 1 : 2))
    assert.equal(await p.locator('.inspect').count(), 0)
  }
  const start = { x: 92, y: 492, id: 1 }
  const view = { x: 325, y: 462, id: 2 }
  await send('touchStart', start)
  await send('touchStart', start, view)
  await send('touchMove', { x: 156, y: 520, id: 1 }, { ...view, y: 493 })
  await p.locator('[data-stick]:visible').waitFor()
  await p.locator('.street-label').filter({ hasText: 'Festival de balões' }).waitFor()
  await send('touchEnd')
  await p.locator('[data-stick]').waitFor({ state: 'hidden' })
  await touch.detach()
  await tap('Superior')
  await p.locator('.aerial').waitFor()
  await tap('Raio-X')
  await button('Posições dos jogadores').waitFor()
  await p.keyboard.press('v')
  await p.locator('.chase').waitFor()
  await tap('Casas liberadas')
  const beforeInspection = await savedTurn()
  await p.getByRole('button', { name: /4 · Festival de balões/ }).tap()
  await button('Caminhar até lá').waitFor()
  assert.equal(await savedTurn(), beforeInspection)
  await tap('Caminhar até lá')
  await button('Conversar com Bento').waitFor()
  await p.keyboard.press('f')
  await p.locator('.speech-card').getByRole('heading', { name: 'Fitas da festa' }).waitFor()
  await p.locator('.cinema button:enabled').waitFor()
  await p.keyboard.press('Enter')
  await p.getByRole('dialog', { name: /Bento/ }).waitFor()
  await tap('Fechar')
  await tap('Casas liberadas')
  await p.getByRole('button', { name: /3 · Teatro Amazonas/ }).tap()
  await tap('Caminhar até lá')
  await button('Conversar com Lia').waitFor()
  await tap('Menu da partida')
  await tap('Painel da partida')
  await tap('Fechar painel')
  assert.ok(await canvas.evaluate((c) => c === document.querySelector('canvas')))
  await continuous()
  await tap('Menu da partida')
  await tap('Voltar ao início')
  await quiet()
  await p.waitForFunction(() => window.musicLoops.ended > 0)
  assert.deepEqual(await p.evaluate(() => window.musicLoops), { started: 1, ended: 1 })
  assert.deepEqual(errors, [])
  console.log(
    'OK · treino, compra, melhorias, placa 3D por toque, Raio-X, quatro bairros, passos, trilha contínua, arrasto, toque simultâneo, câmera única e conversa.',
  )
} finally {
  await browser.close()
}
