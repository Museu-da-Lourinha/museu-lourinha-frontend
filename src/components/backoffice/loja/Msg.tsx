import type { FormState } from "@/lib/backoffice/catalog-actions";

export function Msg({ state, inline }: { state: FormState; inline?: boolean }) {
  const Tag = inline ? "span" : "p";
  return (
    <>
      {state.error && <Tag className="bo-msg bad">{state.error}</Tag>}
      {state.ok && <Tag className="bo-msg ok">{state.ok}</Tag>}
    </>
  );
}
