"use client";

import { useActionState } from "react";
import type { Member } from "@/lib/db/schema";
import { saveMember } from "@/lib/backoffice/socios-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";
import { MEMBER_STATUS_LABEL, TIERS, TIER_LABEL } from "@/lib/socios/tiers";

/** Dados de um sócio (novo ou existente). */
export function MemberForm({ member: m }: { member?: Member }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMember.bind(null, m?.id ?? null), {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          N.º de sócio <small className="bo-muted">vazio = o seguinte livre</small>
          <input defaultValue={m?.number ?? ""} inputMode="numeric" name="number" />
        </label>
        <label>
          Estado
          <Select name="status" defaultValue={m?.status ?? "ativo"} options={Object.entries(MEMBER_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
        </label>
      </div>
      <label>
        Nome
        <input defaultValue={m?.name ?? ""} maxLength={200} name="name" required />
      </label>
      <div className="bo-form-row">
        <label>
          Modalidade
          <Select name="tier" defaultValue={m?.tier ?? "individual"} options={TIERS.map((value) => ({ value, label: TIER_LABEL[value] }))} />
        </label>
        <label>
          Sócio desde
          <input defaultValue={m?.joinedOn ?? ""} name="joinedOn" type="date" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Email <small className="bo-muted">para entrar na área de sócio</small>
          <input defaultValue={m?.email ?? ""} maxLength={200} name="email" type="email" />
        </label>
        <label>
          Telefone
          <input defaultValue={m?.phone ?? ""} maxLength={40} name="phone" type="tel" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          NIF
          <input defaultValue={m?.nif ?? ""} inputMode="numeric" maxLength={9} name="nif" />
        </label>
        <label>
          Data de nascimento
          <input defaultValue={m?.birthDate ?? ""} name="birthDate" type="date" />
        </label>
      </div>
      <label>
        Morada
        <input defaultValue={m?.address ?? ""} maxLength={300} name="address" />
      </label>
      <div className="bo-form-row">
        <label>
          Código postal
          <input defaultValue={m?.postalCode ?? ""} maxLength={20} name="postalCode" />
        </label>
        <label>
          Localidade
          <input defaultValue={m?.city ?? ""} maxLength={100} name="city" />
        </label>
      </div>
      <label>
        Agregado familiar <small className="bo-muted">modalidade Família: uma pessoa por linha</small>
        <textarea defaultValue={(m?.family ?? []).map((p) => p.name).join("\n")} name="family" rows={3} />
      </label>
      <label>
        Idioma dos emails
        <Select
          name="locale"
          defaultValue={m?.locale ?? "pt"}
          options={[
            { value: "pt", label: "Português" },
            { value: "en", label: "English" },
          ]}
        />
      </label>
      <label>
        Notas internas <small className="bo-muted">só para a equipa</small>
        <textarea defaultValue={m?.notes ?? ""} name="notes" rows={3} />
      </label>
      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="bo-msg ok" role="status">
          {state.ok}
        </p>
      )}
      <div className="bo-row-actions">
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : m ? "Guardar" : "Criar sócio"}
        </button>
      </div>
    </form>
  );
}
