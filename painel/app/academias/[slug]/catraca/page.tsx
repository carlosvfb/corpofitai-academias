'use client'
// Catraca: a recepção confere a entrada lendo o QR do app do aluno (leitor USB ou câmera) ou
// escolhendo o aluno. A API libera só matrícula ativa com o mês pago, e o QR só uma vez.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import QrReader from '@/components/QrReader.tsx'
import { ENTRY_REASON } from '@/lib/labels.ts'
import type { Entry, Student } from '@/lib/types.ts'

export default function Catraca() {
  const { name } = useGym()
  const students = useGymData<{ students: Student[] }>('/api/academia/alunos')
  const { data, error, setError, reload } = useGymData<{ entries: Entry[] }>('/api/academia/catraca')
  const post = useGymPost()
  const [studentId, setStudentId] = useState('')
  const [last, setLast] = useState<Entry | null>(null)
  const [busy, setBusy] = useState(false)

  const options = (students.data?.students ?? [])
    .filter(s => s.status !== 'CANCELLED')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  async function send(body: { studentId: string } | { qr: string }) {
    setBusy(true); setError(''); setLast(null)
    try {
      const r = await post<{ entry: Entry }>('/api/academia/catraca/entrada', body)
      setLast(r.entry)
      setStudentId('')
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  function check(e: FormEvent) {
    e.preventDefault()
    send({ studentId })
  }

  return (
    <>
      <PageHead eyebrow={name} title="Catraca" />
      <Notices error={error || students.error} />
      <div className="grid grid-2">
        <section className="card" aria-labelledby="conferir">
          <h2 id="conferir" className="display">Conferir entrada</h2>
          <QrReader busy={busy} onCode={qr => send({ qr })} />
          <div className="or-line">ou escolha o aluno</div>
          <form onSubmit={check}>
            <div className="field">
              <label htmlFor="c-aluno">Aluno</label>
              <select id="c-aluno" className="select" required value={studentId} onChange={e => setStudentId(e.target.value)}>
                <option value="">Escolha o aluno</option>
                {options.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Conferindo…' : 'Conferir e liberar'}</button>
          </form>
          {last && (
            <div role="status" className={`verdict ${last.allowed ? 'verdict-ok' : 'verdict-bad'}`}>
              <span className="display">{last.allowed ? 'Liberado' : 'Bloqueado'}</span>
              <span>{last.name || 'Aluno'}{last.allowed ? '' : ` · ${ENTRY_REASON[last.reason] || last.reason}`}</span>
            </div>
          )}
        </section>
        <section className="card" aria-label="Últimas entradas">
          <h2 className="display">Últimas 50</h2>
          {data?.entries.length === 0 && <p className="empty">Nenhuma entrada ainda.</p>}
          <ul className="rows">
            {data?.entries.map(e => (
              <li key={e.id} className="row">
                <div className="grow"><strong>{e.name || 'Aluno não encontrado'}</strong><div className="sub">{new Date(e.at).toLocaleString('pt-BR')}{e.via === 'qr' ? ' · QR' : ''}</div></div>
                <span className={`badge ${e.allowed ? 'badge-ok' : 'badge-bad'}`}>{ENTRY_REASON[e.reason] || e.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
