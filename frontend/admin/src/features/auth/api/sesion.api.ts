/** POST /api/auth/login. No usa api.ts porque es el único pedido sin token. */
import { guardarSesion } from "../../../shared/lib/sesion"
import type { Usuario } from "../../../shared/lib/sesion"
import { API_URL } from "../../../shared/lib/api"

/** Devuelve el usuario o lanza con el mensaje del servidor, para mostrarlo tal cual. */
export async function iniciarSesion(email: string, password: string): Promise<Usuario> {
  let respuesta: Response
  try {
    respuesta = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  } catch {
    throw new Error("No se pudo conectar con el servidor. ¿Está corriendo la API?")
  }

  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new Error((datos?.error as string) ?? "No se pudo iniciar sesión.")
  }

  const { token, usuario } = datos as { token: string; usuario: Usuario }
  guardarSesion(token, usuario)
  return usuario
}
