/* O que a academia tem, para filtrar os exercícios no app de todos os alunos e professores dela.
 * O gerente marca uma vez no painel (Equipamentos); o app recebe a lista com a marca
 * (GET /api/academia/marca, campo `kit`) e esconde o que não dá para fazer ali.
 *
 * Os ids são os mesmos do catálogo e do app (frontend lib/equipment.js ALL_EQUIPMENT e
 * lib/machine-kinds.js KIND_IDS); frontend lib/gym-kit.test.js confere as duas listas.
 * Peso corporal não entra: está sempre disponível. As quatro máquinas genéricas do catálogo
 * (alavanca, trenó, Smith, assistido) também não: quem decide são as máquinas marcadas. */

export const KIT_EQUIPMENT = [
  { id: 'dumbbell', group: 'livres', label: 'Halteres' },
  { id: 'barbell', group: 'livres', label: 'Barra' },
  { id: 'olympic barbell', group: 'livres', label: 'Barra olímpica' },
  { id: 'ez barbell', group: 'livres', label: 'Barra EZ' },
  { id: 'trap bar', group: 'livres', label: 'Barra hexagonal' },
  { id: 'weight plate', group: 'livres', label: 'Anilhas' },
  { id: 'kettlebell', group: 'livres', label: 'Kettlebell' },
  { id: 'landmine', group: 'livres', label: 'Landmine' },
  { id: 'weighted', group: 'livres', label: 'Colete ou cinto de peso' },
  { id: 'cable', group: 'polias', label: 'Polia (cross over)' },
  { id: 'rope', group: 'polias', label: 'Corda' },
  { id: 'bench', group: 'apoios', label: 'Banco reto' },
  { id: 'adjustable bench', group: 'apoios', label: 'Banco ajustável (inclinado e declinado)' },
  { id: 'pull-up bar', group: 'apoios', label: 'Barra fixa' },
  { id: 'band', group: 'acessorios', label: 'Elástico' },
  { id: 'resistance band', group: 'acessorios', label: 'Faixa elástica' },
  { id: 'suspension trainer', group: 'acessorios', label: 'Fita de suspensão (TRX)' },
  { id: 'stability ball', group: 'acessorios', label: 'Bola suíça' },
  { id: 'medicine ball', group: 'acessorios', label: 'Bola medicinal' },
  { id: 'bosu ball', group: 'acessorios', label: 'Bosu' },
  { id: 'roller', group: 'acessorios', label: 'Rolo de liberação' },
  { id: 'massage ball', group: 'acessorios', label: 'Bola de massagem' },
  { id: 'wheel roller', group: 'acessorios', label: 'Roda abdominal' },
  { id: 'sandbag', group: 'acessorios', label: 'Saco de areia' },
  { id: 'tire', group: 'acessorios', label: 'Pneu' },
  { id: 'hammer', group: 'acessorios', label: 'Marreta' },
  { id: 'clubbell', group: 'acessorios', label: 'Clubbell' },
  { id: 'macebell', group: 'acessorios', label: 'Macebell' },
  { id: 'stationary bike', group: 'cardio', label: 'Bicicleta ergométrica' },
  { id: 'elliptical machine', group: 'cardio', label: 'Elíptico' },
  { id: 'stepmill machine', group: 'cardio', label: 'Escada' },
  { id: 'skierg machine', group: 'cardio', label: 'SkiErg' },
  { id: 'upper body ergometer', group: 'cardio', label: 'Ergômetro de braços' }
];

export const KIT_MACHINES = [
  { id: 'leg-press', group: 'pernas', label: 'Leg press' },
  { id: 'hack-squat', group: 'pernas', label: 'Hack' },
  { id: 'squat-machine', group: 'pernas', label: 'Máquina de agachamento' },
  { id: 'belt-squat', group: 'pernas', label: 'Agachamento com cinto' },
  { id: 'leg-extension', group: 'pernas', label: 'Cadeira extensora' },
  { id: 'leg-curl', group: 'pernas', label: 'Mesa ou cadeira flexora' },
  { id: 'calf-raise', group: 'pernas', label: 'Panturrilha' },
  { id: 'hip-thrust', group: 'pernas', label: 'Máquina de hip thrust' },
  { id: 'hip-abduction', group: 'pernas', label: 'Abdutora e adutora' },
  { id: 'glute-machine', group: 'pernas', label: 'Glúteo (coice)' },
  { id: 'chest-press', group: 'empurrar', label: 'Supino máquina' },
  { id: 'pec-deck', group: 'empurrar', label: 'Voador (peck deck)' },
  { id: 'shoulder-press', group: 'empurrar', label: 'Desenvolvimento máquina' },
  { id: 'lateral-raise', group: 'empurrar', label: 'Elevação lateral máquina' },
  { id: 'triceps-machine', group: 'empurrar', label: 'Tríceps e paralelas máquina' },
  { id: 'lat-pulldown', group: 'puxar', label: 'Puxada alta' },
  { id: 'seated-row', group: 'puxar', label: 'Remada máquina' },
  { id: 't-bar-row', group: 'puxar', label: 'Remada cavalinho' },
  { id: 'biceps-curl', group: 'puxar', label: 'Bíceps máquina (Scott)' },
  { id: 'back-extension', group: 'puxar', label: 'Banco lombar e GHD' },
  { id: 'smith', group: 'outras', label: 'Smith' },
  { id: 'assisted-pullup', group: 'outras', label: 'Barra e paralelas assistidas' },
  { id: 'ab-machine', group: 'outras', label: 'Abdominal e rotação máquina' },
  { id: 'push-sled', group: 'outras', label: 'Trenó de empurrar' },
  { id: 'cardio', group: 'outras', label: 'Esteira, bike, remo e outros de cardio' },
  { id: 'pilates', group: 'outras', label: 'Reformer de pilates' },
  { id: 'other', group: 'outras', label: 'Outras máquinas' }
];

export const KIT_GROUPS = [
  { id: 'livres', label: 'Pesos livres' },
  { id: 'polias', label: 'Polias' },
  { id: 'apoios', label: 'Bancos e barra fixa' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'pernas', label: 'Máquinas de pernas' },
  { id: 'empurrar', label: 'Máquinas de empurrar' },
  { id: 'puxar', label: 'Máquinas de puxar' },
  { id: 'outras', label: 'Outras máquinas' }
];

const EQ_IDS = new Set(KIT_EQUIPMENT.map(e => e.id));
const MK_IDS = new Set(KIT_MACHINES.map(m => m.id));

/** Só os ids conhecidos, sem repetir, na ordem das listas. Lixo vira lista vazia. */
export function cleanKit(input) {
  const pick = (list, ids) => {
    const have = new Set(Array.isArray(list) ? list.filter(v => typeof v === 'string') : []);
    return [...ids].filter(id => have.has(id));
  };
  return { equipment: pick(input?.equipment, EQ_IDS), machines: pick(input?.machines, MK_IDS) };
}

/* Números das máquinas: o que está pintado ou colado em cada aparelho ("34"), para o app dizer ao
 * aluno qual máquina usar. { 'leg-press': ['34', '35'], cable: ['12'] }: só itens marcados no kit,
 * códigos curtos (letras, números e hífen), cada um uma vez, em ordem. */
const NUMBER_RE = /^[A-Za-z0-9-]{1,8}$/;
const MAX_NUMBERS = 40;
const byNumber = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true });

export function cleanNumbers(input, kit) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const marked = new Set([...(kit?.equipment || []), ...(kit?.machines || [])]);
  const out = {};
  for (const id of [...EQ_IDS, ...MK_IDS]) {
    if (!marked.has(id) || !Array.isArray(input[id])) continue;
    const list = [...new Set(input[id].filter(v => typeof v === 'string').map(v => v.trim().toUpperCase()).filter(v => NUMBER_RE.test(v)))].sort(byNumber).slice(0, MAX_NUMBERS);
    if (list.length) out[id] = list;
  }
  return out;
}

/* Nome de cada número ("3" → "Leg press 45°"), para as etiquetas e o app separarem máquinas do
 * mesmo tipo. Só números em uso; texto simples de até 40 letras. */
const NAME_MAX = 40;
export function cleanNumberNames(input, numbers) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const used = new Set(Object.values(numbers || {}).flat());
  const out = {};
  for (const n of [...used].sort(byNumber)) {
    const v = input[n];
    if (typeof v !== 'string') continue;
    const name = v.replace(/[<>\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (name) out[n] = name;
  }
  return out;
}

/** O kit salvo de uma academia, ou null quando o gerente ainda não marcou nada (sem filtro). */
export function kitOf(gym) {
  if (!gym?.kit) return null;
  const kit = cleanKit(gym.kit);
  if (!kit.equipment.length && !kit.machines.length) return null;
  const numbers = cleanNumbers(gym.kit.numbers, kit);
  if (!Object.keys(numbers).length) return kit;
  const names = cleanNumberNames(gym.kit.names, numbers);
  return Object.keys(names).length ? { ...kit, numbers, names } : { ...kit, numbers };
}
