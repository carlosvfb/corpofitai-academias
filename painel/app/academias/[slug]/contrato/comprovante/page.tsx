'use client'
// O comprovante de aceite do contrato de um aluno, para imprimir ou salvar em PDF (Ctrl+P).
// Cada aceite com data e hora, de onde veio (IP, aparelho, versão do app), a impressão digital
// (SHA-256) e o texto exato da versão aceita.
import { useSearchParams } from 'next/navigation'
import { useGymData } from '@/components/GymContext.tsx'
import { Notices } from '@/components/PageHead.tsx'
import type { ContractProof } from '@/lib/types.ts'
import { formatCpf } from '@/lib/cpf.ts'
import { describeEvent, originOf } from '@/lib/contract-events.ts'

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
      <p><strong>Academia:</strong> {data.gym.name}<br /><strong>Aluno:</strong> {data.student.name}<br /><strong>CPF:</strong> {data.student.cpf ? formatCpf(data.student.cpf) : 'não informado no cadastro'}<br /><strong>E-mail da conta:</strong> {data.student.email}{data.student.phone ? <><br /><strong>Telefone:</strong> {data.student.phone}</> : null}{data.student.birthDate ? <><br /><strong>Nascimento:</strong> {data.student.birthDate.split('-').reverse().join('/')}{data.student.minor ? ' (menor de idade)' : ''}</> : null}{data.student.guardian ? <><br /><strong>Responsável cadastrado pela academia:</strong> {data.student.guardian.name} ({data.student.guardian.email})</> : null}</p>
      {data.accepts.length === 0 && <p className="empty">Este aluno ainda não aceitou nenhuma versão do contrato.</p>}
      {data.accepts.map(a => (
        <section key={a.version + '-' + a.at} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 16 }}>
          <h2 className="display" style={{ fontSize: 18 }}>Versão {a.version}, aceita em {when(a.at)} (horário de Brasília)</h2>
          <ul style={{ lineHeight: 1.7, paddingLeft: 18 }}>
            <li><strong>Como:</strong> conta logada no app da academia, com o e-mail acima, tocando em &quot;Li e aceito&quot; depois de rolar o texto até o fim.</li>
            <li><strong>Quem aceitou (cadastro na hora do aceite):</strong> {a.name || data.student.name}, CPF {a.cpf ? formatCpf(a.cpf) : 'não informado na época'}, e-mail {a.email}{a.phone ? `, telefone ${a.phone}` : ''}</li>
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
      <section style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 16 }}>
        <h2 className="display" style={{ fontSize: 18 }}>Histórico do contrato (auditoria)</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Tudo o que aconteceu com o contrato deste aluno, em ordem, com data e hora de Brasília. Nada deste registro pode ser apagado pela equipe.</p>
        {data.chain && (data.chain.ok
          ? <p className="notice notice-ok" style={{ fontSize: 13 }}>Registro íntegro: os {data.chain.checked} eventos da academia estão encadeados por hash (SHA-256) e nenhum foi alterado, removido ou trocado de ordem.{data.chain.legacy ? ` ${data.chain.legacy} evento(s) de antes do encadeamento ficam fora da conferência.` : ''}{data.chain.head ? <span style={{ display: 'block', wordBreak: 'break-all', marginTop: 4 }}>Hash mais recente: {data.chain.head}</span> : null}</p>
          : <p className="notice notice-error" style={{ fontSize: 13 }}>Atenção: a corrente de hashes não confere a partir do evento {(data.chain.brokenAt ?? 0) + 1} da academia. Algum registro foi alterado fora do sistema.</p>)}
        {(data.events || []).length === 0 && <p className="empty">Sem eventos registrados (os registros começaram nesta versão do sistema).</p>}
        <ol style={{ lineHeight: 1.6, paddingLeft: 20 }}>
          {(data.events || []).map((e, i) => (
            <li key={i} style={{ marginBottom: 6 }}>
              <strong>{when(e.at)}</strong>: {describeEvent(e)}
              {originOf(e) && <div className="muted" style={{ fontSize: 12, wordBreak: 'break-all' }}>{originOf(e)}</div>}
              {e.hash && <div className="muted" style={{ fontSize: 11, wordBreak: 'break-all', fontFamily: 'monospace' }}>hash {e.hash}</div>}
            </li>
          ))}
        </ol>
      </section>
      <p className="muted" style={{ marginTop: 20, fontSize: 13 }}>Emitido em {when(Date.now())}. Registro mantido pelo sistema da academia.</p>
    </article>
  )
}
