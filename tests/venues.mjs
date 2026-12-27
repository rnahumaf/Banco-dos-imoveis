import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// O treino isolado permite repetir a mesma visita após uma rotação e uma recarga.
const key = 'bdi:jogo:local:treino:v3'
const visits = [
  { tile: 2, from: 0, tiles: [1, 2], title: 'Luzes do palco', picks: [1, 3, 5], cash: 40 },
  { tile: 33, from: 18, tiles: [33, 34], title: 'Pedido no balcão', picks: [0, 0, 1, 1, 2], cash: 30 },
  { tile: 19, from: 18, tiles: [19, 20], title: 'Uma sala para cada cliente', picks: [2, 1, 0], tax: 55 },
  { tile: 35, from: 33, tiles: [34, 35], title: 'Malas para o trem', picks: [3, 0, 1, 4, 7, 8, 5, 2], discount: 85 },
  { tile: 24, from: 0, tiles: [24, 25], title: 'Embarque das malas', picks: [7, 6, 3, 4, 5, 2, 1, 0], option: 1, discount: 45 },
]
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const failures = []
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => failures.push(e.message))
  await p.addInitScript(() => {
    // Um link direto para o treino não deve oferecer os controles da capa
    // nem por um quadro enquanto o navegador lê a partida salva.
    window.coverShown = false
    const watcher = new MutationObserver(() => {
      if (document.querySelector('.app.cover')) window.coverShown = true
      if (document.querySelector('.map-stage')) watcher.disconnect()
    })
    watcher.observe(document, { childList: true, subtree: true })
  })
  const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  const tap = (name) => button(name).tap()
  const load = async (inside = false) => {
    await p.reload()
    await p.locator(inside ? '.map-stage[class~="3d"]' : '.map-stage.detailed:not(.launch)').waitFor()
    assert.equal(await p.evaluate(() => window.coverShown), false)
  }
  await p.goto('http://127.0.0.1:8788/treino/classico')
  await tap('Iniciar treino')
  await p.locator('.street-view').waitFor()
  const initial = await saved()
  assert.equal(initial.market.rules, 11)
  for (const { tile, from, tiles, title, picks, cash, tax, discount, option = 0 } of visits) {
    const g = structuredClone(initial)
    g.stage = 'explore'
    g.walk = { tiles, index: tiles.indexOf(tile) }
    g.players[0].pos = tile
    g.last = { from, free: true, id: 'treino', n: 11, dice: [1, 1], steps: 2, path: [] }
    await p.evaluate(([k, game]) => localStorage.setItem(k, JSON.stringify(game)), [key, g])
    await load()
    await tap('Interagir')
    await tap('OK')
    await tap(/^Entrar · /)
    const venue = p.getByRole('dialog', { name: title })
    await venue.waitFor()
    if (discount) assert.match(await venue.innerText(), /desconto na próxima melhoria/)
    const first = await saved()
    assert.equal(first.walk.inside.tile, tile)
    assert.deepEqual(first.market.visits, [])
    await tap('Ver ganhos')
    assert.ok(await button('Confirmar ganho').isDisabled())
    await tap('Voltar à atividade')
    for (const [i, pick] of picks.entries()) {
      await venue.locator('.venue-keys button').nth(pick).tap()
      await p.waitForFunction(
        ([k, length]) => JSON.parse(localStorage.getItem(k)).walk?.inside?.picks.length === length,
        [key, i + 1],
      )
      const progress = await saved()
      assert.deepEqual(progress.walk.inside.picks, picks.slice(0, i + 1))
      assert.equal(progress.players[0].cash, first.players[0].cash)
      if (i === 0) {
        await load(true)
        await venue.waitFor()
        assert.deepEqual((await saved()).walk, progress.walk)
        for (const [width, height] of [[320, 568], [844, 390], [768, 1024], [390, 844]]) {
          await p.setViewportSize({ width, height })
          await p.waitForFunction((h) => visualViewport.height === h, height)
          const box = await button('Ver ganhos').boundingBox()
          assert.ok(box.height >= 44 && box.x >= 0 && box.y >= 0)
          assert.ok(box.x + box.width <= width + 1 && box.y + box.height <= height + 1)
          assert.ok(await venue.locator('.venue-body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
        }
      }
    }
    await tap('Ver ganhos')
    const offers = p.getByRole('dialog', { name: 'Ganhos da atividade' })
    const reward = offers.locator('.venue-offers button').nth(option)
    if (discount) {
      assert.ok((await reward.innerText()).includes('R$ ' + discount + ' de desconto na próxima melhoria'))
      assert.doesNotMatch(await offers.innerText(), /passagem|\bpasses?\b/i)
    }
    await reward.tap()
    const wallet = await saved()
    assert.equal(wallet.turn, 0)
    assert.deepEqual(wallet.market.visits, [])
    await tap('Confirmar ganho')
    await p.locator('.speech-card').waitFor()
    const next = await saved()
    assert.equal(next.turn, 1)
    assert.equal(next.walk, undefined)
    assert.deepEqual(next.market.visits, [tile])
    const earned = next.players[0].cash - wallet.players[0].cash
    // O café e o porto ficam depois de um atalho. A rota da estação começa dentro do trecho.
    if (cash) assert.equal(earned, cash - (tile === 33 ? 43 : 0))
    if (tax) assert.equal(next.players[0].perks.tax, tax)
    if (discount) {
      assert.equal(next.players[0].perks.discount, discount)
      assert.equal(next.players[0].perks.passes, undefined)
      assert.equal(earned, tile === 35 ? -22 : -43)
    }
  }
  assert.deepEqual(failures, [])
  console.log('OK · cinco atividades, prévia, recarga, rotação, confirmação e efeito no caixa ou mochila.')
} finally {
  await browser.close()
}
