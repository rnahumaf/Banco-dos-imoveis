import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { act, create, join, type Room } from '../shared/game'

const key = 'bdi:treino:v3'
// Cada aba carrega seu próprio módulo, mas lê a mesma chave no navegador.
function tab(name: string): Promise<typeof import('../src/client')> {
  return import(`../src/client.ts?tab=${name}`)
}
function replace(t: TestContext, name: string, value: unknown) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable: true, value })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous)
    else Reflect.deleteProperty(globalThis, name)
  })
}
function storage(t: TestContext) {
  const values = new Map<string, string>()
  replace(t, 'localStorage', {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, value: string) => values.set(k, value),
  })
  return values
}

test('O treino antigo retoma a negociação e o bot responde antes de lançar os dados', async (t) => {
  const values = storage(t)
  replace(t, 'navigator', {})
  const { training, practice, playDemo } = await tab('antiga')
  const bia = { id: 'b', name: 'Bia' }
  const g = create(training, { name: 'Ana', id: training }, { name: 'Treino', hours: 168, rounds: 8 })
  join(g, bia)
  act(g, training, { type: 'start' }, Date.now())
  g.turn = 1
  g.lots[1] = { owner: training, level: 0 }
  values.set(key, JSON.stringify(g))
  const initial = await practice()
  const proposal = await playDemo({
    type: 'propose',
    to: bia.id,
    give: { cash: 0, tiles: [1] },
    want: { cash: 180, tiles: [] },
  })
  assert.deepEqual(await practice(), proposal)
  const accepted = await playDemo()
  assert.equal(accepted.version, initial.version + 2)
  assert.equal(accepted.lots[1].owner, bia.id)
  assert.equal(accepted.last, null)
  assert.equal(accepted.deadline, initial.deadline)
  assert.deepEqual(accepted.players.map((p) => p.cash), [1980, 1620])
  assert.deepEqual(await practice(), accepted)
})

test('Salvar regras em uma aba antiga não desfaz o Passeio nem o prêmio da outra aba', async (t) => {
  const values = storage(t)
  const a = await tab('passeio')
  const b = await tab('regras')
  const initial = await a.practice()
  await b.practice()
  const settings = { type: 'rules', rules: { reserve: 650, buy: false } } as const
  const roll = await a.playDemo({ type: 'roll', dice: 1, free: true })
  const saved = values.get(key)
  await assert.rejects(b.playDemo(settings), { status: 409 })
  assert.equal(values.get(key), saved)
  const recovered = await b.practice()
  assert.equal(recovered.version, initial.version + 1)
  assert.equal(recovered.players[0].cash, 1825)
  assert.equal(recovered.stage, 'route')
  assert.equal(recovered.last?.n, 1)
  const applied = await b.playDemo(settings, recovered.version)
  assert.equal(applied.version, roll.version + 1)
  assert.equal(applied.settings.reserve, 650)
  assert.equal(applied.stage, 'route')
  assert.equal(applied.players[0].cash, 1825)
  assert.deepEqual([...values.keys()], [key])
})

test('Dois temporizadores de bot avançam uma vez e o reinício invalida a partida anterior', async (t) => {
  const values = storage(t)
  const a = await tab('bot1')
  const b = await tab('bot2')
  let queue = Promise.resolve()
  replace(t, 'navigator', {
    locks: {
      request(name: string, job: () => Promise<Room>) {
        assert.equal(name, key)
        const next = queue.then(job)
        queue = next.then(() => {}, () => {})
        return next
      },
    },
  })
  await a.practice()
  await a.playDemo({ type: 'roll', free: true })
  await a.playDemo({ type: 'route', way: 0 })
  const turn = await a.playDemo({ type: 'visit', mode: 'pass' })
  await b.practice()
  const [first, second] = await Promise.all([a.playDemo(), b.playDemo()])
  assert.equal(first.version, turn.version + 1)
  assert.equal(second.version, first.version)
  assert.equal(second.last?.n, 2)
  assert.equal(second.stage, 'route')
  const restarted = await a.practice(true, first.version)
  assert.equal(restarted.version, first.version + 1)
  const saved = values.get(key)
  assert.deepEqual(await b.playDemo(undefined, second.version), restarted)
  await assert.rejects(b.playDemo({ type: 'roll' }, second.version), { status: 409 })
  await assert.rejects(b.practice(true, second.version), { status: 409 })
  assert.equal(values.get(key), saved)
  assert.equal(restarted.last, null)
  assert.deepEqual([...values.keys()], [key])
})

test('A aba recebe a versão atual mesmo que os avisos de gravação cheguem fora de ordem', async (t) => {
  storage(t)
  const win = new EventTarget()
  replace(t, 'window', win)
  const a = await tab('ativa')
  const b = await tab('ouvindo')
  await a.practice()
  await b.practice()
  const updates: number[] = []
  const stop = b.listenPractice((next) => updates.push(next.version))
  const event = Object.assign(new Event('storage'), { key, storageArea: localStorage })
  await a.playDemo({ type: 'roll', free: true })
  const moved = await a.playDemo({ type: 'route', way: 0 })
  win.dispatchEvent(event)
  win.dispatchEvent(event)
  assert.deepEqual(updates, [moved.version])
  const restarted = await a.practice(true)
  win.dispatchEvent(new Event('focus'))
  assert.deepEqual(updates, [moved.version, restarted.version])
  stop()
  await a.playDemo({ type: 'roll' })
  win.dispatchEvent(event)
  assert.deepEqual(updates, [moved.version, restarted.version])
})
