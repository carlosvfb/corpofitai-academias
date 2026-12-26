/* Alunos de uma academia: cadastro e situação. Só o necessário para a recepção (nome, e-mail,
 * telefone e plano). CPF, endereço e dados de saúde não entram aqui (minimização da LGPD).
 * A data de nascimento é opcional e serve para uma coisa: saber se o aluno é menor de idade. Menor
 * precisa de um responsável (nome e e-mail), que é quem aceita o contrato e autoriza os dados de
 * saúde no app (LGPD art. 14; Código Civil, arts. 3º a 5º). */

export const STUDENT_STATUSES = ['ENROLLED', 'ACTIVE', 'SUSPENDED', 'CANCELLED'];

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ADULT_AGE = 18;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A idade em anos completos numa data (ms), ou null para uma data inválida. */
export function ageOn(birthDate, now) {
  const m = DATE.exec(birthDate || '');
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const born = new Date(Date.UTC(y, mo - 1, d));
  if (born.getUTCFullYear() !== y || born.getUTCMonth() !== mo - 1 || born.getUTCDate() !== d) return null;
  const t = new Date(now);
  let age = t.getUTCFullYear() - y;
  if (t.getUTCMonth() < mo - 1 || (t.getUTCMonth() === mo - 1 && t.getUTCDate() < d)) age--;
  return age;
}

/** Se o aluno é menor de idade hoje. Sem data de nascimento, conta como adulto (a recepção informa). */
export const isMinor = (student, now) => { const a = ageOn(student?.birthDate, now); return a !== null && a < ADULT_AGE; };

/** Data de nascimento e responsável, validados. Menor sem responsável não passa. */
export function parseMinorInfo(input, { now }) {
  const birthDate = clean(input?.birthDate, 10);
  if (!birthDate) return { ok: true, value: { birthDate: '', guardian: null } };
  const age = ageOn(birthDate, now);
  if (age === null || age < 0 || age > 120) return { ok: false, code: 'birthDate', error: 'data de nascimento inválida' };
  if (age >= ADULT_AGE) return { ok: true, value: { birthDate, guardian: null } };
  const name = clean(input?.guardianName, 80);
  const email = clean(input?.guardianEmail, 120).toLowerCase();
  if (name.length < 2) return { ok: false, code: 'guardian', error: 'aluno menor de idade precisa do nome do responsável' };
  if (!EMAIL.test(email)) return { ok: false, code: 'guardian', error: 'aluno menor de idade precisa do e-mail do responsável' };
  return { ok: true, value: { birthDate, guardian: { name, email } } };
}

/* CPF: 11 dígitos com os dois dígitos verificadores certos. Guardado só com os números; identifica
 * o aluno no contrato e no comprovante do aceite. */
export const normalizeCpf = v => String(v ?? '').replace(/\D/g, '');
export function isValidCpf(v) {
  const d = normalizeCpf(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = len => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}
export const formatCpf = v => { const d = normalizeCpf(v); return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : d; };

/* Endereço do aluno, para a qualificação do CONTRATANTE no contrato. Tudo opcional na API (o
 * painel pede); CEP com 8 números e UF entre as 27 siglas. */
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
export const ADDRESS_KEYS = ['cep', 'street', 'number', 'complement', 'city', 'state'];
export function parseAddress(input) {
  const cep = String(input?.cep ?? '').replace(/\D/g, '');
  if (cep && cep.length !== 8) return { ok: false, code: 'cep', error: 'CEP inválido: são 8 números' };
  const state = clean(input?.state, 2).toUpperCase();
  if (state && !UFS.includes(state)) return { ok: false, code: 'state', error: 'UF inválida: use a sigla do estado, como DF ou SP' };
  const value = { cep, street: clean(input?.street, 120), number: clean(input?.number, 10), complement: clean(input?.complement, 60), city: clean(input?.city, 60), state };
  return { ok: true, value: Object.fromEntries(Object.entries(value).filter(([, v]) => v)) };
}

const cpfTaken = (students, cpf, exceptId) => !!cpf && students.some(s => s.id !== exceptId && s.status !== 'CANCELLED' && s.cpf === cpf);

export function parseStudent(input, { now = Date.now() } = {}) {
  const name = clean(input.name, 80);
  if (!name) return { ok: false, code: 'name', error: 'o aluno precisa de um nome' };
  const email = clean(input.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, code: 'email', error: 'e-mail inválido' };
  const cpf = normalizeCpf(input.cpf);
  if (cpf && !isValidCpf(cpf)) return { ok: false, code: 'cpf', error: 'CPF inválido: confira os 11 números' };
  const address = parseAddress(input);
  if (!address.ok) return address;
  const minor = parseMinorInfo(input, { now });
  if (!minor.ok) return minor;
  return {
    ok: true,
    value: {
      name,
      email,
      phone: clean(input.phone, 30),
      ...(cpf ? { cpf } : {}),
      ...address.value,
      planName: clean(input.planName, 60),
      ...(minor.value.birthDate ? { birthDate: minor.value.birthDate } : {}),
      ...(minor.value.guardian ? { guardian: minor.value.guardian } : {}),
      status: 'ENROLLED'
    }
  };
}

// Devolve a nova lista. Lança erro com `code` quando o e-mail já tem matrícula ativa.
export function addStudent(students, value, { id, now }) {
  if (students.some(s => s.email === value.email && s.status !== 'CANCELLED')) {
    const err = new Error('já existe um aluno ativo com esse e-mail'); err.code = 'email-taken'; throw err;
  }
  if (cpfTaken(students, value.cpf)) { const err = new Error('já existe um aluno ativo com esse CPF'); err.code = 'cpf-taken'; throw err; }
  const student = { id, ...value, createdAt: now, updatedAt: now };
  return { students: [...students, student], student };
}

/** Um aluno cancelado pode voltar (rematrícula) se o e-mail dele não estiver em outro aluno em uso. */
export function canRejoin(students, id) {
  const current = students.find(s => s.id === id);
  if (!current || current.status !== 'CANCELLED') return false;
  return !students.some(s => s.id !== id && s.status !== 'CANCELLED' && s.email === current.email) && !cpfTaken(students, current.cpf, id);
}

export function setStatus(students, id, status, { now }) {
  if (!STUDENT_STATUSES.includes(status)) { const err = new Error('situação inválida'); err.code = 'status'; throw err; }
  const current = students.find(s => s.id === id);
  if (!current) { const err = new Error('aluno não encontrado'); err.code = 'not-found'; throw err; }
  const student = { ...current, status, updatedAt: now };
  return { students: students.map(s => (s.id === id ? student : s)), student };
}

/**
 * Edita nome, e-mail, telefone, nascimento e responsável de um aluno (o plano e a situação têm
 * rotas próprias). `value` vem de parseStudent. Lança erro com `code` para aluno inexistente ou
 * e-mail de outro aluno em uso.
 */
export function editStudent(students, id, value, { now }) {
  const current = students.find(s => s.id === id);
  if (!current) { const err = new Error('aluno não encontrado'); err.code = 'not-found'; throw err; }
  if (students.some(s => s.id !== id && s.status !== 'CANCELLED' && s.email === value.email)) {
    const err = new Error('já existe outro aluno em uso com esse e-mail'); err.code = 'email-taken'; throw err;
  }
  if (cpfTaken(students, value.cpf, id)) { const err = new Error('já existe outro aluno em uso com esse CPF'); err.code = 'cpf-taken'; throw err; }
  const { birthDate: _b, guardian: _g, cpf: _c, ...kept } = current;
  const rest = Object.fromEntries(Object.entries(kept).filter(([k]) => !ADDRESS_KEYS.includes(k)));
  const address = Object.fromEntries(ADDRESS_KEYS.filter(k => value[k]).map(k => [k, value[k]]));
  const student = {
    ...rest, name: value.name, email: value.email, phone: value.phone, ...(value.cpf ? { cpf: value.cpf } : {}), ...address,
    ...(value.birthDate ? { birthDate: value.birthDate } : {}), ...(value.guardian ? { guardian: value.guardian } : {}),
    updatedAt: now
  };
  return { students: students.map(s => (s.id === id ? student : s)), student };
}

/** Muda a data de nascimento e o responsável de um aluno já cadastrado. */
export function setMinorInfo(students, id, info, { now }) {
  const current = students.find(s => s.id === id);
  if (!current) { const err = new Error('aluno não encontrado'); err.code = 'not-found'; throw err; }
  const { birthDate, guardian } = info;
  const { birthDate: _b, guardian: _g, ...rest } = current;
  const student = { ...rest, ...(birthDate ? { birthDate } : {}), ...(guardian ? { guardian } : {}), updatedAt: now };
  return { students: students.map(s => (s.id === id ? student : s)), student };
}
