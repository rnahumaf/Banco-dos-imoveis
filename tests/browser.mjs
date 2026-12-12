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
  await dialog(a, 'Criar sala').getByLabel('Nome da sala').fill('Domingo em Manaus')
  await click(a, 'Criar sala privada')
  await visible(a, 'Jogadores (1/6)')
  const path = new URL(a.url()).pathname
  assert.match(path, /^\/sala\/[A-Z0-9]{12}$/)
  await noOverflow(a)
  await load(b, path)
  await click(b, 'Não tem conta? Cadastre-se')
  await register(b, 'Marcelo')
  await visible(b, 'Jogadores (2/6)')
  await noOverflow(b)
  await visible(a, 'Jogadores (2/6)')
  await click(a, 'Iniciar partida')
  await visible(a, 'Sua vez')
  await visible(b, 'Vez de Joana')
  assert.equal(await button(b, 'Lançar dados').count(), 0)
  await b.locator('.map-stage:not(.launch)').waitFor()
  assert.equal(await b.locator('canvas').count(), 1)
  assert.equal(await b.locator('[data-stop]').count(), 36)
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
  await b.getByRole('button', { name: /Regras automáticas/ }).click()
  await b.getByRole('spinbutton').fill('615')
  await b.getByLabel('Caminho quando o prazo acabar').selectOption('1')
  await click(b, 'Salvar regras')
  await visible(b, 'Regras salvas para esta partida.')
  await b.reload()
  await visible(b, 'Lance de até 80% · Reserva de R$ 615')
  await visible(a, 'Lance de até 80% · Reserva de R$ 300')
  await b.getByRole('button', { name: /Regras automáticas/ }).click()
  assert.equal(await b.getByLabel('Caminho quando o prazo acabar').inputValue(), '1')
  await click(b, 'Fechar')
  // A mudança de preferências atualiza a versão observada pelo primeiro navegador.
  await a.reload()
  await click(a, 'Lançar dados')
  await a.locator('.route-picker button').first().waitFor()
  const routeText = await a.locator('.route-picker').textContent()
  assert.equal(await a.locator('.route-picker button').count(), 2)
  await a.reload()
  await a.locator('.route-picker button').first().waitFor()
  assert.equal(await a.locator('.route-picker').textContent(), routeText)
  await b.locator('.route-picker button:disabled').first().waitFor()
  await a.locator('.route-picker button').first().click()
  await Promise.race([
    button(a, 'Comprar').waitFor(),
    a.getByText('Vez de Marcelo', { exact: true }).waitFor(),
  ])
  if (await button(a, 'Comprar').isVisible()) await click(a, 'Comprar')
  await visible(a, 'Vez de Marcelo')
  await visible(b, 'Sua vez')
  await click(b, 'Lançar dados')
  await b.locator('.spot.path-1').click()
  await b.getByRole('button', { name: /Seguir por/ }).click()
  await Promise.race([button(b, 'Leiloar').waitFor(), b.getByText('Vez de Joana', { exact: true }).waitFor()])
  if (await button(b, 'Leiloar').isVisible()) await click(b, 'Leiloar')
  await visible(b, 'Vez de Joana')
  await visible(a, 'Sua vez')
  await a.reload()
  await visible(a, 'Sua vez')
  await noOverflow(b)
  await noOverflow(a)
  await click(a, 'Meu perfil')
  await click(a, 'Sair da conta')
  await load(a, path)
  await dialog(a, 'Entrar').getByLabel('E-mail').fill(email('Joana'))
  await a.locator('input[type=password]').fill(password)
  await click(dialog(a, 'Entrar'), 'Entrar')
  await visible(a, 'Sua vez')
  assert.deepEqual(failures, [])
  console.log(
    'OK · desktop e celular, convite, sessões, câmera 3D, rotas no mapa e no painel, turnos, regras e novo login pelo link.',
  )
} finally {
  await browser.close()
}
