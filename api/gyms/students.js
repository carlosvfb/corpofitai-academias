/* Alunos de uma academia: cadastro e situação. Só o necessário para a recepção (nome, e-mail,
 * telefone e plano). CPF, endereço e dados de saúde não entram aqui (minimização da LGPD). */

export const STUDENT_STATUSES = ['ENROLLED', 'ACTIVE', 'SUSPENDED', 'CANCELLED'];

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseStudent(input) {
  const name = clean(input.name, 80);
  if (!name) return { ok: false, code: 'name', error: 'o aluno precisa de um nome' };
  const email = clean(input.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, code: 'email', error: 'e-mail inválido' };
  return {
    ok: true,
    value: {
      name,
      email,
      phone: clean(input.phone, 30),
      planName: clean(input.planName, 60),
      status: 'ENROLLED'
    }
  };
}

// Devolve a nova lista. Lança erro com `code` quando o e-mail já tem matrícula ativa.
export function addStudent(students, value, { id, now }) {
  if (students.some(s => s.email === value.email && s.status !== 'CANCELLED')) {
    const err = new Error('já existe um aluno ativo com esse e-mail'); err.code = 'email-taken'; throw err;
  }
  const student = { id, ...value, createdAt: now, updatedAt: now };
  return { students: [...students, student], student };
}

export function setStatus(students, id, status, { now }) {
  if (!STUDENT_STATUSES.includes(status)) { const err = new Error('situação inválida'); err.code = 'status'; throw err; }
  const current = students.find(s => s.id === id);
  if (!current) { const err = new Error('aluno não encontrado'); err.code = 'not-found'; throw err; }
  const student = { ...current, status, updatedAt: now };
  return { students: students.map(s => (s.id === id ? student : s)), student };
}
