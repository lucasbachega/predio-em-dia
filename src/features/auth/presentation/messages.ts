import type { SignInError } from '../application/auth-gateway';

export function signInErrorMessage(error: SignInError): string {
  switch (error.kind) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'network':
      return 'Sem conexão. Conecte-se à internet para entrar.';
    case 'unexpected':
      return 'Não foi possível entrar agora. Tente de novo em instantes.';
  }
}

export function signOutWarning(pendingChanges: number): string {
  if (pendingChanges === 0) return 'Você precisará entrar de novo para ver seus chamados.';
  const plural =
    pendingChanges === 1
      ? 'alteração ainda não foi enviada'
      : 'alterações ainda não foram enviadas';
  return `${pendingChanges} ${plural}. Se sair agora, elas serão apagadas deste aparelho.`;
}
