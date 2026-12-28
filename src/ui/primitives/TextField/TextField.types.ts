import type { Ref } from 'react';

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
