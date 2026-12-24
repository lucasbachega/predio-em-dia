import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

import { Select, type SelectOption } from '../primitives/Select';
import { TextField, type TextFieldProps } from '../primitives/TextField';

type FieldBinding = 'value' | 'onChangeText' | 'onBlur' | 'error';

export interface FormTextFieldProps<T extends FieldValues> extends Omit<
  TextFieldProps,
  FieldBinding
> {
  readonly control: Control<T>;
  readonly name: Path<T>;
}

export function FormTextField<T extends FieldValues>({
  control,
  name,
  ...fieldProps
}: FormTextFieldProps<T>): React.JSX.Element {
  const { field, fieldState } = useController({ control, name });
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

export interface FormSelectFieldProps<T extends FieldValues, V extends string> {
  readonly control: Control<T>;
  readonly name: Path<T>;
  readonly label: string;
  readonly options: readonly SelectOption<V>[];
  readonly disabled?: boolean;
  readonly testID?: string;
}

export function FormSelectField<T extends FieldValues, V extends string>({
  control,
  name,
  label,
  options,
  disabled,
  testID,
}: FormSelectFieldProps<T, V>): React.JSX.Element {
  const { field, fieldState } = useController({ control, name });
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
