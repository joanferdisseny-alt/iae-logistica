import Link from "next/link";
import { Login } from "./auth/access";

export default function HomePage() {
  return <Login>
    <details>
      <summary>¿Qué puedo hacer con mi cuenta?</summary>
      <ul>
        <li><strong>Voluntario</strong> · Consulta tu material y solicita lo que necesites.</li>
        <li><strong>Lector</strong> · Localiza recursos y revisa las cajas de tu sede.</li>
        <li><strong>Editor</strong> · Además, crea fichas de artículos.</li>
        <li><strong>Administrador</strong> · Gestiona existencias, catálogo, sedes y usuarios.</li>
      </ul>
    </details>
    <Link href="/dashboard" prefetch={false}>Ya tengo una sesión abierta</Link>
  </Login>;
}
