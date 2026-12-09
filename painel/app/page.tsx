import Link from 'next/link'

export default function Entrada() {
  return (
    <main className="gate">
      <section className="poster">
        <div className="brandmark"><span className="dot">C</span> CORPOFIT AI</div>
        <div>
          <p className="eyebrow">Painel das academias</p>
          <h1 className="display">Sua academia,<br /><em>no controle.</em></h1>
          <p className="lede">Alunos, mensalidades, catraca, planos e equipe num só lugar. O aluno treina no app com a marca da academia; a equipe cuida de tudo por aqui.</p>
        </div>
        <div className="ticker">
          <span className="chip"><b>App próprio</b> com a marca da academia</span>
          <span className="chip"><b>Catraca</b> ligada à mensalidade</span>
          <span className="chip"><b>Sem cartão</b> guardado no sistema</span>
        </div>
      </section>
      <section className="gate-form">
        <div className="choices">
          <p className="eyebrow">Como você quer entrar?</p>
          <Link href="/login/academias" className="choice">
            <span className="arrow">→</span>
            <span className="eyebrow">Gerente e recepção</span>
            <div className="display">Sou da academia</div>
            <span className="muted">Alunos, mensalidades, catraca e equipe.</span>
          </Link>
          <Link href="/login/admin" className="choice" style={{ ['--choice' as string]: 'var(--ember)' }}>
            <span className="arrow">→</span>
            <span className="eyebrow">CorpoFit AI</span>
            <div className="display">Administrador</div>
            <span className="muted">Cadastro e configuração das academias.</span>
          </Link>
        </div>
      </section>
    </main>
  )
}
