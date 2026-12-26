import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/core/ConnectivityProvider';
import { Button, FormTextField, Icon, OfflineBanner, Screen, Text, useAppTheme } from '@/ui';

import { credentialsSchema, type Credentials, type CredentialsInput } from '../domain';

import { useAuth } from './AuthProvider';
import { signInErrorMessage } from './messages';

export function LoginScreen(): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const { signIn } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<CredentialsInput, unknown, Credentials>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (credentials) => {
    setSubmitError(null);
    const result = await signIn(credentials);
    if (!result.ok) setSubmitError(signInErrorMessage(result.error));
  });

  return (
    <Screen
      scrollable
      banner={<OfflineBanner visible={!online} message="Sem internet. Conecte-se para entrar." />}
    >
      <View style={[styles.header, { gap: theme.spacing.md, marginVertical: theme.spacing.xxl }]}>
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
          <Text tone="muted">Os consertos do prédio numa lista só, mesmo sem sinal.</Text>
        </View>
      </View>

      <FormTextField
        control={control}
        name="email"
        label="E-mail"
        keyboard="email"
        autoCapitalize="none"
        autoComplete="email"
        testID="login-email"
      />
      <FormTextField
        control={control}
        name="password"
        label="Senha"
        secure
        autoCapitalize="none"
        autoComplete="password"
        testID="login-password"
      />

      {submitError === null ? null : (
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Text tone="danger">{submitError}</Text>
        </View>
      )}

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
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'flex-start' },
  mark: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
