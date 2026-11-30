/** Mi turno: con el DNI, los próximos turnos. Por POST para que el DNI no quede en la URL. */
import { api } from "../../../shared/lib/api"

export type MisTurnos = {
  nombre: string
  turnos: {
    id: number
    estado: "reservado" | "confirmado"
    servicio: { id: number; nombre: string; duracionMin: number }
    /** "2026-10-20" */
    fecha: string
    /** "14:30" */
    hora: string
    precio: number
  }[]
}

export function buscarMisTurnos(dni: string) {
  return api<MisTurnos>("/api/turnos/mi-turno", { method: "POST", body: { dni } })
}

/** 24 → "24 hs antes" · 48 → "48 hs antes" · 0 → "hasta que empiece" */
export function textoCancelacion(horas: number) {
  return horas === 0 ? "hasta que empiece el turno" : `hasta ${horas} hs antes`
}
