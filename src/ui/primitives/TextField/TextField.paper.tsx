import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';

import type { TextFieldProps } from './TextField.types';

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
  testID,
}: TextFieldProps): React.JSX.Element {
  const hasError = error !== undefined && error !== '';
  const helper = hasError ? error : helperText;

  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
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
