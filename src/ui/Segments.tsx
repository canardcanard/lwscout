/** Une rangée de boutons exclusifs : sous-onglets des pages Train et Puissance. */
export function Segments<T extends string>({
  valeur,
  options,
  surChoix,
  label,
  className,
}: {
  className?: string
  valeur: T
  options: [T, string][]
  surChoix: (v: T) => void
  label: string
}) {
  return (
    <div className={`segments${className ? ` ${className}` : ''}`} role="group" aria-label={label}>
      {options.map(([v, lib]) => (
        <button
          key={v}
          type="button"
          className="segment"
          aria-pressed={v === valeur}
          onClick={() => surChoix(v)}
        >
          {lib}
        </button>
      ))}
    </div>
  )
}
