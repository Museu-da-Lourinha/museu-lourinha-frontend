"use client";

/**
 * Pedido de confirmação com o aspeto do backoffice (em vez do confirm() do browser).
 * Cria um <dialog> nativo (prende o foco, Escape cancela) e resolve true/false.
 *
 *   if (await confirmDialog("Apagar este bilhete?", { confirmLabel: "Apagar" })) …
 */
export function confirmDialog(
  message: string,
  { confirmLabel = "Confirmar", cancelLabel = "Voltar", danger = true }: { confirmLabel?: string; cancelLabel?: string; danger?: boolean } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "bo-modal bo-confirm";
    d.setAttribute("role", "alertdialog");
    d.setAttribute("aria-labelledby", "bo-confirm-msg");

    const box = document.createElement("div");
    box.className = "bo-modal-in";
    const p = document.createElement("p");
    p.id = "bo-confirm-msg";
    p.className = "bo-confirm-msg";
    p.textContent = message;
    const actions = document.createElement("div");
    actions.className = "bo-confirm-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn btn-ol";
    cancel.textContent = cancelLabel;
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = danger ? "btn bo-btn-danger" : "btn btn-az";
    ok.textContent = confirmLabel;
    actions.append(cancel, ok);
    box.append(p, actions);
    d.append(box);
    document.body.append(d);

    let result = false;
    const close = (v: boolean) => {
      result = v;
      d.close();
    };
    cancel.addEventListener("click", () => close(false));
    ok.addEventListener("click", () => close(true));
    d.addEventListener("click", (e) => e.target === d && close(false));
    d.addEventListener("close", () => {
      d.remove();
      resolve(result);
    });
    d.showModal();
    cancel.focus();
  });
}
