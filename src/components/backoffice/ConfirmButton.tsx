"use client";

/** Botão de submit que pede confirmação antes de uma ação irreversível. */
export function ConfirmButton({ message, children, className = "bo-btn-sm bad" }: { message: string; children: React.ReactNode; className?: string }) {
  return (
    <button
      className={className}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
      type="submit"
    >
      {children}
    </button>
  );
}
