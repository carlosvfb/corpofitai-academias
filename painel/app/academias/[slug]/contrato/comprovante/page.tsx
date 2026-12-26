'use client'
// O comprovante de aceite do contrato de um aluno, para imprimir ou salvar em PDF (Ctrl+P).
// Cada aceite com data e hora, de onde veio (IP, aparelho, versão do app), a impressão digital
// (SHA-256) e o texto exato da versão aceita.
import { useSearchParams } from 'next/navigation'
import { useGymData } from '@/components/GymContext.tsx'
import { Notices } from '@/components/PageHead.tsx'
import type { ContractProof } from '@/lib/types.ts'

const RELATION: Record<string, string> = { mae: 'mãe', pai: 'pai', responsavel: 'responsável legal' }
const when = (ms: number) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'America/Sao_Paulo' })

export default function Comprovante() {
  const aluno = useSearchParams().get('aluno') || ''
  const { data, error } = useGymData<ContractProof>('/api/academia/contrato/comprovante', `&aluno=${encodeURIComponent(aluno)}`)

  if (!data) return <Notices error={error} notice={error ? '' : 'Carregando…'} />

  return (
    <article className="card proof" style={{ maxWidth: 820 }}>
      <style>{`@media print { .side, .no-print { display: none !important } .shell { display: block !important } .proof { border: 0 !important; box-shadow: none !important; color: #000 !important; background: #fff !important } .proof * { color: #000 !important } }`}</style>
      <div className="no-print" style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
        <button type="button" className="btn btn-ghost" onClick={() => history.back()}>Voltar</button>
      </div>
      <h1 className="display" style={{ marginTop: 0 }}>Comprovante de aceite do contrato</h1>
      <p><strong>Academia:</strong> {data.gym.name}<br /><strong>Aluno:</strong> {data.student.name}<br /><strong>E-mail da conta:</strong> {data.student.email}{data.student.birthDate ? <><br /><strong>Nascimento:</strong> {data.student.birthDate.split('-').reverse().join('/')}{data.student.minor ? ' (menor de idade)' : ''}</> : null}{data.student.guardian ? <><br /><strong>Responsável cadastrado pela academia:</strong> {data.student.guardian.name} ({data.student.guardian.email})</> : null}</p>
      {data.accepts.length === 0 && <p className="empty">Este aluno ainda não aceitou nenhuma versão do contrato.</p>}
      {data.accepts.map(a => (
        <section key={a.version + '-' + a.at} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 16 }}>
          <h2 className="display" style={{ fontSize: 18 }}>Versão {a.version}, aceita em {when(a.at)} (horário de Brasília)</h2>
          <ul style={{ lineHeight: 1.7, paddingLeft: 18 }}>
            <li><strong>Como:</strong> conta logada no app da academia, com o e-mail acima, tocando em &quot;Li e aceito&quot; depois de rolar o texto até o fim.</li>
            {a.by === 'guardian' && <li><strong>Aceito pelo responsável:</strong> {a.guardianName} ({RELATION[a.guardianRelation || ''] || a.guardianRelation}), que confirmou no app ser o responsável legal.</li>}
            <li><strong>Endereço de internet (IP):</strong> {a.ip || 'não registrado'}</li>
            <li><strong>Aparelho:</strong> {a.userAgent || 'não registrado'}</li>
            <li><strong>Versão do app:</strong> {a.app || 'não registrada'}</li>
            <li style={{ wordBreak: 'break-all' }}><strong>Impressão digital do texto (SHA-256):</strong> {a.sha256}</li>
            <li><strong>Texto conferido:</strong> {a.textMatches ? 'o texto abaixo é exatamente o que foi aceito.' : 'o texto desta versão não está mais guardado.'}</li>
          </ul>
          {a.text && <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55, padding: 14, border: '1px solid var(--line)', borderRadius: 10 }}>{a.text}</div>}
        </section>
      ))}
      <section style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 16 }}>
        <h2 className="display" style={{ fontSize: 18 }}>Dados de saúde (consentimento específico, LGPD art. 11)</h2>
        {(data.consents || []).length === 0 && <p className="empty">Sem resposta ainda.</p>}
        <ul style={{ lineHeight: 1.7, paddingLeft: 18 }}>
          {(data.consents || []).map(c => (
            <li key={c.at}><strong>{c.granted ? 'Autorizou' : 'Não autorizou'}</strong> em {when(c.at)}{c.by === 'guardian' ? `, pelo responsável ${c.guardianName} (${RELATION[c.guardianRelation || ''] || c.guardianRelation})` : ''}. IP {c.ip || 'não registrado'}, app {c.app || 'não registrado'}.</li>
          ))}
        </ul>
      </section>
      <p className="muted" style={{ marginTop: 20, fontSize: 13 }}>Emitido em {when(Date.now())}. Registro mantido pelo sistema da academia.</p>
    </article>
  )
}
