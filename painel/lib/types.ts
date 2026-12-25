// Formatos que a API devolve nas rotas /api/academia/*.

export type Student = { id: string; name: string; email: string; phone?: string; planName?: string; status: string; createdAt?: number }
export type Payment = { id: string; studentId: string; amountCents: number; method: string; period: string; paidOn: string }
export type PeriodRow = { studentId: string; name: string; paid: boolean; payment: Payment | null }
export type Plan = { id: string; name: string; priceCents: number; active: boolean }
export type Equipment = { id: string; name: string; status: string }
export type Entry = { id: string; studentId: string; name: string; at: number; allowed: boolean; reason: string; via?: 'qr' }
export type StaffRow = { userId: string; role: string; name: string }
export type StaffInvite = { email: string; role: string; at?: string }
