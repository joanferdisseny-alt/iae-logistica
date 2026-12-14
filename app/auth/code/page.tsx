import Link from "next/link";
import { AccessFrame } from "../access";
import { AccessCodeForm } from "./form";

export default async function CodePage({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string }> }) {
  const params = await searchParams;
  const mode = params.mode === "recover" ? "recover" : "activate";
  const login = "/auth/sign-in" + (params.next ? "?next=" + encodeURIComponent(params.next) : "");
  return <AccessFrame>
    <h1>{mode === "recover" ? "Recuperar contraseña" : "Activar mi cuenta"}</h1>
    <AccessCodeForm key={mode} mode={mode} login={login} />
    <Link href={login}>Volver al inicio de sesión</Link>
  </AccessFrame>;
}
