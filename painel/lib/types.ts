// Formatos que a API devolve nas rotas /api/academia/*.

export type Guardian = { name: string; email: string }
export type Student = { id: string; name: string; email: string; cpf?: string; phone?: string; cep?: string; street?: string; number?: string; complement?: string; city?: string; state?: string; planName?: string; status: string; paidThisMonth?: boolean; createdAt?: number; birthDate?: string; guardian?: Guardian }
export type Payment = { id: string; studentId: string; amountCents: number; method: string; period: string; paidOn: string }
export type PeriodRow = { studentId: string; name: string; paid: boolean; payment: Payment | null }
export type Plan = { id: string; name: string; priceCents: number; active: boolean }
export type Equipment = { id: string; name: string; status: string; number?: string; kind?: string; statusNote?: string; statusEta?: string; statusAt?: number; statusBy?: string }
export type DeviceLog = { id: string; at: number; deviceId: string; number: string; name: string; from: string; to: string; note: string; eta: string; by: string; byName: string }
export type DeviceReport = { id: string; at: number; number: string; deviceId: string; deviceName: string; text: string; studentName: string; status: string; resolvedAt?: number; answer?: string }
export type DeviceKind = { id: string; label: string; group: string }
export type GymContract = { version: number; text: string; sha256?: string; updatedAt: number }
export type ContractAccept = { studentId: string; email: string; name?: string; cpf?: string; phone?: string; version: number; sha256: string; at: number; ip?: string; userAgent?: string; app?: string; by?: 'student' | 'guardian'; guardianName?: string; guardianRelation?: string; text: string; textMatches: boolean }
export type HealthConsent = { studentId: string; kind: 'health'; granted: boolean; at: number; by: 'student' | 'guardian'; guardianName?: string; guardianRelation?: string; ip?: string; userAgent?: string; app?: string }
export type ContractEvent = { type: string; at: number; prev?: string; hash?: string; studentId?: string; version?: number; actor?: { kind: string; id?: string; name?: string }; ip?: string; userAgent?: string; app?: string; detail?: string }
export type ChainCheck = { ok: boolean; checked: number; legacy: number; head?: string; brokenAt?: number }
export type ContractProof = { gym: { name: string; slug: string }; events?: ContractEvent[]; chain?: ChainCheck; student: { id: string; name: string; email: string; cpf?: string; phone?: string; birthDate?: string; minor?: boolean; guardian?: Guardian | null }; accepts: ContractAccept[]; consents: HealthConsent[] }
export type ContractRow = { id: string; name: string; email: string; cpf?: string; phone?: string; cep?: string; street?: string; number?: string; complement?: string; city?: string; state?: string; version: number; at: number; by?: string; minor?: boolean; guardianName?: string; health?: 'granted' | 'denied' | 'none'; signed?: { count: number; at: number; pathname: string; fileName: string } | null }
export type GymKit = { equipment: string[]; machines: string[]; numbers?: Record<string, string[]>; names?: Record<string, string> }
export type KitOption = { id: string; group: string; label: string }
export type KitOptions = { equipment: KitOption[]; machines: KitOption[]; groups: { id: string; label: string }[] }
export type Entry = { id: string; studentId: string; name: string; at: number; allowed: boolean; reason: string; via?: 'qr' }
export type StaffRow = { userId: string; role: string; name: string }
export type StaffInvite = { email: string; role: string; at?: string }
