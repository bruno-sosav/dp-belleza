import { app } from "./app.js"
import { config } from "./core/app.config.js"
import { pool } from "./core/database/conexion.database.js"
import { turnos } from "./modules/appointments/appointments.module.js"
import { pedidos } from "./modules/orders/orders.module.js"

const servidor = app.listen(config.port, () => {
  console.log(`API de dppuntobelleza escuchando en http://localhost:${config.port}`)
})

// Cada minuto: libera los horarios de las señas vencidas sin pagar (aunque no
// corriera, esos turnos ya no ocupan el horario: es para que el panel los muestre
// cancelados) y cancela los pedidos sin pagar a tiempo, para que vuelva el stock.
const liberar = () => {
  turnos.vencerSenas().catch((err) => console.error("No se pudieron vencer las señas:", err))
  pedidos.vencerSinPagar().catch((err) => console.error("No se pudieron vencer los pedidos sin pagar:", err))
}
liberar()
const relojSenas = setInterval(liberar, 60_000)

// Cierre prolijo (Ctrl+C, o la plataforma de deploy reiniciando): sin esto, el
// reloj de las señas y las conexiones a MySQL mantienen vivo el proceso y
// `tsx watch` lo tiene que matar a la fuerza.
let cerrando = false
function cerrar(senal: string) {
  if (cerrando) return
  cerrando = true
  console.log(`\n${senal}: cerrando la API…`)
  clearInterval(relojSenas)
  servidor.close(() => {
    pool.end().finally(() => process.exit(0))
  })
  // Si algún pedido queda colgado, no esperar para siempre.
  setTimeout(() => process.exit(0), 3_000).unref()
}
process.on("SIGINT", () => cerrar("SIGINT"))
process.on("SIGTERM", () => cerrar("SIGTERM"))
