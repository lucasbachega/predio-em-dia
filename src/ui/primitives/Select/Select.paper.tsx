import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Dialog, HelperText, Portal, RadioButton, TextInput } from 'react-native-paper';

import { ICONS } from '../Icon/Icon.types';

import type { SelectProps } from './Select.types';

// Diálogo com rádios em vez de menu suspenso: acessível e previsível em qualquer tamanho de tela.
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  disabled = false,
  testID,
}: SelectProps<T>): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const hasError = error !== undefined && error !== '';

  const choose = (raw: string) => {
    const option = options.find((candidate) => candidate.value === raw);
    if (option) onChange(option.value);
    setOpen(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => {
          setOpen(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'nenhuma opção escolhida'}`}
        accessibilityState={{ disabled, expanded: open }}
        testID={testID}
      >
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={label}
            value={selected?.label ?? ''}
            editable={false}
            error={hasError}
            disabled={disabled}
            right={<TextInput.Icon icon={ICONS.chevronDown} />}
          />
        </View>
      </Pressable>
      {hasError ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
      <Portal>
        <Dialog
          visible={open}
          onDismiss={() => {
            setOpen(false);
          }}
        >
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Content>
            <RadioButton.Group onValueChange={choose} value={value ?? ''}>
              {options.map((option) => (
                <RadioButton.Item key={option.value} label={option.label} value={option.value} />
              ))}
            </RadioButton.Group>
          </Dialog.Content>
        </Dialog>
      </Portal>
    </View>
  );
}
