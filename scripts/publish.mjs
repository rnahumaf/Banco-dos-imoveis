import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const rev = git('rev-parse', 'HEAD')
const marker = resolve(root, git('rev-parse', '--git-path', 'bdi-published'))
const hook = process.argv.includes('--hook')
const productionBranch = 'master'
if (hook && git('branch', '--show-current') !== productionBranch) {
  console.log('A publicação automática só roda na branch ' + productionBranch + '.')
  process.exit(0)
}
// A árvore local pode estar mais adiantada que o commit que será publicado.
const { version } = JSON.parse(git('show', rev + ':package.json'))
const major = Number(String(version).split('.')[0])
if (!Number.isInteger(major) || major < 10) {
  console.error('Publicação bloqueada. O commit ' + rev.slice(0, 9) + ' precisa ser da V10 ou posterior.')
  process.exit(1)
}
if (hook && existsSync(marker) && readFileSync(marker, 'utf8').trim() === rev) {
  console.log('O Pages já recebeu esta versão.')
  process.exit(0)
}
let cwd = root
const run = (bin, ...args) =>
  execFileSync(process.execPath, [join(root, 'node_modules', bin), ...args], {
    cwd,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, BDI_REVISION: rev, WRANGLER_HIDE_BANNER: 'true' },
  })
const wrangler = (...args) => run('wrangler/bin/wrangler.js', ...args)
try {
  // Um commit parcial não deve levar arquivos locais ou mudanças ainda não registradas.
  if (git('status', '--porcelain', '--untracked-files=normal')) {
    cwd = mkdtempSync(join(root, '.bdi-build-'))
    const archive = execFileSync('git', ['archive', '--format=tar', rev], {
      cwd: root,
      maxBuffer: 64 * 1024 * 1024,
    })
    execFileSync('tar', ['-xf', '-', '-C', cwd], { input: archive })
  }
  console.log('Publicando ' + rev.slice(0, 9) + ' no Banco dos Imóveis…')
  run('typescript/bin/tsc')
  run('vite/bin/vite.js', 'build')
  const manifest = JSON.parse(readFileSync(join(cwd, 'dist', 'version.json'), 'utf8'))
  if (manifest.build !== rev) {
    console.error('A versão compilada difere do commit. Publicação cancelada antes de alterar o banco.')
    throw new Error('Versão inválida')
  }
  wrangler('d1', 'migrations', 'apply', 'DB', '--remote')
  wrangler('deploy', '--config', 'wrangler.clock.jsonc')
  wrangler(
    'pages',
    'deploy',
    'dist',
    '--project-name',
    'bancodosimoveis',
    '--branch',
    productionBranch,
    '--commit-hash',
    rev,
    '--commit-dirty=false',
  )
  // O Pages já aceitou o cliente novo. Reenviar o mesmo commit preserva suas salas.
  wrangler('d1', 'execute', 'DB', '--remote', '--command', `UPDATE alpha SET build='${rev}' WHERE id=1`)
  writeFileSync(marker, rev + '\n')
  console.log('Versão enviada a https://bancodosimoveis.pages.dev')
} catch (e) {
  console.error('A publicação falhou. Corrija o erro acima e execute npm run deploy.')
  process.exitCode = e.status || 1
} finally {
  if (cwd !== root && dirname(realpathSync(cwd)) === root && basename(cwd).startsWith('.bdi-build-')) {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
  }
}
