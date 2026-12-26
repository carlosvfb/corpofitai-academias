// Primeiro acesso da equipe pelo painel (/login/academias): o que se manda e o que se mostra.
// Funções puras; a rota app/api/sessao/primeiro-acesso cria a conta na API e abre a sessão.

export const PASSWORD_MIN = 10

export type FirstAccessInput = { name: string; email: string; password: string; confirm: string }

/** O problema do formulário antes de mandar, ou '' quando está tudo certo. */
export function firstAccessProblem(f: FirstAccessInput): string {
  if (!f.name.trim()) return 'Digite seu nome.'
  if (f.name.trim().length > 40) return 'O nome pode ter até 40 letras.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'Digite o e-mail em que o gerente te convidou.'
  if (f.password.length < PASSWORD_MIN) return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`
  if (f.password !== f.confirm) return 'As duas senhas não são iguais.'
  return ''
}

/** A mensagem para cada recusa da API no cadastro. */
export function firstAccessError(status: number, code: string | undefined): string {
  switch (code) {
    case 'not-invited': return 'Este e-mail não foi convidado para a equipe de nenhuma academia. Peça ao gerente para te adicionar em Equipe com esse e-mail.'
    case 'email-taken': return 'Já existe uma conta com esse e-mail. Entre com a sua senha na tela de login.'
    case 'name-taken': return 'Esse nome já está em uso. Use seu nome completo ou acrescente o sobrenome.'
    case 'too-short': return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`
    case 'too-long': return 'A senha é longa demais.'
    case 'too-common': return 'Essa senha é fácil de adivinhar. Escolha outra, sem o seu nome.'
    case 'email-invalid': return 'Digite um e-mail válido.'
  }
  if (status === 429) return 'Muitas tentativas. Espere um pouco e tente de novo.'
  return 'Não foi possível criar a conta. Tente de novo.'
}
