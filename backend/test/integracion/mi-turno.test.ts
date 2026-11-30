/** "Mi turno": con el DNI, la clienta ve sus próximos turnos. Cancelar lo hace la dueña desde el panel. */
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { api, cerrar, diaAbierto, libres, limpiar, servicioCorto, telefonoEscrito, token } from "./ayuda.js"

const DNI = "99559920"
let dia: string
let hora: string
let id: number
let auth: { Authorization: string }

beforeAll(async () => {
  await limpiar()
  auth = { Authorization: `Bearer ${await token()}` }
  const servicio = await servicioCorto()
  dia = await diaAbierto(3)
  hora = (await libres(servicio.id, dia))[0]
  const r = await api()
    .post("/api/turnos")
    .send({ servicioId: servicio.id, fecha: dia, hora, dni: DNI, pago: "efectivo", contacto: { nombreCompleto: "Test MiTurno", telefono: telefonoEscrito(20) } })
  id = r.body.id
})
afterAll(cerrar)

describe("mi turno", () => {
  it("con el DNI muestra sus próximos turnos, sin datos de contacto", async () => {
    const r = await api().post("/api/turnos/mi-turno").send({ dni: DNI })
    expect(r.status).toBe(200)
    expect(r.body.nombre).toBe("Test")
    expect(r.body.turnos).toEqual([expect.objectContaining({ id, fecha: dia, hora, estado: "reservado" })])
    expect(JSON.stringify(r.body)).not.toMatch(/telefono|email/)
  })

  it("con un DNI que no es de nadie da 404; mal escrito, 400", async () => {
    expect((await api().post("/api/turnos/mi-turno").send({ dni: "99559921" })).status).toBe(404)
    expect((await api().post("/api/turnos/mi-turno").send({ dni: "12" })).status).toBe(400)
  })

  it("desde la web ya no se puede cancelar", async () => {
    expect((await api().post("/api/turnos/mi-turno/cancelar").send({ dni: DNI, turnoId: id })).status).toBe(404)
  })

  it("cuando la dueña lo cancela desde el panel, deja de aparecer", async () => {
    expect((await api().patch(`/api/admin/turnos/${id}/estado`).set(auth).send({ estado: "cancelado" })).status).toBe(200)
    expect((await api().post("/api/turnos/mi-turno").send({ dni: DNI })).body.turnos).toEqual([])
  })
})
