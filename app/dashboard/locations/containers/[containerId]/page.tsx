import { z } from "zod";
import { readAllRows } from "@/lib/read-all";
import { requireAccess } from "@/lib/auth/context";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QrModal } from "@/app/dashboard/qr-modal";
import { CreateChecklistModal } from "@/app/dashboard/checklists/forms";
import { todayInSpain } from "@/app/dashboard/checklists/model";
import { stockQrPath } from "@/app/dashboard/checklists/scan-model";

export const dynamic = "force-dynamic";

type ContainerRow = {
  id: string;
  name: string;
  code: string | null;
  container_type: string;
  description: string | null;
  headquarters: {
    name: string;
  } | null;
  locations: {
    name: string;
  } | null;
};

type ContainerItemRow = {
  id: string;
  inventory_stock_lots: { code: string; expiration_date: string | null };
  quantity: number;
  inventory_items: {
    id: string;
    name: string;
    unit: string | null;
  } | null;
};

const containerTypeLabels: Record<string, string> = {
  intervention: "Intervención",
  practice: "Prácticas",
  storage: "Almacenamiento",
  transport: "Transporte"
};

export default async function ContainerDetailPage({
  params
}: {
  params: Promise<{ containerId: string }>;
}) {
  const { containerId } = await params;
  const { supabase, isAdmin } = await requireAccess();
  if (!z.string().uuid().safeParse(containerId).success) notFound();
  const [box, containerItems, draft] = await Promise.all([
    supabase.from("inventory_containers")
      .select("id, name, code, container_type, description, headquarters(name), locations(name)")
      .eq("id", containerId).maybeSingle<ContainerRow>(),
    readAllRows((from, to) => supabase.from("inventory_stock_positions")
      .select("id, quantity, inventory_stock_lots(code, expiration_date), inventory_items(id, name, unit)")
      .eq("container_id", containerId).gt("quantity", 0).order("id").range(from, to).returns<ContainerItemRow[]>()),
    supabase.from("container_checklists").select("id").eq("container_id", containerId)
      .eq("status", "draft").maybeSingle<{ id: string }>()
  ]);
  if (box.error) throw new Error("No se ha podido cargar la caja.");
  const container = box.data;
  if (!container) notFound();
  const today = todayInSpain();

  return (
    <div className="ec-page">
      <section className="ec-card ec-hero-card">
        <div className="ec-card-body ec-stack">
          <div className="ec-row ec-row-between ec-row-wrap">
            <div className="ec-col">
              <div className="ec-muted-2">Contenido de caja</div>
              <h1 className="ec-h1">{container.name}</h1>
            </div>
            <div className="ec-actions">
              {draft.error ? <span className="ec-error">No se pudo consultar la revisión abierta.</span> :
                draft.data ? <Link className="ec-btn ec-btn-primary" href={`/dashboard/checklists/${draft.data.id}`}>Abrir checklist en curso</Link> :
                containerItems.length > 0 && <CreateChecklistModal boxes={[{ id: container.id, name: container.name, headquarters: container.headquarters }]}
                defaultContainerId={container.id} today={today} />}
              <Link className="ec-btn" href={`/dashboard/checklists?container=${container.id}`}>Historial de checklists</Link>
              <span className="ec-badge ec-badge-ok">
                {containerTypeLabels[container.container_type] ?? container.container_type}
              </span>
              <QrModal
                label="QR de caja"
                path={`/dashboard/locations/containers/${container.id}`}
                title={container.name}
              />
              <Link className="ec-btn" href="/dashboard/locations">
                Volver
              </Link>
            </div>
          </div>

          <div className="ec-inline-notes">
            <span className="ec-help">Sede: {container.headquarters?.name ?? "Sin sede"}</span>
            <span className="ec-help">Ubicación: {container.locations?.name ?? "Sin ubicación"}</span>
            {container.code ? <span className="ec-help">Código: {container.code}</span> : null}
          </div>

          {container.description ? <p className="ec-muted">{container.description}</p> : null}
        </div>
      </section>

      <section>
        <article className="ec-card">
          <div className="ec-card-header">
            <h2 className="ec-h2">Artículos y lotes dentro</h2>
            <span className="ec-badge ec-badge-neutral">{containerItems?.length ?? 0}</span>
            {isAdmin ? <Link className="ec-btn" href="/dashboard/inventory">Gestionar desde inventario</Link> : null}
          </div>
          <div className="ec-card-body ec-list">
            {containerItems?.length ? (
              containerItems.map((entry) => (
                <div className="ec-list-item ec-box-content" key={entry.id}>
                  <div>
                    {entry.inventory_items ? (
                      <Link className="ec-link-strong" href={`/dashboard/inventory/${entry.inventory_items.id}`}>
                        {entry.inventory_items.name}
                      </Link>
                    ) : (
                      <strong>Artículo</strong>
                    )}
                    <div className="ec-muted">
                      {entry.quantity} {entry.inventory_items?.unit ?? "uds."}
                      {` · Lote: ${entry.inventory_stock_lots.code} · Caducidad: ${entry.inventory_stock_lots.expiration_date?.split("-").reverse().join("/") ?? "Sin fecha"}`}
                    </div>
                  </div>
                  {entry.inventory_stock_lots.expiration_date && entry.inventory_stock_lots.expiration_date < today &&
                    <span className="ec-badge ec-badge-bad">Lote caducado</span>}
                  <QrModal label="QR de existencias" path={stockQrPath(entry.id)} title={`${entry.inventory_items?.name ?? "Artículo"} · ${container.name} · Lote ${entry.inventory_stock_lots.code}`} />
                </div>
              ))
            ) : (
              <p className="ec-muted">La caja está vacía. Para iniciar un checklist debe tener material asignado.</p>
            )}
          </div>
        </article>

      </section>
    </div>
  );
}
