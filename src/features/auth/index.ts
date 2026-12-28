// API pública do login: o que as rotas e a montagem do app usam.
// Dentro da feature, cada arquivo importa o outro direto.

export { LoginScreen } from './screens/LoginScreen';
export { SignOutButton } from './components/SignOutButton';
export { AuthProvider, useAuth, useSession, type AuthState } from './hooks/AuthProvider';

// Para a montagem do app (setup/)
export {
  createAuthService,
  type AuthService,
  type AuthSession,
  type SignInError,
  type UserId,
} from './data/auth-service';
export { createDeviceSessionStorage } from './data/session-storage';
