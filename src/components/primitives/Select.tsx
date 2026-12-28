import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Dialog, HelperText, Portal, TextInput } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';
import { Icon, ICONS, type IconName } from './Icon';
import { Text } from './Text';

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: IconName;
}

export interface SelectProps<T extends string> {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (value: T) => void;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly testID?: string;
}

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
  const theme = useAppTheme();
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
            // Mesmo fundo e contorno dos campos de texto.
            outlineColor={theme.colors.inputBorder}
            style={{ backgroundColor: theme.colors.surface }}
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
          style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg }}
          visible={open}
          onDismiss={() => {
            setOpen(false);
          }}
        >
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Content style={{ paddingHorizontal: theme.spacing.sm }}>
            <View accessibilityRole="radiogroup">
              {options.map((option) => {
                const chosen = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: chosen }}
                    accessibilityLabel={option.label}
                    onPress={() => {
                      choose(option.value);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: theme.spacing.md,
                      minHeight: 48,
                      paddingHorizontal: theme.spacing.md,
                      borderRadius: theme.radius.md,
                      backgroundColor: chosen
                        ? theme.colors.primaryContainer
                        : pressed
                          ? theme.colors.surfaceMuted
                          : 'transparent',
                    })}
                  >
                    {option.icon === undefined ? null : (
                      <Icon name={option.icon} size={20} tone={chosen ? 'primary' : 'muted'} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text
                        variant={chosen ? 'bodyStrong' : 'body'}
                        tone={chosen ? 'primary' : 'default'}
                      >
                        {option.label}
                      </Text>
                    </View>
                    {chosen ? <Icon name="check" size={20} tone="primary" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Dialog.Content>
        </Dialog>
      </Portal>
    </View>
  );
}
