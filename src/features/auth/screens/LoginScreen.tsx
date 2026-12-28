import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/lib/network';
import {
  Button,
  FormTextField,
  Icon,
  OfflineBanner,
  Screen,
  Text,
  useAppTheme,
  type TextFieldHandle,
} from '@/components';

import {
  credentialsSchema,
  type Credentials,
  type CredentialsInput,
  type SignInError,
} from '../data/auth-service';
import { useAuth } from '../hooks/AuthProvider';

const SIGN_IN_ERROR: Readonly<Record<SignInError, string>> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  network: 'Sem internet. Conecte-se para entrar.',
  unexpected: 'Não foi possível entrar agora. Tente de novo.',
};

export function LoginScreen(): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const { signIn } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const passwordRef = useRef<TextFieldHandle>(null);
  const { control, handleSubmit, formState } = useForm<CredentialsInput, unknown, Credentials>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (credentials) => {
    setSubmitError(null);
    const result = await signIn(credentials);
    if (!result.ok) setSubmitError(SIGN_IN_ERROR[result.error]);
  });

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />}>
      <View
        style={[
          styles.header,
          {
            gap: theme.spacing.lg,
            marginTop: theme.spacing.xxl * 2,
            marginBottom: theme.spacing.xxl,
          },
        ]}
      >
        <View
          style={[
            styles.mark,
            { backgroundColor: theme.colors.primaryContainer, borderRadius: theme.radius.lg },
          ]}
        >
          <Icon name="building" size={32} tone="primary" />
        </View>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="headline">Prédio em Dia</Text>
          <Text tone="muted">Os consertos do prédio numa lista só.</Text>
        </View>
      </View>

      <FormTextField
        control={control}
        name="email"
        label="E-mail"
        keyboard="email"
        autoCapitalize="none"
        autoComplete="email"
        returnKey="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        testID="login-email"
      />
      <FormTextField
        control={control}
        name="password"
        label="Senha"
        secure
        autoCapitalize="none"
        autoComplete="password"
        ref={passwordRef}
        returnKey="go"
        onSubmitEditing={() => void onSubmit()}
        testID="login-password"
      />

      {submitError === null ? null : (
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Text tone="danger">{submitError}</Text>
        </View>
      )}

      <View style={{ marginTop: theme.spacing.sm }}>
        <Button
          label="Entrar"
          size="lg"
          fullWidth
          onPress={() => void onSubmit()}
          loading={formState.isSubmitting}
          disabled={!online}
          accessibilityHint={online ? undefined : 'Precisa de internet'}
          testID="login-submit"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'flex-start' },
  mark: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
