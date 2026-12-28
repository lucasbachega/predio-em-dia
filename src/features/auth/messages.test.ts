import { signInErrorMessage, signOutWarning } from './messages';

describe('mensagens de autenticação', () => {
  it.each([
    ['invalid_credentials', 'E-mail ou senha incorretos.'],
    ['network', 'Sem internet. Conecte-se para entrar.'],
    ['unexpected', 'Não foi possível entrar agora. Tente de novo.'],
  ] as const)('%s', (error, message) => {
    expect(signInErrorMessage(error)).toBe(message);
  });

  it('avisa sobre pendências no singular e no plural', () => {
    expect(signOutWarning(0)).toBe('Para ver seus chamados de novo, você vai precisar entrar.');
    expect(signOutWarning(1)).toBe(
      'Você tem 1 alteração que ainda não foi enviada. Se sair agora, elas se perdem.',
    );
    expect(signOutWarning(3)).toBe(
      'Você tem 3 alterações que ainda não foram enviadas. Se sair agora, elas se perdem.',
    );
  });
});
