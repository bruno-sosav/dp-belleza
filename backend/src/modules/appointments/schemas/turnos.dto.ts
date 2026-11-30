/** Lo que sale por HTTP: solo lo que usa cada pantalla, nunca la fila entera. */
import type { ReservaHecha } from "../services/turnos.usecases.js"
import type { TurnoDeLaClienta, TurnoDelPanel } from "../models/turnos.ports.js"

const nombreCompleto = (c: { nombre: string; apellido: string | null }) => [c.nombre, c.apellido].filter(Boolean).join(" ")

/** La web, al reservar: con esto arma la confirmación o va a pagar la seña. */
export const aReservaHecha = (r: ReservaHecha) => ({
  id: r.id,
  estado: r.estado,
  fecha: r.fecha,
  horaInicio: r.horaInicio,
  precio: r.precio,
  token: r.token,
  ...(r.sena ? { sena: r.sena } : {}),
})

/** "¡Turno reservado!" al recargar la página (por el token de la URL). */
export const aReserva = (t: TurnoDeLaClienta) => ({
  id: t.id,
  estado: t.estado,
  fecha: t.fecha,
  horaInicio: t.horaInicio,
  horaFin: t.horaFin,
  precio: t.precio,
  notas: t.notas,
  servicio: t.servicio,
  cliente: { nombre: nombreCompleto(t.cliente), telefono: t.cliente.telefono, email: t.cliente.email },
})

/** Mi turno: solo lo del turno, nada de contacto (se ve con el DNI solo). */
export const aMisTurnos = (r: { nombre: string; turnos: TurnoDeLaClienta[] }) => ({
  nombre: r.nombre,
  turnos: r.turnos.map((t) => ({
    id: t.id,
    estado: t.estado,
    servicio: { id: t.servicio.id, nombre: t.servicio.nombre, duracionMin: t.servicio.duracionMin },
    fecha: t.fecha,
    hora: t.horaInicio,
    precio: t.precio,
  })),
})

/** La página de vuelta de Mercado Pago. */
export const aSena = (t: TurnoDeLaClienta) => ({
  estado: t.estado,
  canceladoPor: t.canceladoPor,
  sena: t.sena ? { monto: t.sena.monto, estado: t.sena.estado } : null,
  servicio: t.servicio.nombre,
  fecha: t.fecha,
  hora: t.horaInicio,
  precio: t.precio,
  venceA: t.senaVenceA,
})

/** Un turno en el panel (Hoy, Agenda, detalle). */
export const aTurnoDelPanel = (t: TurnoDelPanel) => ({
  id: t.id,
  estado: t.estado,
  canceladoPor: t.canceladoPor,
  cobrado: t.cobrado,
  sena: t.sena ? { monto: t.sena.monto, estado: t.sena.estado } : null,
  fecha: t.fecha,
  horaInicio: t.horaInicio,
  horaFin: t.horaFin,
  precio: t.precio,
  notas: t.notas,
  servicio: { id: t.servicio.id, nombre: t.servicio.nombre },
  cliente: t.cliente,
})

/** Un link nuevo para pagar la seña. */
export const aLinkDePago = (link: string) => ({ link })
