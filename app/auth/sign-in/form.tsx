"use client";

import { useActionState, useState } from "react";
import { signIn } from "@/app/auth/actions";

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signIn, undefined);
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <form action={formAction} className="ec-stack">
      <input type="hidden" name="next" value={next} />

      <label className="ec-label">
        <span>Correo electrónico</span>
        <input className="ec-input" name="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="nombre@ejemplo.org" required />
      </label>

      <div className="ec-label">
        <label htmlFor="password">Contraseña</label>
        <div className="access-password">
          <input id="password" className="ec-input" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required />
          <button type="button" aria-controls="password" onClick={() => setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</button>
        </div>
      </div>

      {state?.error ? <p className="ec-error" role="alert">{state.error}</p> : null}

      <button className="ec-btn ec-btn-primary ec-btn-block" type="submit" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
