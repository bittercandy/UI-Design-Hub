export function Choices<T extends string>({ label, options, value, onChange }: {
  label: string, options: readonly T[], value: T, onChange: (next: T) => void
}) {
  return <div className="w3-options" role="group" aria-label={label}>
    {options.map(option => <button type="button" key={option} aria-pressed={value === option}
      onClick={() => onChange(option)}>{option}</button>)}
  </div>
}
