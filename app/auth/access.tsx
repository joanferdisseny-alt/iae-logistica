import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { SignInForm } from "./sign-in/form";
import "./access.css";

export function AccessFrame({ children }: { children: ReactNode }) {
  return <main className="access">
    <div className="access-panel">
      <header className="access-brand">
        <svg className="access-contours" viewBox="0 0 480 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 37 }, (_, i) =>
            <path key={i} transform={`translate(${i * 4} ${i * 13})`} d="M-240 145 C-100 10 5 230 150 82 S295 60 372 -70 S530 -60 610 -200" />)}
        </svg>
        <Image src="/logo_iae.png" width={104} height={77} priority alt="IAE Rescue" />
        <div><p>IAE Logística</p><span>Gestión de material y equipos de rescate</span></div>
      </header>
      <section className="access-content">{children}</section>
    </div>
  </main>;
}

export function Login({ next = "/dashboard", reason, children }: { next?: string; reason?: string; children?: ReactNode }) {
  const destination = next === "/dashboard" ? "" : "&next=" + encodeURIComponent(next);
  return <AccessFrame>
    <h1>Iniciar sesión</h1>
    <p className="access-lead">{destination ? "Accede para continuar donde lo dejaste." : "Utiliza el correo con el que te dio de alta tu sede."}</p>
    {reason && <p className="ec-error" role="alert">{reason === "headquarters" ? "Tu cuenta necesita una sede asignada. Contacta con un administrador." : "Tu cuenta está inactiva o no tiene permisos. Contacta con un administrador."}</p>}
    <SignInForm next={next} />
    <Link href={"/auth/code?mode=recover" + destination}>He olvidado mi contraseña</Link>
    <div className="access-first">¿Es tu primera vez? <Link href={"/auth/code?mode=activate" + destination}>Activar mi cuenta</Link></div>
    {children}
  </AccessFrame>;
}
