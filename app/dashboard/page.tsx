import { Suspense } from "react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth/context";
import { Icon, type IconName } from "./icons";

export const dynamic = "force-dynamic";

const tasks: { href: string; title: string; description: string; icon: IconName }[] = [
  { href: "/dashboard/receiving", title: "Recibir material", description: "Escanear y registrar entradas.", icon: "scan" },
  { href: "/dashboard/locations", title: "Cajas y kits", description: "Contenido, ubicación y QR.", icon: "box" },
  { href: "/dashboard/checklists", title: "Hacer un checklist", description: "Comprobar el material de vuelta.", icon: "check" },
  { href: "/dashboard/requests", title: "Pedir material", description: "Solicitudes y seguimiento.", icon: "request" }
];

export default async function DashboardPage() {
  const { isAdmin, roleCode } = await requireAccess();
  const canCreate = isAdmin || ["editor", "operator"].includes(roleCode);
  const dailyTasks = tasks.map(task => task.icon === "scan" && !isAdmin
    ? { ...task, title: "Consultar código", description: "Localizar un artículo por su código de barras." }
    : task);
  const scope = isAdmin ? "Todas las sedes" : "Mi sede";
  return <div className="ec-page ec-home">
    <section className="ec-home-welcome">
      <div className="ec-home-title"><div><div className="ec-eyebrow">IAE Logística · {scope}</div><h1>Panel de trabajo</h1><p>Busca por nombre o explora las categorías del catálogo.</p></div><span className="ec-home-mark" aria-hidden="true"><Icon name="box" /></span></div>
      <form action="/dashboard/inventory" method="get" className="ec-home-search">
        <label className="ec-sr-only" htmlFor="home-search">Buscar artículos por nombre</label>
        <input className="ec-input" id="home-search" name="q" type="search" maxLength={120} placeholder="Ej. guantes" />
        <button className="ec-btn ec-btn-primary" type="submit"><Icon name="search" />Buscar</button>
      </form>
      <div className="ec-actions"><Link href="/dashboard/catalog" prefetch={false}><Icon name="folder" />Explorar catálogo</Link><Link href="/dashboard/inventory" prefetch={false}><Icon name="list" />Todo el inventario</Link><Link href="/dashboard/personal" prefetch={false}><Icon name="personal" />Mi material</Link></div>
    </section>
    <section aria-labelledby="daily-tasks">
      <h2 className="ec-h2" id="daily-tasks">Trabajo diario</h2>
      <div className="ec-home-tasks">{dailyTasks.map(task => <Link className="ec-home-task" href={task.href} key={task.href} prefetch={false}>
        <span className="ec-home-task-icon"><Icon name={task.icon} /></span><div><h3>{task.title}</h3><p>{task.description}</p></div>
        {(task.icon === "check" || task.icon === "request") &&
          <Suspense fallback={null}><OpenCount kind={task.icon} /></Suspense>}
        <Icon name="chevron" />
      </Link>)}</div>
    </section>
    <section className="ec-home-review" aria-labelledby="review-title">
      <div><h2 className="ec-h2" id="review-title">Revisar material</h2><p className="ec-help">Abre el inventario con el filtro elegido.</p></div>
      <div className="ec-actions"><Link href="/dashboard/inventory?status=low" prefetch={false}><Icon name="warning" />Stock bajo</Link><Link href="/dashboard/inventory?status=expired" prefetch={false}><Icon name="warning" />Caducados</Link><Link href="/dashboard/inventory?operational_status=repair" prefetch={false}><Icon name="settings" />En reparación</Link></div>
    </section>
    <details className="ec-home-guide">
      <summary>Primeros pasos en {isAdmin ? "IAE Logística" : "el almacén"}</summary>
      <ol>
        {isAdmin && <li><Link href="/dashboard/headquarters">Configura las sedes</Link> y asigna una sede y un rol en <Link href="/dashboard/users">Usuarios</Link>.</li>}
        {isAdmin && <li>Organiza las <Link href="/dashboard/templates/categories">categorías</Link> y elige los campos de cada <Link href="/dashboard/templates">plantilla de producto</Link>.</li>}
        <li><Link href="/dashboard/catalog">Abre una categoría</Link> hasta llegar a sus productos. {canCreate ? "Puedes añadir un artículo nuevo desde allí." : "En cada ficha puedes consultar las existencias por caja y ubicación."}</li>
        <li>{isAdmin ? <><Link href="/dashboard/receiving">Registra las entradas</Link> por código de barras o usa la pestaña Existencias de la ficha.</> : <>Para solicitar material, abre <Link href="/dashboard/requests">Solicitudes</Link> y pulsa «Pedir material».</>}</li>
        <li>Antes de salir, abre la caja y crea un <Link href="/dashboard/checklists">checklist</Link>. A la vuelta, comprueba los artículos y registra las incidencias.</li>
      </ol>
    </details>
    {isAdmin && <section className="ec-card ec-home-admin">
      <div className="ec-col"><h2 className="ec-h2">Administración</h2><p className="ec-help">Catálogo, accesos y organización.</p></div>
      <div className="ec-actions"><Link className="ec-btn" href="/dashboard/imports" prefetch={false}><Icon name="import" />Importar stock</Link><Link className="ec-btn" href="/dashboard/templates" prefetch={false}><Icon name="template" />Configurar fichas</Link><Link className="ec-btn" href="/dashboard/users" prefetch={false}><Icon name="users" />Usuarios</Link><Link className="ec-btn" href="/dashboard/headquarters" prefetch={false}><Icon name="pin" />Sedes</Link></div>
    </section>}
  </div>;
}

async function OpenCount({ kind }: { kind: "request" | "check" }) {
  const { supabase, isAdmin, profile } = await requireAccess();
  const checklist = kind === "check";
  const query = supabase.from(checklist ? "container_checklists" : "logistics_requests")
    .select("id", { count: "exact", head: true }).eq("status", checklist ? "draft" : "pending");
  if (!isAdmin) query.eq("headquarters_id", profile.headquarters_id);
  const { count, error } = await query;
  if (error || count === null) return <small className="ec-help">Sin recuento</small>;
  if (!count) return null;
  return <span className="ec-badge ec-badge-warn">{count} {checklist ? "en curso" : count === 1 ? "pendiente" : "pendientes"}</span>;
}
