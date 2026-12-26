// Menor de idade (menos de 18 anos completos hoje): precisa de responsável (LGPD art. 14).
export function isMinorBirth(birthDate: string, now = new Date()): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!m) return false
  let age = now.getFullYear() - Number(m[1])
  const month = now.getMonth() + 1
  if (month < Number(m[2]) || (month === Number(m[2]) && now.getDate() < Number(m[3]))) age--
  return age >= 0 && age < 18
}
