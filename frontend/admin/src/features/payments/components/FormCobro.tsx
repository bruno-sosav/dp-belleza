import { useState } from "react"
import type { FormEvent } from "react"
import { formatPrice } from "@dp/shared/lib/format"
import { ApiError } from "../../../shared/lib/api"
import { MEDIOS } from "../lib/medios"
import type { CobroElegido, MedioPago } from "../lib/medios"
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "../../../shared/lib/styles"
import Icono from "../../../shared/components/Icono"

type Linea = { monto: string; medio: MedioPago | null; codigo: string }

/** "$ 16.800" o "16800" → 16800. En Argentina el punto es de miles. */
const aNumero = (monto: string) => Number(monto.replace(/[^\d,]/g, "").replace(",", "."))

/**
 * Monto (viene lo que falta, editable) y medio de pago. Lo usan Completado y Caja.
 * `variosMedios`: deja repartir el monto ("10.000 en efectivo y el resto con débito"); `onGuardar` recibe una línea por medio.
 * `onSinCobrar` muestra "Todavía no cobré": el turno queda en Caja → sin cobrar.
 * Con "Gift card" pide el código: el backend descuenta el saldo (y avisa si no alcanza).
 * `conGiftCard` false la saca (por ejemplo, al vender una gift card: no se paga con otra).
 */
export default function FormCobro({
  montoSugerido,
  detalle,
  textoGuardar = "Guardar cobro",
  onGuardar,
  onSinCobrar,
  onCancelar,
  conGiftCard = true,
  variosMedios = false,
}: {
  montoSugerido: number
  /** Una línea arriba del formulario, por ejemplo "Precio $24.000 · seña pagada $7.200". */
  detalle?: string
  textoGuardar?: string
  onGuardar: (cobros: CobroElegido[]) => Promise<void>
  onSinCobrar?: () => Promise<void>
  onCancelar: () => void
  conGiftCard?: boolean
  variosMedios?: boolean
}) {
  const [lineas, setLineas] = useState<Linea[]>([{ monto: montoSugerido > 0 ? String(montoSugerido) : "", medio: null, codigo: "" }])
  const medios = conGiftCard ? MEDIOS : MEDIOS.filter((m) => m.valor !== "gift_card")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const total = lineas.reduce((suma, l) => suma + (aNumero(l.monto) || 0), 0)
  const cambiar = (i: number, cambios: Partial<Linea>) => setLineas(lineas.map((l, j) => (j === i ? { ...l, ...cambios } : l)))
  // La línea nueva viene con lo que falta para llegar al sugerido.
  const agregar = () => setLineas([...lineas, { monto: montoSugerido > total ? String(montoSugerido - total) : "", medio: null, codigo: "" }])
  const quitar = (i: number) => setLineas(lineas.filter((_, j) => j !== i))

  async function correr(accion: () => Promise<void>) {
    setGuardando(true)
    setError(null)
    try {
      await accion()
    } catch (err) {
      // ApiError trae el motivo del servidor; un Error común, el de quien llamó (por ejemplo, falta un dato).
      setError(err instanceof ApiError || err instanceof Error ? err.message : "No se pudo guardar.")
      setGuardando(false)
    }
  }

  function guardar(e: FormEvent) {
    e.preventDefault()
    const cobros: CobroElegido[] = []
    for (const l of lineas) {
      const monto = aNumero(l.monto)
      if (!monto || monto <= 0) return setError("Poné cuánto cobraste.")
      if (!l.medio) return setError("Elegí cómo te pagó.")
      if (l.medio === "gift_card" && !l.codigo.trim()) return setError("Escribí el código de la gift card.")
      cobros.push({ monto, medio: l.medio, ...(l.medio === "gift_card" ? { giftCard: l.codigo.trim() } : {}) })
    }
    void correr(() => onGuardar(cobros))
  }

  const varias = lineas.length > 1

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-xl border border-cream-dark bg-cream p-4">
      {detalle && <p className="text-base text-ink-soft">{detalle}</p>}

      {lineas.map((l, i) => (
        <div key={i} className={varias ? "space-y-4 rounded-xl border border-cream-dark bg-surface p-4" : "space-y-4"}>
          {varias && (
            <div className="flex items-center justify-between">
              <p className="text-base font-semibold text-ink">Pago {i + 1}</p>
              <button type="button" onClick={() => quitar(i)} className="min-h-10 px-2 text-base text-ink-soft underline underline-offset-4 hover:text-ink">
                Quitar
              </button>
            </div>
          )}
          <div>
            <label htmlFor={`cobro-monto-${i}`} className={`${labelClass} text-base`}>¿Cuánto cobraste?</label>
            <div className="relative max-w-xs">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-ink-soft">$</span>
              <input
                id={`cobro-monto-${i}`}
                inputMode="numeric"
                autoFocus={i === lineas.length - 1}
                value={l.monto}
                onChange={(e) => cambiar(i, { monto: e.target.value })}
                className={`${inputClass} py-3 pl-8 text-lg font-semibold`}
              />
            </div>
            {!varias && montoSugerido > 0 && <p className="mt-1 text-sm text-ink-soft">Sugerido: {formatPrice(montoSugerido)}</p>}
          </div>

          <fieldset>
            <legend className={`${labelClass} text-base`}>¿Cómo te pagó?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {medios.map((m) => (
                <button
                  key={m.valor}
                  type="button"
                  onClick={() => cambiar(i, { medio: m.valor })}
                  aria-pressed={l.medio === m.valor}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 text-base transition ${
                    l.medio === m.valor ? "border-forest bg-forest text-white" : "border-cream-dark bg-surface text-ink hover:border-rose-dark"
                  }`}
                >
                  <Icono nombre={m.icono} />
                  {m.label}
                </button>
              ))}
            </div>
          </fieldset>

          {l.medio === "gift_card" && (
            <div className="max-w-xs">
              <label htmlFor={`cobro-gift-card-${i}`} className={`${labelClass} text-base`}>Código de la gift card</label>
              <input
                id={`cobro-gift-card-${i}`}
                placeholder="XXXX-XXXX"
                autoComplete="off"
                maxLength={20}
                value={l.codigo}
                onChange={(e) => cambiar(i, { codigo: e.target.value.toUpperCase() })}
                className={`${inputClass} py-3 font-mono text-lg uppercase`}
              />
              <p className="mt-1 text-sm text-ink-soft">Se descuenta del saldo. No suma a lo que entró hoy: esa plata entró cuando se vendió.</p>
            </div>
          )}
        </div>
      ))}

      {variosMedios && (
        <div className="flex flex-wrap items-center gap-3">
          {lineas.length < 6 && (
            <button type="button" onClick={agregar} className={`${secondaryButtonClass} min-h-12 px-5 text-base`}>
              + Pagó con otro medio también
            </button>
          )}
          {varias && (
            <p className="text-base text-ink">
              Total: <strong>{formatPrice(total)}</strong>
              {montoSugerido > 0 && total !== montoSugerido && (
                <span className="text-ink-soft">
                  {" "}
                  · {total < montoSugerido ? `faltan ${formatPrice(montoSugerido - total)}` : `${formatPrice(total - montoSugerido)} de más`}
                </span>
              )}
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-peligro-claro px-3 py-2 text-base text-peligro" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={guardando} className={`${primaryButtonClass} min-h-12 px-6 text-base`}>
          {guardando ? "Guardando…" : textoGuardar}
        </button>
        {onSinCobrar && (
          <button type="button" disabled={guardando} onClick={() => void correr(onSinCobrar)} className={`${secondaryButtonClass} min-h-12 px-5 text-base`}>
            Todavía no cobré
          </button>
        )}
        <button type="button" disabled={guardando} onClick={onCancelar} className="min-h-12 px-3 text-base text-ink-soft underline underline-offset-4 hover:text-ink">
          Cancelar
        </button>
      </div>
    </form>
  )
}
