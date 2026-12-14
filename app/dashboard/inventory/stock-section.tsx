import { readAllRows } from "@/lib/read-all";
import { inventoryToday } from "@/lib/inventory/expiry-status";
import Link from "next/link";
import { requireAccess } from "@/lib/auth/context";
import { StockForm } from "./stock-form";
import { QrModal } from "../qr-modal";
import { stockQrPath } from "../checklists/scan-model";
import { brandTotals, displayQuantity } from "../receiving/model";
import { positionLabel, type StockPosition, type StockLot, type StockOption } from "./stock-model";

export async function StockSection({ itemId, itemName, headquartersId, unit }: { itemId: string; itemName: string; headquartersId: string | null; unit: string | null }) {
  const { supabase, isAdmin } = await requireAccess();
  const destinations = (table: "locations" | "inventory_containers") => readAllRows((from, to) =>
    supabase.from(table).select("id, name, code").eq("headquarters_id", headquartersId).eq("is_active", true)
      .order("name").order("id").range(from, to).returns<(StockOption & { code: string | null })[]>()
  ).then(rows => rows.map(({ id, name, code }) => ({ id, name: code ? name + " · " + code : name })));
  const [positions, options] = await Promise.all([
    readAllRows((from, to) => supabase.from("inventory_stock_positions")
      .select("id, lot_id, quantity, location_id, container_id, notes, inventory_stock_lots(id, code, expiration_date, inventory_variants(brand, model)), locations(name), inventory_containers(name, locations(name))")
      .eq("item_id",itemId).order("id").range(from, to).returns<StockPosition[]>()).catch(() => null),
    isAdmin ? Promise.all([
      readAllRows((from, to) => supabase.from("inventory_stock_lots").select("id, code, expiration_date")
        .eq("item_id", itemId).order("code").order("id").range(from, to).returns<StockLot[]>()),
      destinations("locations"), destinations("inventory_containers")
    ]).catch(() => null) : null
  ]);
  if (!positions) return <section className="ec-card"><div className="ec-card-body ec-error" role="alert">No se pudieron cargar las existencias. Actualiza la página o contacta con administración.</div></section>;
  const today = inventoryToday();
  const positive = positions.filter(p => p.quantity>0);
  return <section className="ec-card" id="existencias">
    <div className="ec-card-header ec-row-wrap"><h2 className="ec-h2">Existencias y ubicaciones</h2>
      {options && <StockForm itemId={itemId} positions={positions} lots={options[0]} locations={options[1]} containers={options[2]} />}</div>
    <div className="ec-card-body ec-stack">
      <p className="ec-help">Una ficha, varias cantidades. Cada caja hereda su ubicación física. Los lotes conservan su propia caducidad.</p>
      <div className="ec-stock-grid">{brandTotals(positive).map((group,index)=><div className="ec-stock-position" key={index}><span>{group.label}</span><strong>{displayQuantity(group.quantity)} {unit??"uds."}</strong></div>)}</div>
      {isAdmin && <p className="ec-help">Para entradas identificadas por marca, utiliza <Link href="/dashboard/receiving">Recepción</Link>. Los lotes manuales o antiguos sin variante se muestran como marca no registrada.</p>}
      {isAdmin && !options && <p className="ec-error">No se pudieron cargar los destinos. La gestión no está disponible.</p>}
      <div className="ec-stock-grid">{positive.map(p => <div className="ec-stock-position" key={p.id}>
        <div><strong>{p.container_id ? <Link href={`/dashboard/locations/containers/${p.container_id}`}>{positionLabel(p)}</Link> : positionLabel(p)}</strong>
          <p className="ec-help">Lote: {p.inventory_stock_lots.code} · Caducidad: {p.inventory_stock_lots.expiration_date?.split("-").reverse().join("/") ?? "Sin fecha"}</p>
          {p.inventory_stock_lots.expiration_date && p.inventory_stock_lots.expiration_date < today && <span className="ec-badge ec-badge-bad">Lote caducado</span>}
          {p.notes && <p className="ec-help">{p.notes}</p>}</div>
        <strong>{p.quantity} {unit ?? "uds."}</strong>
        <QrModal label="QR de existencias" path={stockQrPath(p.id)} title={`${itemName} · ${positionLabel(p)} · Lote ${p.inventory_stock_lots.code}`} />
      </div>)}</div>
      {!positive.length && <p className="ec-muted">Sin existencias.{isAdmin && " Registra una entrada o recibe un nuevo lote."}</p>}
    </div>
  </section>;
}
