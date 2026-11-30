import { useCallback, useState } from "react"
import PageHeader from "../../../shared/components/PageHeader"
import TurnosTabs from "../components/TurnosTabs"
import Panel from "../../../shared/components/Panel"
import SemanaGrilla from "../components/SemanaGrilla"
import ModalTurno from "../components/ModalTurno"
import FormularioTurno from "../components/FormularioTurno"
import TurnoFila from "../components/TurnoFila"
import { Cargando, ErrorCarga } from "../../../shared/components/EstadoCarga"
import { fromDateKey, lunesDeSemana, sumarDias } from "../../../shared/lib/fechas"
import { formatRangoSemana, weekdayShort } from "../../../shared/lib/format"
import { ESTADOS, SENA_PENDIENTE } from "../lib/estados"
import { primaryButtonClass, secondaryButtonClass } from "../../../shared/lib/styles"
import { useAhora } from "../../../shared/lib/useAhora"
import { useAgenda } from "../api/turnos.api"
import type { Turno } from "../api/turnos.api"
import { useBloqueos, useHorarios } from "../api/agenda.api"
import { bloqueoEnElDia } from "../lib/bloqueos"
import Icono from "../../../shared/components/Icono"

/** Qué quiere decir cada color del calendario (los cancelados se ocultan por defecto). */
const leyenda = [ESTADOS.reservado, ESTADOS.confirmado, SENA_PENDIENTE, ESTADOS.completado, ESTADOS.ausente]

const botonNav = `${secondaryButtonClass} min-h-12 px-4 text-base`

/** Agenda semanal: grilla en desktop, un día a la vez en el celular. Los cancelados se ocultan por defecto. */
export default function AgendaPage() {
  const ahora = useAhora()
  const [lunes, setLunes] = useState(() => lunesDeSemana(ahora.fecha))
  const [diaMovil, setDiaMovil] = useState(ahora.fecha)
  const [elegidoId, setElegidoId] = useState<number | null>(null)
  const [verCancelados, setVerCancelados] = useState(false)
  /** Formulario abierto: nuevo (con día y quizás hora) o editar uno existente. */
  const [formulario, setFormulario] = useState<{ fecha: string; hora?: string; turno?: Turno } | null>(null)

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
  const agenda = useAgenda(dias[0], dias[6])
  const horarios = useHorarios()
  const bloqueos = useBloqueos(dias[0], dias[6])
  const cerrarModal = useCallback(() => setElegidoId(null), [])
  const cerrarFormulario = useCallback(() => setFormulario(null), [])

  function irASemana(nuevoLunes: string) {
    setLunes(nuevoLunes)
    // En el celular, al cambiar de semana se muestra hoy si cae en esa semana, si no el lunes.
    setDiaMovil(lunesDeSemana(ahora.fecha) === nuevoLunes ? ahora.fecha : nuevoLunes)
  }

  /** Recién guardado: se va a su semana y se abre, así la dueña ve cómo quedó (y tiene el botón de WhatsApp a mano). */
  function alGuardar(turno: Turno) {
    setFormulario(null)
    setLunes(lunesDeSemana(turno.fecha))
    setDiaMovil(turno.fecha)
    setElegidoId(turno.id)
    agenda.recargar()
  }

  const esEstaSemana = lunes === lunesDeSemana(ahora.fecha)
  const todos = agenda.turnos ?? []
  const cancelados = todos.filter((t) => t.estado === "cancelado").length
  const visibles = verCancelados ? todos : todos.filter((t) => t.estado !== "cancelado")
  const elegido = todos.find((t) => t.id === elegidoId) ?? null
  const delDiaMovil = visibles.filter((t) => t.fecha === diaMovil)

  return (
    <div>
      <PageHeader
        title="Turnos"
        description="Tu semana de un vistazo. Tocá un turno para verlo o marcarlo, o un espacio libre para dar uno nuevo."
        withPeriod={false}
        action={<TurnosTabs />}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => irASemana(sumarDias(lunes, -7))} className={botonNav} aria-label="Semana anterior">
          ← <span className="hidden sm:inline">Anterior</span>
        </button>
        <button type="button" onClick={() => irASemana(lunesDeSemana(ahora.fecha))} disabled={esEstaSemana} className={`${botonNav} disabled:opacity-40`}>
          Hoy
        </button>
        <button type="button" onClick={() => irASemana(sumarDias(lunes, 7))} className={botonNav} aria-label="Semana siguiente">
          <span className="hidden sm:inline">Siguiente</span> →
        </button>
        <h2 className="ml-1 font-display text-2xl font-semibold text-ink">{formatRangoSemana(dias[0], dias[6])}</h2>
        {agenda.cargando && agenda.turnos && <span className="text-sm text-ink-soft">Actualizando…</span>}
        <div className="flex flex-wrap gap-3 sm:ml-auto">
          <button
            type="button"
            onClick={() => setFormulario({ fecha: diaMovil > ahora.fecha ? diaMovil : ahora.fecha })}
            className={`${primaryButtonClass} min-h-12 px-5 text-base`}
          >
            + Nuevo turno
          </button>
        </div>
      </div>

      <Panel>
        {!agenda.turnos && agenda.cargando ? (
          <Cargando alto="h-96" />
        ) : !agenda.turnos ? (
          <ErrorCarga mensaje={agenda.error ?? "No se pudo cargar la agenda."} onReintentar={agenda.recargar} alto="h-96" />
        ) : (
          <>
            {/* Computadora: la semana entera */}
            <div className="hidden md:block">
              <SemanaGrilla dias={dias} turnos={visibles} horarios={horarios.datos ?? []} bloqueos={bloqueos.datos ?? []} ahora={ahora} onElegir={(t) => setElegidoId(t.id)} onHueco={(fecha, hora) => setFormulario({ fecha, hora })} />
            </div>

            {/* Celular: un día a la vez */}
            <div className="md:hidden">
              <div className="-mx-1 mb-4 grid grid-cols-7 gap-1">
                {dias.map((fecha) => {
                  const d = fromDateKey(fecha)
                  const cantidad = visibles.filter((t) => t.fecha === fecha).length
                  const activo = fecha === diaMovil
                  return (
                    <button
                      key={fecha}
                      type="button"
                      onClick={() => setDiaMovil(fecha)}
                      aria-pressed={activo}
                      className={`flex flex-col items-center rounded-xl py-2 transition ${activo ? "bg-forest text-white" : "text-ink hover:bg-cream-dark"}`}
                    >
                      <span className="text-sm uppercase">{weekdayShort[d.getDay()]}</span>
                      <span className={`text-lg font-semibold ${fecha === ahora.fecha && !activo ? "text-rose-dark" : ""}`}>{d.getDate()}</span>
                      <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${cantidad ? (activo ? "bg-cream" : "bg-rose-dark") : "bg-transparent"}`} />
                    </button>
                  )
                })}
              </div>
              {(bloqueos.datos ?? [])
                .filter((b) => bloqueoEnElDia(b, diaMovil))
                .map((b) => (
                  <p key={b.id} className="mb-4 flex items-center gap-2 rounded-xl bg-cream-dark px-4 py-3 text-base text-ink">
                    <Icono nombre="bloqueo" className="h-5 w-5 text-ink-soft" />
                    Cerrado {bloqueoEnElDia(b, diaMovil)?.desde === 0 && bloqueoEnElDia(b, diaMovil)?.hasta === 24 * 60 ? "todo el día" : "un rato"}
                    {b.motivo && <span className="text-ink-soft"> · {b.motivo}</span>}
                  </p>
                ))}
              {delDiaMovil.length ? (
                <ul className="space-y-4">
                  {delDiaMovil.map((t) => (
                    <TurnoFila
                      key={t.id}
                      turno={t}
                      ahora={ahora}
                      onCambiarEstado={(estado) => agenda.cambiarEstado(t.id, estado)}
                      onCompletar={(cobros) => agenda.completar(t.id, cobros)}
                      onCobrar={(cobros) => agenda.cobrar(t.id, cobros)}
                      onEditar={() => setFormulario({ fecha: t.fecha, turno: t })}
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-10 text-center text-base text-ink-soft">No hay turnos este día.</p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-cream-dark pt-4">
              <span className="text-base font-medium text-ink">Colores:</span>
              {leyenda.map((l) => (
                <span key={l.label} className={`inline-flex items-center gap-1.5 rounded-md border-l-4 px-2.5 py-1 text-sm font-medium ${l.bloque}`}>
                  <Icono nombre={l.icono} className="h-4 w-4" />
                  {l.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 rounded-md bg-cream-dark px-2.5 py-1 text-sm font-medium text-ink">
                <Icono nombre="bloqueo" className="h-4 w-4" />
                Cerrado
              </span>
              {cancelados > 0 && (
                <button type="button" onClick={() => setVerCancelados((v) => !v)} className="ml-auto text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
                  {verCancelados ? "Ocultar cancelados" : `Mostrar ${cancelados} ${cancelados === 1 ? "cancelado" : "cancelados"}`}
                </button>
              )}
            </div>
          </>
        )}
      </Panel>

      {formulario && (
        <FormularioTurno
          turno={formulario.turno}
          fechaInicial={formulario.fecha}
          horaInicial={formulario.hora}
          ahora={ahora}
          onGuardado={alGuardar}
          onCerrar={cerrarFormulario}
        />
      )}

      {elegido && (
        <ModalTurno
          turno={elegido}
          ahora={ahora}
          onCambiarEstado={(estado) => agenda.cambiarEstado(elegido.id, estado)}
          onCompletar={(cobros) => agenda.completar(elegido.id, cobros)}
          onCobrar={(cobros) => agenda.cobrar(elegido.id, cobros)}
          onEditar={() => {
            setElegidoId(null)
            setFormulario({ fecha: elegido.fecha, turno: elegido })
          }}
          onCerrar={cerrarModal}
        />
      )}
    </div>
  )
}
