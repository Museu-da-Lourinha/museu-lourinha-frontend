/** Campo bilingue do backoffice: `${name}Pt` e `${name}En` lado a lado. */
export function Pair({ name, label, hint, values, rows }: { name: string; label: string; hint?: string; values?: object; rows?: number }) {
  const v = (l: "Pt" | "En") => ((values as Record<string, unknown> | undefined)?.[`${name}${l}`] as string | null) ?? "";
  return (
    <div className="bo-pair">
      <span className="bo-pair-label">
        {label} {hint && <small>{hint}</small>}
      </span>
      {(["Pt", "En"] as const).map((l) => (
        <label key={l}>
          {l.toUpperCase()}
          {rows ? <textarea defaultValue={v(l)} name={`${name}${l}`} rows={rows} /> : <input defaultValue={v(l)} name={`${name}${l}`} />}
        </label>
      ))}
    </div>
  );
}
