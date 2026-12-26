import { kitOf } from './kit.js';

/* A marca pública de cada academia: o que o app do aluno mostra (nome, logo, cores) e o que o build
 * do APK dela precisa (nome sob o ícone, id do Android). Nada aqui é segredo; equipe, contato e APK
 * ficam de fora. A rota pública responde sem sessão, porque o app mostra a marca já na tela de login. */

// Prefixo do id Android de todos os apps das academias. O id final sai do slug, que nunca muda:
// mudar o id faria o celular tratar a versão nova como outro app (sem atualizar por cima).
export const APP_ID_PREFIX = 'br.com.corpofitai.app';
export const APP_NAME_MAX = 30;
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export function appIdFor(slug) {
  const segment = String(slug).replace(/-/g, '_');
  return `${APP_ID_PREFIX}.${/^[0-9]/.test(segment) ? 'a' + segment : segment}`;
}

export function appNameOf(gym) {
  const own = typeof gym.appName === 'string' ? gym.appName.trim() : '';
  return (own || String(gym.name || '').trim()).slice(0, APP_NAME_MAX).trim();
}

export function publicBrand(gym, { panelUrl = '' } = {}) {
  const panel = /^https:\/\/[^/]+$/.test(panelUrl) ? panelUrl : '';
  return {
    slug: gym.slug,
    name: gym.name,
    appName: appNameOf(gym),
    appId: appIdFor(gym.slug),
    logoUrl: gym.logoUrl || '',
    brand: { primary: gym.brand?.primary, accent: gym.brand?.accent },
    // A versão do app que o super-admin publicou (o APK da academia); vazio = sem APK ainda.
    version: gym.apk?.version || '',
    // Onde o app baixa essa versão para se atualizar (o painel entrega o APK do Blob privado).
    apkUrl: gym.apk && panel ? `${panel}/api/apk/publico/${gym.slug}` : '',
    // O SHA-256 dessa versão: o app só instala o arquivo baixado se bater (vazio = sem atualização pelo app).
    apkSha256: gym.apk?.sha256 || '',
    // Se a academia inclui a IA: o app mostra o Coach só quando é verdade.
    ai: !!gym.aiEnabled,
    // O que a academia tem (kit.js): o app filtra os exercícios por isso. null = sem filtro.
    kit: kitOf(gym)
  };
}

export function brandRoutes({ json, db, panelUrl = () => '' }) {
  return {
    // GET /api/academia/marca?slug=demo-fit. Academia pausada não aparece: o app cai na marca padrão.
    'GET /api/academia/marca': async (req, res) => {
      const slug = new URL(req.url, 'http://x').searchParams.get('slug') || '';
      const gym = SLUG.test(slug) ? (db().gyms || []).find(g => g.slug === slug && g.status !== 'paused') : null;
      if (!gym) return json(res, 404, { error: 'academia não encontrada' });
      json(res, 200, { gym: publicBrand(gym, { panelUrl: panelUrl() }) });
    }
  };
}
