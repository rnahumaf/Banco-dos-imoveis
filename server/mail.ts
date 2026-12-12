import { site, link } from '../shared/api'
import { Failure } from './db'
export type Env = { DB: D1Database; RESEND_API_KEY?: string }
const subjects = {
  verify: 'Confirme seu e-mail',
  reset: 'Redefina sua senha',
  invite: 'Você recebeu um convite para jogar',
}
export async function send(env: Env, to: string, kind: keyof typeof subjects, value: string) {
  if (!env.RESEND_API_KEY) throw new Failure(503, 'O envio de e-mail está indisponível neste ambiente.')
  const room = kind === 'invite'
  const url = site + (room ? link(value) : '/#' + kind + '=' + value)
  const text = room
    ? 'Uma sala privada espera por você. Entre com sua conta ou faça seu cadastro para jogar. Só compartilhe o link com quem você quer na partida.'
    : 'O link vale por 30 minutos. Se você não fez esse pedido, ignore a mensagem.'
  const action = room ? 'Abrir sala' : kind === 'reset' ? 'Escolher nova senha' : 'Confirmar e-mail'
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Banco dos Imóveis <jogo@rodrigonahum.com.br>',
      to: [to],
      subject: subjects[kind] + ' · Banco dos Imóveis',
      text: subjects[kind] + '\n\n' + text + '\n\n' + action + '\n' + url,
      html: `<div style="font-family:Arial,sans-serif;color:#123e46;max-width:520px;margin:auto;padding:32px;background:#f1faf6">
        <b>Banco dos Imóveis</b><h1 style="font-size:24px">${subjects[kind]}</h1><p style="line-height:1.6">${text}</p>
        <a style="display:inline-block;background:#00695b;color:white;border-radius:12px;padding:15px 20px;text-decoration:none" href="${url}">${action}</a>
        <p style="font-size:13px;word-break:break-all">${url}</p></div>`,
    }),
    signal: AbortSignal.timeout(10000),
  }).catch(() => null)
  if (!response?.ok) throw new Failure(502, 'O serviço de e-mail não aceitou o envio. Tente mais tarde.')
}
