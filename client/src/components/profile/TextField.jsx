// A labelled text input. `multiline` turns it into a textarea.
export default function TextField({
  label,
  value,
  onChange,
  multiline = false,
  type = 'text',
  ...rest
}) {
  const Input = multiline ? 'textarea' : 'input';

  return (
    <label className="field">
      {label}
      <Input
        type={multiline ? undefined : type}
        rows={multiline ? 4 : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </label>
  );
}
