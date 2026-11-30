import { useState } from "react"
import { formatPrice } from "@dp/shared/lib/format"
import { ApiError } from "../../../shared/lib/api"
import { etiquetaMedio } from "../lib/medios"
import type { MedioPago } from "../lib/medios"
import { borrarCobro } from "../api/caja.api"
import type { Cobro } from "../api/caja.api"
import Icono from "../../../shared/components/Icono"

const conceptos = { sena: "Seña", turno: "Turno", pedido: "Tienda", gift_card: "Venta de gift card", otro: "Otro" }

/** Un color por medio: así se distinguen de un vistazo. */
const colorMedio: Record<MedioPago, string> = {
  efectivo: "bg-exito-claro text-exito",
  debito: "bg-info-claro text-info",
  credito: "bg-info-claro text-info",
  transferencia: "bg-alerta-claro text-alerta",
  mercadopago: "bg-rose/50 text-forest",
  gift_card: "bg-cream-dark text-ink",
}

/** Los cobros de un mismo turno van juntos (la seña y cada parte del pago); el resto, uno por tarjeta. */
function agrupar(cobros: Cobro[]) {
  const grupos = new Map<string, Cobro[]>()
  for (const c of cobros) {
    const clave = c.turno ? `turno-${c.turno.id}` : `cobro-${c.id}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), c])
  }
  return [...grupos.entries()]
}

/** Lo que entró en el día, del más nuevo al más viejo. Se puede borrar uno anotado por error (menos los de Mercado Pago y la venta de una gift card). */
export default function ListaCobros({ cobros, onCambio }: { cobros: Cobro[]; onCambio: () => void }) {
  const [confirmando, setConfirmando] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function borrar(id: number) {
    setError(null)
    try {
      await borrarCobro(id)
      setConfirmando(null)
      onCambio()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo borrar.")
    }
  }

  if (!cobros.length) return <p className="py-6 text-center text-base text-ink-soft">Todavía no entró nada este día.</p>

  return (
    <div>
      {error && (
        <p className="mb-3 rounded-lg bg-peligro-claro px-3 py-2 text-base text-peligro" role="alert">
          {error}
        </p>
      )}
      <ul className="space-y-3">
        {agrupar(cobros).map(([clave, grupo]) => {
          const c = grupo[0]
          const quien = c.cliente?.nombre ?? c.descripcion ?? "—"
          const que = c.turno
            ? `${c.turno.servicio} · turno del ${c.turno.fecha.slice(8)}/${c.turno.fecha.slice(5, 7)} ${c.turno.hora}`
            : c.descripcion && c.cliente
              ? c.descripcion
              : null
          const total = grupo.reduce((suma, x) => suma + x.monto, 0)
          return (
            <li key={clave} className="rounded-xl border border-cream-dark bg-surface">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cream-dark px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-leaf">{c.turno ? "Turno" : conceptos[c.concepto]}</p>
                  <p className="text-lg font-semibold text-ink">{quien}</p>
                  {que && <p className="text-sm text-ink-soft">{que}</p>}
                </div>
                <div className="text-right">
                  <p className="text-xl font-semibold tabular-nums text-ink">{formatPrice(total)}</p>
                  {grupo.length > 1 && <p className="text-sm text-ink-soft">en {grupo.length} pagos</p>}
                </div>
              </div>

              <ul className="divide-y divide-cream-dark/70">
                {grupo.map((x) => {
                  const medio = etiquetaMedio(x.medio)
                  return (
                    <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span className={`inline-flex min-w-36 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${colorMedio[x.medio]}`}>
                        <Icono nombre={medio.icono} className="h-4 w-4" />
                        {medio.label}
                      </span>
                      {c.turno && x.concepto === "sena" && <span className="text-sm text-ink-soft">Seña</span>}
                      <span className="text-sm tabular-nums text-ink-soft">{x.fechaHora.slice(11)}</span>
                      <span className="ml-auto text-base font-semibold tabular-nums text-ink">{formatPrice(x.monto)}</span>
                      {x.medio !== "mercadopago" && x.concepto !== "gift_card" &&
                        (confirmando === x.id ? (
                          <span className="flex gap-2">
                            <button type="button" onClick={() => void borrar(x.id)} className="min-h-11 rounded-lg bg-peligro px-3 text-sm font-semibold text-white">
                              Sí, borrar
                            </button>
                            <button type="button" onClick={() => setConfirmando(null)} className="min-h-11 px-2 text-sm text-ink-soft underline">
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmando(x.id)}
                            className="min-h-11 px-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
                            aria-label={`Borrar el cobro de ${quien} (${medio.label} ${formatPrice(x.monto)})`}
                          >
                            Borrar
                          </button>
                        ))}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
