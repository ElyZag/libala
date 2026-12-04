"use client";

import { startTransition, useActionState, useRef } from "react";

type FormResult = { success?: string; error?: string };
type Action = (state: FormResult, form: FormData) => Promise<FormResult>;

export function ActionForm({ action, children, submit, className, reset = false }: {
  action: Action; children: React.ReactNode; submit: string; className?: string; reset?: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState(async (previous: FormResult, fields: FormData) => {
    const result = await action(previous, fields);
    if (result.success && reset) form.current?.reset();
    return result;
  }, {});
  return <form ref={form} onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    startTransition(() => run(fields));
  }} className={className ?? "dashboard-form"}>
    {children}
    <button className="button" type="submit" disabled={pending}>{pending ? "Enregistrement…" : submit}</button>
    {state.error && <p className="error" role="alert">{state.error}</p>}
    {state.success && <p className="success" role="status">{state.success}</p>}
  </form>;
}
