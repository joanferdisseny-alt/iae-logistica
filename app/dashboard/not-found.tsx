import Link from "next/link";

export default function UnavailableResource() {
  return <section className="ec-card">
    <div className="ec-card-body ec-stack">
      <h1 className="ec-h1">Recurso no disponible</h1>
      <p>El enlace ya no está disponible o tu cuenta no tiene acceso. Si has escaneado un QR, comprueba la etiqueta y la sede con tu responsable.</p>
      <div className="ec-actions">
        <Link className="ec-btn ec-btn-primary" href="/dashboard">Volver al inicio</Link>
        <Link className="ec-btn" href="/dashboard/personal">Mi material</Link>
      </div>
    </div>
  </section>;
}
