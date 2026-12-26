import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

// Usa dois contextos reais para que o cookie de cada participante fique isolado.
const base = 'http://127.0.0.1:8788'
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []
const id = randomBytes(6).toString('hex')
const password = randomBytes(12).toString('hex')
const button = (p, name) => p.getByRole('button', { name, exact: true })
const dialog = (p, name) => p.getByRole('dialog', { name })
const click = (p, name) => button(p, name).click()
const visible = (p, name) => p.getByText(name, { exact: true }).first().waitFor()
const email = (n) => id + '-' + n + '@example.invalid'
async function noOverflow(p) {
  await p.evaluate(() => document.fonts.ready)
  const width = await p.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  assert.equal(width, 0, 'Rolagem horizontal em ' + p.viewportSize().width)
}
async function load(p, path) {
  const account = p.waitForResponse((r) => r.url() === base + '/api/me')
  await p.goto(base + path)
  assert((await account).ok())
}
async function register(p, n) {
  const form = dialog(p, 'Criar conta')
  await form.getByLabel('Nome no jogo').fill(n)
  await form.getByLabel('E-mail').fill(email(n))
  await form.locator('input[type=password]').fill(password)
  await click(form, 'Criar conta')
}
async function roomAfter(p, endpoint, perform) {
  const pending = p.waitForResponse((r) => r.url() === base + '/api/' + endpoint)
  await perform()
  const response = await pending
  assert.ok(response.ok(), endpoint + ' · HTTP ' + response.status())
  return response.json()
}
const picker = (p) => p.getByRole('group', { name: 'Seu personagem', exact: true })
const selected = (p, name) => picker(p).getByRole('button', { name, exact: true, pressed: true }).waitFor()
async function chooseTogether(a, b, room) {
  // Os dois navegadores enviam a escolha com a mesma versão, sem depender da velocidade da rede.
  const pages = [a, b]
  let release
  const ready = new Promise((resolve) => (release = resolve))
  let requests = 0
  await Promise.all(
    pages.map((p) =>
      p.route('**/api/act', async (route) => {
        if (++requests === 2) release()
        await ready
        await route.continue()
      }, { times: 1 }),
    ),
  )
  await Promise.all(pages.map((p) => click(picker(p), 'Macaco')))
  for (const p of pages) {
    await selected(p, 'Macaco')
    await p.locator('.waiting .row').getByRole('img', { name: 'Macaco' }).nth(1).waitFor()
  }
  const next = await roomAfter(a, 'room', () => a.evaluate(() => window.dispatchEvent(new Event('focus'))))
  assert.equal(next.version, room.version + 2)
  assert.deepEqual(next.players.map((p) => [p.avatar, p.color]), [[4, 0], [4, 1]])
  return next
}
async function choose(p, other, room, index, name, avatar) {
  const group = picker(p)
  await group.getByRole('button', { name, exact: true, pressed: false }).waitFor()
  assert.equal(await group.getByRole('button').count(), 6)
  const next = await roomAfter(p, 'act', () => click(group, name))
  assert.equal(next.version, room.version + 1)
  assert.equal(next.players[index].avatar, avatar)
  await selected(p, name)
  // O retrato no outro navegador só muda quando o lobby recebeu a versão nova.
  const row = other.locator('.waiting .row').filter({ hasText: room.players[index].name })
  await row.getByRole('img', { name: new RegExp('^' + name) }).waitFor()
  return next
}
function checkCharacters(room) {
  assert.deepEqual(room.players.map((p) => [p.name, p.color, p.avatar]), [
    ['Joana', 0, 2],
    ['Marcelo', 1, 5],
  ])
}
try {
  const a = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const b = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  for (const p of [a, b]) {
    p.on('pageerror', (e) => failures.push(e.message))
    p.setDefaultTimeout(12000)
  }
  await load(a, '/')
  for (const [width, height] of [
    [320, 640],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1366, 768],
  ]) {
    await a.setViewportSize({ width, height })
    await noOverflow(a)
  }
  await click(a, 'Criar sala')
  await register(a, 'Joana')
  // Esta suíte verifica as salas que foram criadas por clientes da edição anterior.
  // A abertura padrão de Manaus, sem interceptação, fica em manaus-browser.mjs.
  await a.route('**/api/create', async (route) => {
    const data = route.request().postDataJSON()
    assert.equal(data.world, 'manaus')
    assert.equal(data.rounds, 0)
    data.rounds = 12
    delete data.world
    await route.continue({ postData: JSON.stringify(data) })
  }, { times: 1 })
  await dialog(a, 'Criar sala').getByLabel('Nome da sala').fill('Domingo em Manaus')
  await click(a, 'Criar sala privada')
  await visible(a, 'Jogadores (1/6)')
  const path = new URL(a.url()).pathname
  assert.match(path, /^\/sala\/[A-Z0-9]{12}$/)
  await noOverflow(a)
  await load(b, path)
  await click(b, 'Não tem conta? Cadastre-se')
  const joined = await roomAfter(b, 'join', () => register(b, 'Marcelo'))
  await visible(b, 'Jogadores (2/6)')
  await noOverflow(b)
  await visible(a, 'Jogadores (2/6)')
  const together = await chooseTogether(a, b, joined)
  const joana = await choose(a, b, together, 0, 'Onça', 2)
  const marcelo = await choose(b, a, joana, 1, 'Boto', 5)
  checkCharacters(marcelo)
  for (const [p, name] of [[a, 'Onça'], [b, 'Boto']]) {
    const restored = await roomAfter(p, 'join', () => p.reload())
    assert.equal(restored.version, marcelo.version)
    checkCharacters(restored)
    await selected(p, name)
    await noOverflow(p)
  }
  const started = await roomAfter(a, 'act', () => click(a, 'Iniciar partida'))
  assert.equal(started.version, marcelo.version + 1)
  assert.equal(started.status, 'playing')
  checkCharacters(started)
  await visible(a, 'Sua vez')
  await visible(b, 'Vez de Joana')
  assert.equal(await button(b, 'Lançar dados').count(), 0)
  await b.locator('.map-stage:not(.launch)').waitFor()
  assert.equal(await b.locator('canvas').count(), 1)
  assert.equal(await b.locator('[data-stop]').count(), 36)
  assert.equal(await button(b, '3ª pessoa').getAttribute('aria-pressed'), 'true')
  await click(b, 'Raio-X')
  assert.equal(await b.locator('.price-tag').count(), 24)
  await click(b, 'Mais realces')
  assert.equal(await b.locator('.layer-list button').count(), 12)
  const realces = b.getByRole('group', { name: 'Realces do Raio-X' }).locator('.layer-list')
  await click(realces, 'Danos')
  await visible(b, 'Nenhuma casa · Danos')
  assert.equal(await b.locator('.price-tag').count(), 0)
  await click(b, 'Mais realces')
  await click(realces, 'Jogadores')
  assert.deepEqual(await b.locator('[data-stop="0"] [data-person]').allTextContents(), ['1', '2'])
  await click(b, 'Posições dos jogadores')
  const positions = b.getByRole('group', { name: 'Localizar jogadores' })
  await positions.getByText('Marcelo (você)').waitFor()
  await positions.getByRole('button', { name: /Joana/ }).tap()
  await b.locator('.map-stage.detailed').waitFor()
  await click(b, 'Visão geral')
  await click(b, 'Mais realces')
  await click(realces, 'À venda')
  assert.equal(await b.locator('.price-tag').count(), 24)
  await noOverflow(b)
  await click(b, 'Mais realces')
  await click(realces, 'IPTU')
  assert.equal(await button(b, 'Teatro Amazonas').locator('.price-tag').textContent(), '13')
  await click(b, 'Expandir mapa')
  await click(b, 'Visão geral')
  await b.waitForFunction(() => document.querySelectorAll('[data-stop]:not([hidden])').length === 36)
  await click(b, 'Voltar ao jogo')
  await click(b, 'Teatro Amazonas')
  await dialog(b, 'Teatro Amazonas').getByText('Manaus', { exact: false }).waitFor()
  await b.locator('.map-stage.detailed').waitFor()
  const stage = await b.locator('.map-stage').boundingBox()
  const info = await dialog(b, 'Teatro Amazonas').boundingBox()
  assert.ok(info.y >= stage.y + stage.height - 1, 'A ficha cobre o mapa no celular')
  await click(b, 'Fechar')
  await click(b, '3ª pessoa')
  await b.getByRole('button', { name: /Regras automáticas/ }).click()
  await b.getByRole('spinbutton').fill('615')
  await b.getByLabel('Caminho quando o prazo acabar').selectOption('1')
  await b.getByLabel(/Reparar ou melhorar/).check()
  await click(b, 'Salvar regras')
  await visible(b, 'Regras salvas para esta partida.')
  await b.reload()
  await visible(b, 'Atalho · Comprar · Reserva de R$ 615')
  await click(a, 'Menu da partida')
  await click(a, 'Painel da partida')
  await visible(a, 'Via principal · Comprar · Reserva de R$ 300')
  await a.getByRole('button', { name: /Joana \(você\).*Onça/ }).waitFor()
  await a.getByRole('button', { name: /Marcelo.*Boto/ }).waitFor()
  await b.getByRole('button', { name: /Regras automáticas/ }).click()
  assert.equal(await b.getByLabel('Caminho quando o prazo acabar').inputValue(), '1')
  assert.ok(await b.getByLabel(/Reparar ou melhorar/).isChecked())
  await click(b, 'Fechar')
  // A mudança de preferências atualiza a versão observada pelo primeiro navegador.
  await a.reload()
  await click(a, 'Lançar dados')
  await click(a, 'OK')
  await a.locator('.route-picker button').first().waitFor()
  const routeText = await a.locator('.route-picker').textContent()
  assert.equal(await a.locator('.route-picker button').count(), 2)
  assert.match(
    await button(a, 'Esquerda').getAttribute('aria-description'),
    /Grátis. 6 passos até a praça. 4 à venda/,
  )
  assert.match(
    await button(a, 'Direita').getAttribute('aria-description'),
    /R\$ 43. 4 passos até a praça. 2 à venda/,
  )
  await a.reload()
  await a.locator('.route-picker button').first().waitFor()
  assert.equal(await a.locator('.route-picker').textContent(), routeText)
  await click(b, 'OK')
  await b.locator('.route-picker button:disabled').first().waitFor()
  async function finishTurn(p, waitFor, way, trade, initial) {
    for (let n = 0; n < 4; n++) {
      let state = initial
      if (!state || state.stage === 'route') {
        await button(p, 'Esquerda').waitFor()
        assert.deepEqual(
          await p
            .locator('.route-picker button')
            .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label'))),
          ['Esquerda', 'Direita'],
        )
        assert.equal(await p.locator('.spot.path-0,.spot.path-1,.spot .pin').count(), 0)
        await button(p, 'Seguir à direita').waitFor()
        assert.equal(await p.locator('[data-fork]:not([hidden])').count(), 2)
        assert.equal(await p.locator('[data-fork] svg').count(), 0)
        const applied = p.waitForResponse((res) => res.url() === base + '/api/act')
        if (way === 1) await button(p, 'Seguir à direita').tap()
        else await click(p, 'Esquerda')
        const response = await applied
        assert.ok(response.ok())
        state = await response.json()
      }
      checkCharacters(state)
      assert.equal(state.last.id, started.players[p === a ? 0 : 1].id)
      assert.equal(state.last.dice.length, p === b ? 1 : 2)
      if (state.stage === 'route') {
        const steps = state.last.steps - state.last.path.length
        await p
          .locator('.route-picker strong')
          .filter({ hasText: '· ' + steps + ' passo' })
          .waitFor()
        continue
      }
      if (state.stage === 'explore') {
        if (p === a) {
          await p.locator('.street-label').filter({ hasText: 'Ver-o-Peso' }).waitFor()
          const savedSteps = []
          const track = (req) => {
            if (req.url() === base + '/api/act' && req.postDataJSON().action.type === 'step')
              savedSteps.push(req.postDataJSON().action.index)
          }
          p.on('request', track)
          await click(p, 'Casas liberadas')
          await p.getByRole('button', { name: /3 · Teatro Amazonas/ }).click()
          await button(p, 'Caminhar até lá').waitFor()
          assert.deepEqual(savedSteps, [], 'Consultar o teatro não move o personagem')
          assert.match(await p.locator('.street-label').innerText(), /Ver-o-Peso/)
          await click(p, 'Caminhar até lá')
          await p.locator('.street-label').filter({ hasText: 'Teatro Amazonas' }).waitFor()
          await button(p, 'Conversar com Lia').waitFor()
          p.off('request', track)
          assert.deepEqual(savedSteps, [1], 'Uma travessia só deve gravar a casa de destino uma vez')
          await p.reload()
          await p.locator('.street-label').filter({ hasText: 'Teatro Amazonas' }).waitFor()
          await click(p, 'Interagir')
          await click(p, 'OK')
          await click(p, 'Comprar · R$ 220')
          await click(p, 'Comprar por R$ 220')
          await p.locator('.deed-reveal').getByText('Concerto na floresta').waitFor()
          // A fala de um observador não termina a animação do outro.
          await Promise.all(
            [a, b].map(async (tab) => {
              await tab.locator('.deed-reveal').getByText('Concerto na floresta').waitFor()
              await click(tab, 'OK')
              await tab.locator('.deed-reveal').getByText('Casa cheia').waitFor()
            }),
          )
          await click(b, 'OK')
          await visible(b, 'Sua vez')
          assert.ok(await p.locator('.deed-reveal').isVisible())
          await click(a, 'OK')
        } else {
          assert.equal(state.players[1].pos, 3)
          await button(p, 'Interagir').tap()
          await button(p, 'OK').tap()
          await button(p, 'Aceitar missão').tap()
          await p.locator('.speech-card').getByText('Fitas da festa').waitFor()
          await button(p, 'OK').tap()
          await p.reload()
          await click(p, 'Imóveis (0)')
          await dialog(p, 'Meus imóveis').getByText('Fitas da festa').waitFor()
          await click(p, 'Fechar')
        }
        break
      }
      if (state.stage === 'roll') break
      if (state.stage === 'rent') await p.locator('.turn .delinquency').waitFor()
      if (state.stage === 'buy') await button(p, trade).waitFor()
      if (state.stage === 'manage') await button(p, 'Manter como está').waitFor()
      if (await button(p, trade).isVisible()) await click(p, trade)
      else if (await p.locator('.turn .delinquency').isVisible()) await click(p, 'Não pagar')
      else if (await button(p, 'Manter como está').isVisible()) await click(p, 'Manter como está')
      break
    }
    await visible(p, waitFor)
  }
  await finishTurn(a, 'Vez de Marcelo', 0, 'Comprar')
  await visible(b, 'Sua vez')
  const rolled = b.waitForResponse((res) => res.url() === base + '/api/act')
  await button(b, 'Passeio').tap()
  const result = await rolled
  assert.ok(result.ok())
  await Promise.all([click(a, 'OK'), click(b, 'OK')])
  await finishTurn(b, 'Vez de Joana', 1, 'Passar', await result.json())
  await visible(b, 'Vez de Joana')
  await visible(a, 'Sua vez')
  await a.reload()
  await visible(a, 'Sua vez')
  await noOverflow(b)
  await noOverflow(a)
  await click(a, 'Menu da partida')
  await click(a, 'Painel da partida')
  await click(a, 'Meu perfil')
  await click(a, 'Sair da conta')
  await load(a, path)
  await dialog(a, 'Entrar').getByLabel('E-mail').fill(email('Joana'))
  await a.locator('input[type=password]').fill(password)
  await click(dialog(a, 'Entrar'), 'Entrar')
  await visible(a, 'Sua vez')
  // O destinatário pode estar offline. A consulta da oferta e a revisão não transferem o bem.
  await a.goto('about:blank')
  await click(b, 'Propostas')
  const offer = dialog(b, 'Propostas')
  await offer.getByLabel('Dinheiro que você entrega em reais').fill('230')
  await offer.getByLabel('Adicionar imóvel que você recebe').selectOption('2')
  await click(offer, 'Revisar proposta')
  await offer.getByText('Teatro Amazonas').waitFor()
  const pending = b.waitForResponse((res) => res.url() === base + '/api/act')
  await click(offer, 'Enviar proposta')
  const sent = await (await pending).json()
  assert.equal(sent.proposals.length, 1)
  assert.equal(sent.lots[2].owner, sent.players[0].id)
  await load(a, path)
  await button(a, 'Menu da partida').locator('.new-proposals').filter({ hasText: '1' }).waitFor()
  await click(a, 'Menu da partida')
  await click(a, 'Desde sua vez')
  const recap = dialog(a, 'Desde sua última vez')
  await click(recap, 'Ver proposta')
  const incoming = dialog(a, 'Propostas')
  await incoming.getByText('Proposta de Marcelo').waitFor()
  await click(incoming, 'Aceitar troca')
  await incoming.getByText('Confirmar troca?').waitFor()
  const transaction = a.waitForResponse((res) => res.url() === base + '/api/act')
  await click(incoming, 'Confirmar troca')
  const accepted = await (await transaction).json()
  assert.equal(accepted.lots[2].owner, sent.players[1].id)
  assert.equal(accepted.deadline, sent.deadline)
  assert.equal(accepted.turn, sent.turn)
  assert.equal(accepted.proposals.length, 0)
  assert.deepEqual(accepted.players.map((p, i) => p.cash - sent.players[i].cash), [230, -230])
  for (const page of [a, b]) {
    await page.locator('.deed-reveal').getByText('Negócio fechado').waitFor()
    await click(page, 'OK')
  }
  await b.reload()
  await button(b, 'Imóveis (1)').waitFor()
  assert.deepEqual(failures, [])
  console.log(
    'OK · desktop e celular, convite, personagens, sessões, câmera 3D, Raio-X, rotas, turnos, regras, login, retomada e troca assíncrona.',
  )
} finally {
  await browser.close()
}
