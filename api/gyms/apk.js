/* O APK de cada academia (o app do aluno com a marca dela), que o super-admin envia e baixa no painel.
 *
 * O arquivo em si fica no Vercel Blob, privado: uma função da Vercel não recebe mais que 4,5 MB por
 * requisição, então o navegador do admin envia direto ao Blob (upload pelo cliente, autorizado pelo
 * painel) e a API só guarda aqui o registro do que foi enviado, em `gym.apk`:
 *   { pathname, filename, size, version, uploadedAt, uploadedBy }
 * O caminho tem de estar na pasta da própria academia (apks/<id da academia>/...), então um registro
 * nunca aponta para o arquivo de outra. */

export const MAX_APK_BYTES = 300 * 1024 * 1024;
const VERSION_RE = /^[0-9A-Za-z.+_-]{1,32}$/;
const BASENAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}\.apk$/;

const err = (code, error) => ({ ok: false, code, error });

/** A pasta do Blob onde ficam os APKs de uma academia. */
export const apkFolder = gymId => `apks/${gymId}/`;

/**
 * Valida o que o painel manda depois de um envio. `null` apaga o registro.
 * @param {unknown} input
 * @param {{ gymId: string, now: number, userId: string }} ctx
 */
export function parseApk(input, { gymId, now, userId }) {
  if (input === null) return { ok: true, value: null };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return err('apk', 'envie os dados do APK ou null para remover');
  const { pathname, size } = input;
  const folder = apkFolder(gymId);
  if (typeof pathname !== 'string' || !pathname.startsWith(folder) || !BASENAME_RE.test(pathname.slice(folder.length))) {
    return err('apk-path', 'o arquivo precisa estar na pasta desta academia e terminar em .apk');
  }
  if (!Number.isInteger(size) || size <= 0 || size > MAX_APK_BYTES) {
    return err('apk-size', `o APK precisa ter entre 1 byte e ${MAX_APK_BYTES / 1024 / 1024} MB`);
  }
  const version = input.version === undefined || input.version === null ? '' : input.version;
  if (typeof version !== 'string' || (version !== '' && !VERSION_RE.test(version))) {
    return err('apk-version', 'a versão aceita até 32 letras, números, ponto, hífen, sublinhado ou +');
  }
  const filename = typeof input.filename === 'string'
    ? input.filename.replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 80)
    : '';
  // O SHA-256 do arquivo (o build automático manda): o app confere o download antes de instalar.
  const sha256 = typeof input.sha256 === 'string' && /^[0-9a-f]{64}$/.test(input.sha256) ? input.sha256 : '';
  return { ok: true, value: { pathname, filename, size, version, ...(sha256 ? { sha256 } : {}), uploadedAt: now, uploadedBy: userId } };
}

/** O nome do arquivo no download: `<slug>-<versão>.apk`. */
export function apkFileName(gym, apk) {
  const base = (gym && gym.slug) || 'academia';
  return apk && apk.version ? `${base}-${apk.version}.apk` : `${base}.apk`;
}
