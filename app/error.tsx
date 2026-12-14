"use client";

import Link from "next/link";

export default function AppError({ reset }: { reset: () => void }) {
  return <main className="ec-page">
    <section className="ec-card">
      <div className="ec-card-body ec-stack" role="alert">
        <h1 className="ec-h1">No se ha podido abrir IAE Logística</h1>
        <p>Comprueba la conexión y vuelve a intentarlo. Si el problema continúa, avisa al responsable de tu sede.</p>
        <div className="ec-actions">
          <button type="button" className="ec-btn ec-btn-primary" onClick={reset}>Reintentar</button>
          <Link className="ec-btn" href="/auth/sign-in">Volver al acceso</Link>
        </div>
      </div>
    </section>
  </main>;
}
