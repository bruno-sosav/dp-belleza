/** El pago de un pedido por Mercado Pago: pedir el link, aplicar el pago, consultarlo al volver. Sin SQL ni Express. */
import { conflicto, noExiste } from "../../../core/negocio.error.js"
import type { UnidadDeTrabajo } from "../../../core/transaccion.port.js"
import type { CajaDePedidos, PasarelaDePedidos, PedidoRepository, PedidosQueries } from "../models/pedidos.ports.js"
import { aPagar, referenciaDePedido, resultadoDelPago, sePuedePagar, venceElPago, type LineaConPrecio, type PagoDePedido, type Pedido } from "../models/pedido.model.js"

const NO_EXISTE = "No encontramos ese pedido."

/**
 * Lo que se manda a Mercado Pago. El envío va como un ítem más, así cobra el total.
 * Con gift card o descuento no se pueden mandar montos negativos: va una sola línea con lo que falta.
 */
function lineasAPagar(pedido: Pedido): LineaConPrecio[] {
  const giftCardMonto = pedido.giftCard?.monto ?? 0
  if (giftCardMonto > 0 || pedido.descuentoCumple > 0) {
    const que = [giftCardMonto > 0 && "gift card", pedido.descuentoCumple > 0 && "descuento de cumple"].filter(Boolean).join(" y ")
    return [{ productoId: 0, nombre: `Pedido #${pedido.id} (con ${que})`, cantidad: 1, precioUnitario: aPagar({ total: pedido.total, giftCardMonto }) }]
  }
  const envio = pedido.envio && pedido.envio.costo > 0 ? [{ productoId: 0, nombre: "Envío a domicilio", cantidad: 1, precioUnitario: pedido.envio.costo }] : []
  return [...pedido.items, ...envio]
}

export class PagarPedido {
  constructor(
    private pedidos: PedidoRepository,
    private queries: PedidosQueries,
    private pasarela: PasarelaDePedidos,
    private caja: CajaDePedidos,
    private uow: UnidadDeTrabajo,
  ) {}

  private async pedidoDelToken(token: string): Promise<Pedido> {
    const id = await this.pedidos.idPorToken(token)
    const pedido = id ? await this.queries.detalle(id) : null
    if (!pedido) throw noExiste(NO_EXISTE)
    return pedido
  }

  /** El link de Mercado Pago (también para reintentar si el pago anterior se rechazó). */
  async link(token: string): Promise<string> {
    const pedido = await this.pedidoDelToken(token)
    if (!sePuedePagar(pedido)) {
      throw conflicto(pedido.pagoEstado === "pagado" ? "Este pedido ya está pagado." : "Este pedido ya no se puede pagar. Escribinos por WhatsApp.")
    }
    // El mensaje de "no está configurado" de pagos es para la dueña; la clienta necesita otro.
    if (!(await this.pasarela.conectada())) throw conflicto("Por ahora no se puede pagar online. Escribinos por WhatsApp y coordinamos el pago.")
    const vence = venceElPago(pedido.creadoEn)
    if (vence.getTime() <= Date.now()) throw conflicto("Se venció el tiempo para pagar este pedido. Escribinos por WhatsApp.")
    return this.pasarela.crearLink({ pedidoId: pedido.id, token, lineas: lineasAPagar(pedido), vence })
  }

  /** Lo llaman el aviso de Mercado Pago y la vuelta de la clienta: puede llegar dos veces o tarde. */
  async aplicar(pedidoId: number, pago: PagoDePedido): Promise<void> {
    if (!pago.aprobado) return
    await this.uow.ejecutar(async (tx) => {
      const pedido = await this.pedidos.paraPagar(pedidoId, tx)
      if (!pedido) return
      const r = resultadoDelPago(pedido, pago)
      if (!r.aplicar) return
      await this.pedidos.marcarPagado(pedidoId, pago.id, r.estado, tx)
      // La plata entra a la caja sola (con el id del pago, así no entra dos veces).
      await this.caja.cobrar({ pedidoId, clienteId: pedido.clienteId, monto: pago.monto, pagoId: pago.id }, tx)
    })
  }

  /** Al volver de Mercado Pago (que agrega payment_id): si viene el pago, se aplica sin esperar el aviso. */
  async consultar(token: string, pagoId?: string): Promise<Pedido> {
    const pedido = await this.pedidoDelToken(token)
    if (pagoId && pedido.pagoEstado === "pendiente") {
      const pago = await this.pasarela.consultarPago(pagoId)
      // Que el pago sea de ESTE pedido: si no, alguien podría usar un pago suyo de otra cosa.
      if (pago.referencia === referenciaDePedido(pedido.id)) {
        await this.aplicar(pedido.id, pago)
        return this.pedidoDelToken(token)
      }
    }
    return pedido
  }
}
