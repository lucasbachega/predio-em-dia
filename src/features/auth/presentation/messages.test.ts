import { signInErrorMessage, signOutWarning } from './messages';

describe('mensagens de autenticação', () => {
  it.each([
    [{ kind: 'invalid_credentials' } as const, 'E-mail ou senha incorretos.'],
    [{ kind: 'network' } as const, 'Sem conexão. Conecte-se à internet para entrar.'],
    [
      { kind: 'unexpected', message: 'x' } as const,
      'Não foi possível entrar agora. Tente de novo em instantes.',
    ],
  ])('%o', (error, message) => {
    expect(signInErrorMessage(error)).toBe(message);
  });

  it('avisa sobre pendências no singular e no plural', () => {
    expect(signOutWarning(0)).toBe('Você precisará entrar de novo para ver seus chamados.');
    expect(signOutWarning(1)).toBe(
      '1 alteração ainda não foi enviada. Se sair agora, elas serão apagadas deste aparelho.',
    );
    expect(signOutWarning(3)).toBe(
      '3 alterações ainda não foram enviadas. Se sair agora, elas serão apagadas deste aparelho.',
    );
  });
});
