import Link from "next/link";
import { requirePersonalAccess } from "@/lib/auth/context";
import { readAllRows } from "@/lib/read-all";
import { CreateRequestModal } from "../requests/forms";

export const dynamic = "force-dynamic";
export default async function PersonalPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, user, profile, isAdmin } = await requirePersonalAccess();
  const rawPage = Number((await searchParams).page ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100000) : 1;
  const [{ data: person, error }, sites] = await Promise.all([
    supabase.from("volunteers").select("id, full_name, external_code").eq("profile_id", user.id).maybeSingle<{ id: string; full_name: string; external_code: string }>(),
    readAllRows((from, to) => {
      const sitesQuery = supabase.from("headquarters").select("id, name").eq("is_active", true);
      if (!isAdmin) sitesQuery.eq("id", profile.headquarters_id);
      return sitesQuery.order("name").order("id").range(from, to).returns<{ id: string; name: string }[]>();
    }).catch(() => null)
  ]);
  if (error) throw Error("No se pudo cargar tu ficha personal. Consulta con administración la actualización de Uniformidad.");
  const result = person ? await supabase.from("volunteer_deliveries").select("id, material, size, quantity, returned_quantity, delivered_on, historical", { count: "exact" })
    .eq("volunteer_id", person.id).order("created_at", { ascending: false }).order("id").range((page - 1) * 30, page * 30 - 1)
    .returns<{ id: string; material: string; size: string | null; quantity: number; returned_quantity: number; delivered_on: string | null; historical: boolean }[]>() : null;
  if (result?.error) throw Error("No se pudieron cargar tus entregas. No se muestra un listado parcial.");
  return <section className="ec-card"><div className="ec-card-header ec-row-wrap"><div><h1 className="ec-h2">Mi material</h1><p className="ec-help">{person?.full_name ?? profile.full_name}{person && ` · ${person.external_code}`}</p></div>
    <CreateRequestModal headquarters={sites ?? []} defaultHeadquartersId={profile.headquarters_id} isAdmin={isAdmin} personal />
  </div><div className="ec-card-body ec-stack">
    <p className="ec-help">Correo: {user.email} · Sede: {sites?.find(s => s.id === profile.headquarters_id)?.name ?? "Sin sede de referencia activa"}</p>
    {!sites ? <p className="ec-error" role="alert">No se pudieron cargar las sedes. Actualiza la página para poder pedir material.</p> :
      !sites.length && <p className="ec-help">Para solicitar material necesitas una sede activa. Consulta con administración.</p>}
    {!person ? <p className="ec-error" role="alert">No se ha encontrado tu ficha de voluntario. Administración debe comprobar la actualización de cuentas.</p> :
      result?.data?.length ? <div className="ec-table-wrap"><table className="ec-table ec-records"><caption>Historial de entregas y devoluciones</caption><thead><tr><th>Material</th><th>Talla</th><th>Entregado</th><th>Devuelto</th><th>En tu poder</th><th>Fecha</th></tr></thead>
        <tbody>{result?.data?.map(d => <tr key={d.id}><td data-main>{d.material}{d.historical && <span className="ec-help"> · Registro histórico</span>}</td><td data-label="Talla">{d.size ?? "—"}</td><td data-label="Entregado">{d.quantity}</td><td data-label="Devuelto">{d.returned_quantity}</td><td data-label="En tu poder"><strong>{Number((d.quantity - d.returned_quantity).toFixed(3))}</strong></td><td data-label="Fecha">{d.delivered_on?.split("-").reverse().join("/") ?? "Sin fecha conocida"}</td></tr>)}</tbody>
      </table></div> : <p className="ec-help">{page === 1 ? "Todavía no tienes entregas registradas. Aquí verás qué material tienes y qué has devuelto." : "No hay entregas en esta página."}</p>}
    <nav className="ec-row ec-row-wrap" aria-label="Páginas de entregas">{page > 1 && <Link className="ec-btn" href={`/dashboard/personal?page=${page - 1}`}>Anterior</Link>}{page * 30 < (result?.count ?? 0) && <Link className="ec-btn" href={`/dashboard/personal?page=${page + 1}`}>Siguiente</Link>}<Link className="ec-btn" href="/dashboard/requests">Mis solicitudes</Link></nav>
  </div></section>;
}
