// A primeira derivação acontece no navegador. A API aplica um segundo sal aleatório.
export async function derive(input: string, salt: string, iterations: number) {
  const utf8 = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', utf8.encode(input), 'PBKDF2', false, ['deriveBits'])
  const buf = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: utf8.encode(salt) },
    key,
    256,
  )
  return Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, '0')).join('')
}
export const credential = (email: string, password: string) =>
  derive(password, 'bdi-v1:' + email.trim().toLowerCase(), 600000)
