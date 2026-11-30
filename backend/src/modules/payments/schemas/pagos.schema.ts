/** Lo que ENTRA por HTTP a pagos, validado con zod. */
import { z } from "zod"
import { fechaISO } from "../../../core/validacion.schema.js"
import { CONCEPTOS_MANUALES, MEDIOS_PAGO } from "../models/cobro.model.js"

export const idParam = z.coerce.number().int().positive()

export const diaDeCaja = z.object({ fecha: fechaISO.optional() })

export const nuevoCobro = z.object({
  monto: z.number().positive().max(100_000_000),
  medio: z.enum(MEDIOS_PAGO),
  concepto: z.enum(CONCEPTOS_MANUALES),
  turnoId: z.number().int().positive().optional(),
  descripcion: z.string().trim().max(255).optional(),
  /** Solo con medio gift_card: el código ("AB3K-XY7Q"). */
  giftCard: z.string().trim().max(20).optional(),
})

/** Uno, o varios juntos (un turno pagado una parte con cada medio): se guardan todos o ninguno. */
export const nuevosCobros = z.union([nuevoCobro, z.array(nuevoCobro).min(1).max(6)])

const credencial = (nombre: string) => z.string().trim().regex(/^(APP_USR|TEST)-[\w-]{20,}$/, `${nombre} empieza con APP_USR- o TEST-`)

export const credenciales = z.object({
  accessToken: credencial("El Access Token"),
  publicKey: credencial("La Public Key"),
  webhookSecret: z.string().trim().min(10).max(200).optional(),
})

export const consultaEstadoPago = z.object({ referencia: z.string().min(1).max(100) })
