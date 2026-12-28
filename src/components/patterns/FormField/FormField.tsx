import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { Select, type SelectOption } from '../../primitives/Select';
import { TextField, type TextFieldProps } from '../../primitives/TextField';

type FieldBinding = 'value' | 'onChangeText' | 'onBlur' | 'error';

// TOut é o tipo depois da validação (ex.: zod transforma "150,00" em centavos).
export interface FormTextFieldProps<T extends FieldValues, TOut = T> extends Omit<
  TextFieldProps,
  FieldBinding
> {
  readonly control: Control<T, unknown, TOut>;
  readonly name: Path<T>;
}

export function FormTextField<T extends FieldValues, TOut = T>({
  control,
  name,
  ...fieldProps
}: FormTextFieldProps<T, TOut>): React.JSX.Element {
  const { field, fieldState } = useController<T, Path<T>, TOut>({ control, name });
  const value: unknown = field.value;

  return (
    <TextField
      {...fieldProps}
      value={typeof value === 'string' ? value : ''}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      error={fieldState.error?.message}
    />
  );
}

export interface FormSelectFieldProps<T extends FieldValues, V extends string, TOut = T> {
  readonly control: Control<T, unknown, TOut>;
  readonly name: Path<T>;
  readonly label: string;
  readonly options: readonly SelectOption<V>[];
  readonly disabled?: boolean;
  readonly testID?: string;
}

export function FormSelectField<T extends FieldValues, V extends string, TOut = T>({
  control,
  name,
  label,
  options,
  disabled,
  testID,
}: FormSelectFieldProps<T, V, TOut>): React.JSX.Element {
  const { field, fieldState } = useController<T, Path<T>, TOut>({ control, name });
  const raw: unknown = field.value;
  const value = options.find((option) => option.value === raw)?.value ?? null;

  return (
    <Select<V>
      label={label}
      value={value}
      options={options}
      onChange={field.onChange}
      error={fieldState.error?.message}
      disabled={disabled}
      testID={testID}
    />
  );
}
