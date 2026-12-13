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
  await p.goto('http://127.0.0.1:8788/treino')
  await ready()
  assert.equal(await p.evaluate(() => window.peak()), -1)
  await tap('Som e música')
  await p.getByText('Maré de Belém').waitFor()
  await audible()
  await tap('Silenciar tudo')
  await quiet()
  // Monta a bifurcação com dois passos restantes em um treino isolado.
  await p.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('bdi:treino:v3'))
    g.lots[1] = { owner: 'treino', level: 0 }
    g.stage = 'route'
    g.last = { id: 'treino', dice: [2], from: 0, n: 1, path: [] }
    localStorage.setItem('bdi:treino:v3', JSON.stringify(g))
  })
  await p.reload()
  await ready()
  await tap('Som e música')
  await tap('Ativar som')
  await audible()
  await p.getByRole('slider', { name: 'Música' }).press('Home')
  await quiet()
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
  await reveal.getByRole('img', { name: '1 estrela' }).waitFor()
  assert.match(await reveal.innerText(), /R\$ 83/)
  await reveal.getByText('Concerto na floresta').waitFor()
  assert.deepEqual(
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem('bdi:treino:v3')).players.map((player) => player.pos),
    ),
    [2, 2, 2],
  )
  await audible()
  // Pula apenas os turnos dos dois robôs para a próxima visita, preservando as compras e melhorias.
  for (let level = 2; level <= 4; level++) {
    await p.evaluate(() => {
      const key = 'bdi:treino:v3'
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
    await reveal.getByRole('img', { name: level + ' estrelas' }).waitFor()
    assert.ok((await reveal.innerText()).includes(expected))
  }
  await tap('Raio-X')
  await tap('Mais realces')
  await tap('Donos')
  assert.equal(await button('Teatro Amazonas').locator('.price-tag .lit').count(), 3)
  await tap('3ª pessoa')
  await tap('Som e música')
  await p.getByRole('slider', { name: 'Música' }).press('End')
  await audible()
  await tap('Fechar')
  for (const [name, track] of [
    ['Marco Zero', 'Renda de sol'],
    ['Catedral de Brasília', 'Passeio entre arcos'],
    ['Edifício Copan', 'Varanda ao entardecer'],
  ]) {
    await tap('Casas do mapa')
    await p.locator('.map-list .row').filter({ hasText: name }).tap()
    await p.getByRole('dialog', { name }).waitFor()
    await tap('Som e música')
    await p.getByText(track).waitFor()
    await audible()
    await p.getByRole('dialog', { name: 'Som e música' }).getByRole('button', { name: 'Fechar' }).tap()
    await tap('Fechar')
  }
  await tap('Voltar ao início')
  await quiet()
  assert.deepEqual(errors, [])
  console.log(
    'OK · compra, melhorias, placa 3D por toque, Raio-X, quatro ilhas, passos, preferências e sinal de áudio.',
  )
} finally {
  await browser.close()
}
