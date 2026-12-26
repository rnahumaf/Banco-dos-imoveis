import assert from 'node:assert/strict'
import { webkit, devices } from 'playwright'

// WebKit com perfil móvel. Os eventos sintéticos verificam o bloqueio nas bordas, sem um iPhone físico.
const browser = await webkit.launch()
try {
  // O perfil padrão reserva 180 px para as barras do navegador. O app instalado usa a tela toda.
  const phone = devices['iPhone 13']
  const p = await browser.newPage({ ...phone, viewport: phone.screen, deviceScaleFactor: 1 })
  p.setDefaultTimeout(12000)
  const failures = []
  p.on('pageerror', (e) => failures.push(e.message))
  const tap = (name) => p.getByRole('button', { name, exact: true }).tap()
  await p.goto('http://127.0.0.1:8788/treino/classico')
  await p.getByRole('dialog', { name: 'Treino', exact: true }).waitFor()
  await tap('Iniciar treino')
  await p.locator('.street-view').waitFor()
  await tap('Menu da partida')
  await tap('Painel da partida')
  await p.locator('.map-stage:not(.launch)').waitFor()
  await p.evaluate(() => document.fonts.ready)
  const edges = () =>
    p.evaluate(() => {
      const root = document.scrollingElement,
        panel = document.querySelector('.game-panel')
      function gesture(target, y, dy) {
        function fire(kind, cy) {
          const event = new Event(kind, { cancelable: true, bubbles: true })
          Object.defineProperty(event, 'touches', { value: [{ identifier: 1, clientX: 83, clientY: cy }] })
          return !target.dispatchEvent(event)
        }
        fire('touchstart', y)
        return fire('touchmove', y + dy)
      }
      panel.scrollTop = 0
      const first = gesture(panel, 362, 80),
        inward = gesture(panel, 409, -80)
      panel.scrollTop = panel.scrollHeight
      const last = gesture(panel, 430, -50),
        back = gesture(panel, 460, 60)
      const map = gesture(document.querySelector('.map-stage'), 160, 82)
      const screen = [
        window.scrollY,
        root.scrollHeight,
        innerHeight,
        document.querySelector('#root').scrollTop,
      ]
      panel.scrollTop = 0
      return { first, inward, last, back, map, screen }
    })

  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [768, 1024],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height })
    // Na rotação, o WebKit atualiza innerHeight antes da área visível.
    await p.waitForFunction((h) => window.innerHeight === h && window.visualViewport.height === h, height)
    assert.deepEqual(await edges(), {
      first: true,
      inward: false,
      last: true,
      back: false,
      map: true,
      screen: [0, height, height, 0],
    })
    const stage = await p.locator('.map-stage').boundingBox()
    const panel = await p.locator('.game-panel').boundingBox()
    assert.ok(stage.height > 200 && stage.width > 200)
    assert.ok(panel.y + panel.height <= height + 1)
    assert.ok(panel.x >= stage.x + stage.width - 1 || panel.y >= stage.y + stage.height - 1)
  }
  await tap('Casas do mapa')
  await p.getByText('Como ler o piso').waitFor()
  await tap('Fechar')
  await tap('Raio-X')
  await tap('Expandir mapa')
  assert.equal((await p.locator('.map-stage').boundingBox()).height, 568)
  await tap('Visão geral')
  await p.waitForFunction(() => document.querySelectorAll('[data-stop]:not([hidden])').length === 36)
  assert.equal(await p.locator('[data-person]').count(), 3)
  await tap('Teatro Amazonas')
  await p.getByRole('dialog', { name: 'Teatro Amazonas' }).waitFor()
  await tap('Fechar')
  await tap('Voltar ao jogo')
  await tap('3ª pessoa')
  await tap('Passeio')
  await tap('OK')
  await p.getByRole('button', { name: 'Seguir à direita' }).waitFor()
  await tap('Seguir à direita')
  await p.locator('.walk-rail').waitFor()
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((h) => window.visualViewport.height === h, height)
    for (const selector of [
      '.map-stage',
      '.vision',
      '.walk-rail',
      '.street-foot',
      '.street-head',
      '.street-label',
    ]) {
      const box = await p.locator(selector).boundingBox()
      assert.ok(
        box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
        selector + ' em ' + width,
      )
    }
    await tap('Mochila')
    await p.getByRole('dialog', { name: 'Minha mochila' }).waitFor()
    await tap('Fechar')
    await tap('Superior')
    await tap('Raio-X')
    const counter = await p.getByRole('button', { name: 'Posições dos jogadores' }).boundingBox()
    assert.ok(counter.x >= 0 && counter.x + counter.width <= width + 1)
    await tap('Posições dos jogadores')
    const roster = await p.getByRole('group', { name: 'Localizar jogadores' }).boundingBox()
    assert.ok(roster.x >= 0 && roster.x + roster.width <= width + 1)
    assert.ok(roster.y + roster.height <= height + 1)
    await tap('Fechar posições')
    await tap('3ª pessoa')
  }
  await tap('Interagir')
  await p.locator('.speech-card').waitFor()
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [768, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((h) => visualViewport.height === h, height)
    const dialog = p.locator('.speech-card')
    const box = await dialog.boundingBox()
    const button = await p.getByRole('button', { name: 'OK', exact: true }).boundingBox()
    assert.ok(
      box.x >= 0 &&
        box.x + box.width <= width + 1 &&
        button.y + button.height <= height &&
        button.height >= 44,
    )
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
  }
  await tap('OK')
  await p.locator('dialog .street-actions').waitFor()
  assert.deepEqual(failures, [])
  console.log(
    'OK · WebKit móvel, rolagem interna, bordas, rotação, mapa expandido, legenda, ficha e passeio.',
  )
} finally {
  await browser.close()
}
