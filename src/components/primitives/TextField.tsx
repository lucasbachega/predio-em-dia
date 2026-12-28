import type { Ref } from 'react';
import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';

// Foco programático: "Próximo" no teclado leva ao campo seguinte.
export interface TextFieldHandle {
  readonly focus: () => void;
}

export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly onBlur?: () => void;
  readonly error?: string;
  readonly helperText?: string;
  readonly placeholder?: string;
  readonly multiline?: boolean;
  readonly maxLength?: number;
  readonly disabled?: boolean;
  readonly keyboard?: 'default' | 'email' | 'number' | 'decimal';
  readonly secure?: boolean;
  readonly autoCapitalize?: 'none' | 'sentences' | 'words';
  readonly autoComplete?: 'email' | 'password' | 'off';
  // Tecla de retorno do teclado: "next" avança, "done"/"go" encerram.
  readonly returnKey?: 'next' | 'done' | 'go';
  readonly onSubmitEditing?: () => void;
  readonly ref?: Ref<TextFieldHandle>;
  readonly testID?: string;
}

// Dicas para o preenchimento automático e os gerenciadores de senha (Android e iOS).
const AUTOFILL = {
  email: { autoComplete: 'email', textContentType: 'emailAddress' },
  password: { autoComplete: 'current-password', textContentType: 'password' },
  off: { autoComplete: 'off', textContentType: 'none' },
} as const;

const KEYBOARD = {
  default: 'default',
  email: 'email-address',
  number: 'numeric',
  decimal: 'decimal-pad',
} as const;

export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  error,
  helperText,
  placeholder,
  multiline = false,
  maxLength,
  disabled = false,
  keyboard = 'default',
  secure = false,
  autoCapitalize = 'sentences',
  autoComplete,
  returnKey,
  onSubmitEditing,
  ref,
  testID,
}: TextFieldProps): React.JSX.Element {
  const theme = useAppTheme();
  const hasError = error !== undefined && error !== '';
  const helper = hasError ? error : helperText;

  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        outlineColor={theme.colors.inputBorder}
        style={[
          { backgroundColor: theme.colors.surface },
          multiline && { minHeight: 112, textAlignVertical: 'top' },
        ]}
        // O Paper não expõe o label para leitores de tela; repassamos explicitamente.
        accessibilityLabel={label}
        accessibilityHint={helper}
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        error={hasError}
        placeholder={placeholder}
        multiline={multiline}
        maxLength={maxLength}
        disabled={disabled}
        keyboardType={KEYBOARD[keyboard]}
        secureTextEntry={secure}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete === undefined ? undefined : AUTOFILL[autoComplete].autoComplete}
        textContentType={
          autoComplete === undefined ? undefined : AUTOFILL[autoComplete].textContentType
        }
        ref={ref as never}
        returnKeyType={multiline ? 'default' : returnKey}
        onSubmitEditing={onSubmitEditing}
        // "Próximo" troca de campo sem fechar o teclado (evita o pulo da tela).
        submitBehavior={multiline ? 'newline' : returnKey === 'next' ? 'submit' : 'blurAndSubmit'}
        testID={testID}
      />
      {helper !== undefined && helper !== '' ? (
        <HelperText type={hasError ? 'error' : 'info'} visible>
          {helper}
        </HelperText>
      ) : null}
    </View>
  );
}
