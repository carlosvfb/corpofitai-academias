'use client'
// O contrato da academia para imprimir ou salvar em PDF (Ctrl+P): logo e nome da academia, o texto
// da versão em vigor com as cláusulas em destaque, e os campos de assinatura. Escolhendo um aluno,
// o nome e o e-mail dele já saem preenchidos.
import { useState } from 'react'
import { formatCpf } from '@/lib/cpf.ts'
import { useGym, useGymData } from '@/components/GymContext.tsx'
import { Notices } from '@/components/PageHead.tsx'
import { contractParagraphs } from '@/lib/contract-text.ts'
import type { GymContract, ContractRow } from '@/lib/types.ts'

const day = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })

const PRINT_CSS = `
@page { size: A4; margin: 18mm 16mm }
@media print {
  .side, .no-print { display: none !important }
  .shell, .main { display: block !important; padding: 0 !important; margin: 0 !important; background: #fff !important }
  body { background: #fff !important }
  .contract-sheet { border: 0 !important; box-shadow: none !important; padding: 0 !important; max-width: none !important; background: #fff !important }
  .contract-sheet, .contract-sheet * { color: #111 !important }
  .contract-sheet p { break-inside: avoid-page }
  .contract-sign { break-inside: avoid }
}
.contract-sheet { max-width: 820px; margin: 0 auto; background: #fff; color: #111; border-radius: 14px; padding: 48px 56px; box-shadow: 0 10px 40px rgba(0,0,0,.35) }
.contract-sheet * { color: #111 }
.contract-head { display: flex; align-items: center; gap: 18px; padding-bottom: 18px; border-bottom: 3px solid var(--brand, #111) }
.contract-head img { width: 72px; height: 72px; object-fit: contain; border-radius: 12px }
.contract-head .mark { width: 72px; height: 72px; border-radius: 12px; display: grid; place-items: center; font-size: 34px; font-weight: 800; background: var(--brand, #111); color: var(--brand-ink, #fff) !important }
.contract-head h1 { margin: 0; font-size: 26px; letter-spacing: .01em }
.contract-head .sub { color: #555 !important; font-size: 13px; margin-top: 4px }
.contract-title { text-align: center; font-size: 17px; letter-spacing: .12em; text-transform: uppercase; margin: 30px 0 22px }
.contract-body p { text-align: justify; line-height: 1.65; font-size: 14px; margin: 0 0 12px; white-space: pre-line }
.contract-body strong { font-weight: 800; text-decoration: underline }
.contract-party { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 28px; margin: 26px 0 8px; font-size: 14px }
.contract-party span { display: block; border-bottom: 1px solid #999; min-height: 22px; padding: 2px 0 }
.contract-party label { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #666 !important }
.contract-sign { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 60px; text-align: center; font-size: 13px }
.contract-sign div { border-top: 1px solid #111; padding-top: 8px }
.contract-foot { margin-top: 36px; font-size: 11px; color: #777 !important; text-align: center }
`

export default function ImprimirContrato() {
  const { name, logoUrl } = useGym()
  const { data, error } = useGymData<{ contract: GymContract | null; students: ContractRow[] }>('/api/academia/contrato')
  const [studentId, setStudentId] = useState('')

  if (!data) return <Notices error={error} notice={error ? '' : 'Carregando…'} />
  const contract = data.contract
  const student = data.students.find(s => s.id === studentId) || null

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
        <button type="button" className="btn btn-primary" disabled={!contract} onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
        <button type="button" className="btn btn-ghost" onClick={() => history.back()}>Voltar</button>
        {contract && (
          <select className="select" aria-label="Aluno do contrato" value={studentId} onChange={e => setStudentId(e.target.value)} style={{ minWidth: 260 }}>
            <option value="">Em branco (preencher à mão)</option>
            {[...data.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>
      {!contract && <p className="empty">A academia ainda não tem contrato. O gerente cola o texto na página Contrato.</p>}
      {contract && (
        <article className="contract-sheet">
          <header className="contract-head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logoUrl ? <img src={logoUrl} alt="" /> : <span className="mark">{name.slice(0, 1).toUpperCase()}</span>}
            <div>
              <h1>{name}</h1>
              <div className="sub">Contrato de prestação de serviços · versão {contract.version} de {day(contract.updatedAt)}</div>
            </div>
          </header>
          <h2 className="contract-title">Contrato de prestação de serviços</h2>
          <div className="contract-party">
            <div><label>Aluno</label><span>{student?.name || ''}</span></div>
            <div><label>CPF</label><span>{student?.cpf ? formatCpf(student.cpf) : ''}</span></div>
            <div><label>E-mail</label><span>{student?.email || ''}</span></div>
            <div><label>Telefone</label><span>{student?.phone || ''}</span></div>
          </div>
          <div className="contract-body" style={{ marginTop: 22 }}>
            {contractParagraphs(contract.text).map((p, i) => (
              <p key={i}>{p.map((x, j) => (x.strong ? <strong key={j}>{x.text}</strong> : <span key={j}>{x.text}</span>))}</p>
            ))}
          </div>
          <p style={{ marginTop: 34, fontSize: 14 }}>Local e data: ______________________________, ____ de ________________ de ________.</p>
          <div className="contract-sign">
            <div>{student?.name || 'Aluno'}{student?.minor ? <><br />ou responsável legal{student.guardianName ? `: ${student.guardianName}` : ''}</> : null}</div>
            <div>{name}</div>
          </div>
          <p className="contract-foot">Versão {contract.version} do contrato de {name}. O aluno também pode aceitar este mesmo texto no app da academia.</p>
        </article>
      )}
    </>
  )
}
