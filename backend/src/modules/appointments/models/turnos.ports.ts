/** Puertos de turnos: los propios con MySQL (repositories/), los de otros módulos con adaptadores. */
import type { Transaccion } from "../../../core/transaccion.port.js"
import type { EstadoTurno } from "./estados.model.js"
import type { PagoDeSena } from "./sena.model.js"
import type { CanceladoPor, EstadoSena, Turno } from "./turno.model.js"

export type NuevoTurno = {
  clienteId: number
  servicioId: number
  fecha: string
  horaInicio: string
  horaFin: string
  estado: EstadoTurno
  precio: number
  notas: string | null
  /** Solo web con seña: nace esperando el pago, con plazo de `venceEnMinutos`. */
  sena: { monto: number; token: string; venceEnMinutos: number } | null
  /** Solo web: identifica la reserva en la URL de la confirmación. */
  tokenPublico: string | null
}

export type CambiosTurno = Partial<{
  servicioId: number
  precio: number
  fecha: string
  horaInicio: string
  horaFin: string
  notas: string | null
  estado: EstadoTurno
  canceladoPor: CanceladoPor | null
  senaEstado: EstadoSena
  senaPagoId: number
}>

export interface TurnoRepository {
  /** `bloquear`: que nadie más lo cambie hasta que termine la transacción. */
  porId(id: number, tx?: Transaccion, opciones?: { bloquear?: boolean }): Promise<Turno | null>
  /** `senaVence`: hasta cuándo se puede pagar la seña (null sin seña). */
  porTokenDeSena(token: string): Promise<(Turno & { senaVencida: boolean; senaVence: Date | null }) | null>
  crear(datos: NuevoTurno, tx: Transaccion): Promise<number>
  actualizar(id: number, cambios: CambiosTurno, tx?: Transaccion): Promise<void>
  /** Turnos pedidos (a futuro) de una clienta: para el tope de la web. */
  pedidosFuturosDeCliente(clienteId: number, tx: Transaccion): Promise<number>
  /** Cancela los turnos cuya seña venció sin pagar. Devuelve cuántos. */
  vencerSenas(): Promise<number>
}

// ---------------------------------------------------------------- vistas (lo que se muestra)

/** Un turno como lo ve el panel: con la clienta, el servicio y lo cobrado. */
export type TurnoDelPanel = Turno & {
  servicio: { id: number; nombre: string; duracionMin: number }
  cliente: { id: number; nombre: string; apellido: string | null; telefono: string }
  /** Lo que ya entró a la caja por este turno (seña + lo cobrado al terminar). */
  cobrado: number
}

/** Un turno como lo ve la clienta en la web. */
export type TurnoDeLaClienta = Turno & {
  servicio: { id: number; nombre: string; duracionMin: number; profesional: string | null }
  cliente: { nombre: string; apellido: string | null; telefono: string; email: string | null }
  senaVenceA: string | null
}

export interface ConsultasDeTurnos {
  delPanel(id: number): Promise<TurnoDelPanel | null>
  delPanelEntre(desde: string, hasta: string, estado?: EstadoTurno): Promise<TurnoDelPanel[]>
  porTokenPublico(token: string): Promise<TurnoDeLaClienta | null>
  porTokenDeSena(token: string): Promise<TurnoDeLaClienta | null>
  /** Mi turno: los reservados o confirmados de la clienta con ese DNI que empiezan después de `desde` ("2026-10-20 14:30:00"). */
  proximosPorDni(dni: string, desde: string): Promise<TurnoDeLaClienta[]>
}

// ---------------------------------------------------------------- otros módulos

export type EntradaClienta = {
  nombre: string
  apellido?: string | null
  dni?: string | null
  telefono: string
  email?: string | null
  cumple?: { dia: number; mes: number } | null
}

/** De clientas (customers). */
export interface ClientesDeTurnos {
  buscarOCrear(datos: EntradaClienta, tx: Transaccion): Promise<number>
  existe(id: number, tx: Transaccion): Promise<boolean>
  porDni(dni: string, tx?: Transaccion): Promise<{ id: number; nombre: string } | null>
  normalizarTelefono(texto: string): Promise<string | null>
  separarNombreCompleto(texto: string): { nombre: string; apellido: string | null }
}

/** Del catálogo: lo que la agenda necesita de un servicio. */
export interface ServiciosDeTurnos {
  reservable(id: number, opciones?: { incluirPausados?: boolean }): Promise<{ id: number; nombre: string; precio: number; duracionMin: number }>
}

/** De pagos (payments): Mercado Pago. */
export interface PasarelaDeSenas {
  /** Si está conectada (sin pasarela no se cobra seña). */
  conectada(): Promise<boolean>
  crearLink(datos: { turnoId: number; servicio: string; fecha: string; hora: string; monto: number; token: string; vence: Date }): Promise<string>
  consultarPago(id: string): Promise<PagoDeSena>
}

/** De la caja (payments). */
export interface CajaDeTurnos {
  cobrarTurno(c: { turnoId: number; clienteId: number; monto: number; medio: string; giftCard?: string }, tx: Transaccion): Promise<void>
  cobrarSena(c: { turnoId: number; clienteId: number; monto: number; pagoId: number }, tx: Transaccion): Promise<void>
  /** Deshacer un "completado": lo cobrado al terminar sale de la caja (la seña no). */
  anularCobroDelTurno(turnoId: number, tx: Transaccion): Promise<void>
  /** Cuánto entró por cada turno (seña + lo cobrado al terminar). */
  cobradoPorTurnos(turnoIds: number[]): Promise<Map<number, number>>
}

/** De la configuración del negocio (admin). */
export interface ConfiguracionDeTurnos {
  porcentajeSena(): Promise<number>
}

/** Eventos de turnos para quien se suscriba (recordatorios), sin conocerlo: evita dependencias circulares. */
export interface AvisosDeTurnos {
  /** Se movió de día u hora un turno pedido. Corre dentro de la transacción. */
  reprogramado(turnoId: number, tx: Transaccion): Promise<void>
}
