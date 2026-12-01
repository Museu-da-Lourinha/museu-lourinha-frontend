import Link from "next/link";
import { Pencil } from "lucide-react";

/** Lápis que abre a edição de um item (o nome do item vai no rótulo para leitores de ecrã). */
export function EditLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="bo-icon-btn" href={href} aria-label={`Editar ${label}`} title="Editar">
      <Pencil aria-hidden="true" size={17} strokeWidth={2} />
    </Link>
  );
}
