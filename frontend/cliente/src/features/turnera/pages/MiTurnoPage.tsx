import { useState } from "react"
import type { FormEvent } from "react"
import { Link } from "react-router-dom"
import { formatPrice } from "@dp/shared/lib/format"
import { parseDateKey } from "../api/disponibilidad.api"
import { buscarMisTurnos, textoCancelacion } from "../api/miTurno.api"
import type { MisTurnos } from "../api/miTurno.api"
import { cleanDni, validDni } from "../api/reserva.api"
import Field from "../components/Field"
import { ApiError } from "../../../shared/lib/api"
import { formatDuration, formatLongDate, formatTime } from "../lib/format"
import { cardClass, containerClass, inputClass, primaryButtonClass, secondaryButtonClass } from "../lib/styles"
import { whatsappUrl } from "../../home/lib/whatsapp"
import { useNegocio } from "../../../shared/lib/negocio"

/** Con el DNI, sus próximos turnos. Para cancelar o cambiar escribe por WhatsApp: lo hace la dueña desde el panel. */
export default function MiTurnoPage() {
  const negocio = useNegocio()
  const [dni, setDni] = useState("")
  const [resultado, setResultado] = useState<MisTurnos | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function buscar(e: FormEvent) {
    e.preventDefault()
    setResultado(null)
    if (!validDni(dni)) {
      setError("Ingresá un DNI válido (7 u 8 números, sin puntos).")
      return
    }
    setBuscando(true)
    setError(null)
    try {
      setResultado(await buscarMisTurnos(cleanDni(dni)))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pudimos buscar tus turnos. Probá de nuevo.")
    } finally {
      setBuscando(false)
    }
  }

  return (
    <div className={`${containerClass} py-12`}>
      <div className="mx-auto max-w-xl">
        <h1 className="font-display text-3xl font-semibold text-ink">Mis turnos</h1>
        <p className="mt-2 text-ink-soft">
          Ingresá tu DNI para ver tus próximos turnos. Para cancelar o cambiar uno, escribinos por WhatsApp
          {negocio ? ` ${textoCancelacion(negocio.cancelacionHoras)}` : ""}.
        </p>

        <form onSubmit={buscar} className={`${cardClass} mt-8 space-y-5 p-6`}>
          <Field label="DNI" htmlFor="dni" required hint="El mismo que pusiste al reservar.">
            <input
              id="dni"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Ej: 30111222"
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              className={inputClass}
            />
          </Field>
          <button type="submit" disabled={buscando || !dni.trim()} className={`${primaryButtonClass} w-full`}>
            {buscando ? "Buscando…" : "Ver mis turnos"}
          </button>
        </form>

        {error && (
          <div className="mt-6 rounded border border-rose/50 bg-rose/10 px-5 py-4 text-sm text-ink" role="alert">
            {error}
          </div>
        )}

        {resultado && (
          <div className="mt-8">
            <h2 className="font-display text-xl font-semibold text-ink">¡Hola, {resultado.nombre}!</h2>
            {resultado.turnos.length === 0 ? (
              <div className={`${cardClass} mt-4 p-6`}>
                <p className="text-ink-soft">No tenés turnos próximos.</p>
                <Link to="/servicios" className={`${primaryButtonClass} mt-4`}>
                  Reservar un turno
                </Link>
              </div>
            ) : (
              <ul className="mt-4 space-y-4">
                {resultado.turnos.map((t) => {
                  const fecha = parseDateKey(t.fecha)
                  const mensaje = `Hola! Soy ${resultado.nombre}, tengo turno de ${t.servicio.nombre} el ${formatLongDate(fecha)} a las ${formatTime(t.hora)} y necesito cancelarlo o cambiarlo.`
                  return (
                    <li key={t.id} className={`${cardClass} p-6`}>
                      <h3 className="font-display text-lg font-semibold text-ink">{t.servicio.nombre}</h3>
                      <p className="mt-1 text-ink">
                        {formatLongDate(fecha)} · {formatTime(t.hora)}
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {formatDuration(t.servicio.duracionMin)} · {formatPrice(t.precio)}
                      </p>
                      {negocio?.telefono && (
                        <a
                          href={whatsappUrl(negocio.telefono, mensaje)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${secondaryButtonClass} mt-4`}
                        >
                          Cancelar o cambiar por WhatsApp
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
