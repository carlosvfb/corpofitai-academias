/* Passe de entrada: o QR que o aluno mostra na catraca. Funções puras.
 *
 * O QR é um texto assinado pelo servidor que vale por PASS_TTL_SEC segundos e muda a cada
 * PASS_REFRESH_SEC no app, então um print não serve para outra pessoa entrar depois. A assinatura
 * (HMAC com uma chave derivada do segredo do servidor) amarra o passe ao aluno E à academia: o
 * QR de uma academia não abre a catraca de outra. Cada passe tem um `nonce`, e a catraca recusa
 * o mesmo passe usado duas vezes (turnstile-routes.js confere no histórico de entradas).
 *
 * Formato: CFA1.<studentId>.<expira, segundos em base 36>.<nonce>.<assinatura>
 */
import crypto from 'node:crypto';

export const PASS_PREFIX = 'CFA1';
export const PASS_TTL_SEC = 60;
export const PASS_REFRESH_SEC = 20;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const NONCE = /^[A-Za-z0-9_-]{8,32}$/;
const SIG_LEN = 22;

const keyFrom = secret => crypto.createHmac('sha256', String(secret)).update('corpofit-entry-pass-v1').digest();
const sign = (secret, gymId, body) =>
  crypto.createHmac('sha256', keyFrom(secret)).update(`${gymId}|${body}`).digest('base64url').slice(0, SIG_LEN);

/** Um passe novo para este aluno desta academia, válido até `nowMs` + PASS_TTL_SEC. */
export function issuePass({ secret, gymId, studentId, nowMs, nonce = crypto.randomBytes(9).toString('base64url') }) {
  if (!secret || !ID.test(gymId || '') || !ID.test(studentId || '') || !NONCE.test(nonce)) throw new Error('passe inválido');
  const exp = Math.floor(nowMs / 1000) + PASS_TTL_SEC;
  const body = `${PASS_PREFIX}.${studentId}.${exp.toString(36)}.${nonce}`;
  return { token: `${body}.${sign(secret, gymId, body)}`, expiresAt: exp * 1000 };
}

/**
 * Confere um passe lido na catraca desta academia: { ok: true, studentId, nonce } ou
 * { ok: false, reason: 'invalid-qr' | 'expired-qr', studentId? }. A assinatura é conferida antes
 * da validade, então um texto qualquer nunca é tratado como passe vencido de alguém.
 */
export function checkPass({ secret, gymId, token, nowMs }) {
  const parts = typeof token === 'string' ? token.trim().split('.') : [];
  if (parts.length !== 5 || parts[0] !== PASS_PREFIX) return { ok: false, reason: 'invalid-qr' };
  const [, studentId, exp36, nonce, sig] = parts;
  if (!ID.test(studentId) || !NONCE.test(nonce) || !/^[0-9a-z]{1,10}$/.test(exp36) || !/^[A-Za-z0-9_-]{22}$/.test(sig)) return { ok: false, reason: 'invalid-qr' };
  const expect = sign(secret, gymId, parts.slice(0, 4).join('.'));
  if (!crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(sig))) return { ok: false, reason: 'invalid-qr' };
  if (parseInt(exp36, 36) * 1000 < nowMs) return { ok: false, reason: 'expired-qr', studentId };
  return { ok: true, studentId, nonce };
}
