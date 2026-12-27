declare const __BDI_BUILD__: string
export const build = typeof __BDI_BUILD__ === 'string' ? __BDI_BUILD__ : 'local'
const prefix = 'bdi:jogo:' + build + ':'
export const gameKey = (name: string) => prefix + name

// As abas antigas só conseguem escrever na própria versão, inclusive sem conexão.
export function cleanGames(storage: Storage) {
  for (const key of Object.keys(storage)) {
    const previous = key.startsWith('bdi:jogo:') && !key.startsWith(prefix)
    if (previous || /^bdi:(treino|historia|leitura)(:|$)/.test(key)) storage.removeItem(key)
  }
}

let checking = false
const retryKey = 'bdi:atualizacao'
export async function checkRelease() {
  if (typeof __BDI_BUILD__ === 'undefined' || checking || document.hidden) return
  checking = true
  try {
    const response = await fetch('/version.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (!response.ok) return
    const { build: current } = (await response.json()) as { build?: unknown }
    if (current === build) {
      cleanGames(localStorage)
      sessionStorage.removeItem(retryKey)
      return
    }
    if (typeof current !== 'string' || !/^[a-f0-9]{40}$/.test(current)) return
    // Durante a propagação do Pages, o HTML e o manifesto podem chegar em instantes distintos.
    const last = Number(sessionStorage.getItem(retryKey))
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem(retryKey, String(Date.now()))
    if (location.pathname.startsWith('/sala/')) location.replace('/')
    else location.reload()
  } catch {
    // Uma falha de rede não confirma uma publicação. Tente novamente quando a conexão voltar.
  } finally {
    checking = false
  }
}

export function watchRelease() {
  if (typeof __BDI_BUILD__ === 'undefined') return
  void checkRelease()
  window.setInterval(checkRelease, 30_000)
  document.addEventListener('visibilitychange', checkRelease)
  window.addEventListener('online', checkRelease)
  window.addEventListener('focus', checkRelease)
  window.addEventListener('pageshow', checkRelease)
  window.addEventListener('vite:preloadError', checkRelease)
}
