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
  readonly testID?: string;
}
