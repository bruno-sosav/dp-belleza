import { ADMIN_EMAIL, ADMIN_PASSWORD, PANEL, expect, limpiar, test } from "./base"

const API = "http://localhost:3000"

// Una clienta paga un turno en partes: una con efectivo y el resto con débito.
test.describe.serial("Cobro con dos medios de pago", () => {
  test.beforeAll(limpiar)
  test.afterAll(limpiar)

  test("la dueña cobra un turno sin cobrar repartido en efectivo y débito", async ({ page, request }) => {
    const login = await request.post(`${API}/api/auth/login`, { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } })
    const headers = { Authorization: `Bearer ${(await login.json()).token}` }
    const servicio = ((await (await request.get(`${API}/api/turnos/servicios`)).json()) as { id: number; price: number }[])[0]
    const clienta = await request.post(`${API}/api/admin/clientes`, { headers, data: { nombre: "Cobro E2E", telefono: "223 555-9802" } })
    // Hoy a las 00:00 ya pasó: entra como completado y sin cobrar. "Hoy" en el local: el CI corre en UTC,
    // y de noche en Argentina allá ya es mañana.
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())
    const turno = await request.post(`${API}/api/admin/turnos`, {
      headers,
      data: { clienteId: (await clienta.json()).id, servicioId: servicio.id, fecha, hora: "00:00", fueraDeHorario: true },
    })
    expect(turno.status()).toBe(201)

    await page.goto(PANEL)
    await page.getByLabel("Email").fill(ADMIN_EMAIL)
    await page.getByLabel("Contraseña").fill(ADMIN_PASSWORD)
    await page.getByRole("button", { name: "Entrar" }).click()
    await expect(page.getByText("Sesión de")).toBeVisible()
    await page.goto(`${PANEL}/finanzas`)

    const fila = page.getByRole("listitem").filter({ hasText: "Cobro E2E" })
    await fila.getByRole("button", { name: "Cobrar" }).click()

    const efectivo = Math.floor(servicio.price / 2)
    await page.getByLabel("¿Cuánto cobraste?").fill(String(efectivo))
    await page.getByRole("button", { name: "Efectivo", exact: true }).click()
    await page.getByRole("button", { name: "+ Pagó con otro medio también" }).click()
    // La segunda línea viene con lo que falta.
    await expect(page.locator("#cobro-monto-1")).toHaveValue(String(servicio.price - efectivo))
    await page.getByRole("button", { name: "Débito", exact: true }).nth(1).click()

    const cobros: string[] = []
    page.on("request", (r) => {
      // Los dos pagos van juntos en un solo pedido: se guardan todos o ninguno.
      if (r.url().endsWith("/api/admin/cobros") && r.method() === "POST") cobros.push(...(r.postDataJSON() as { medio: string }[]).map((c) => c.medio))
    })
    await page.getByRole("button", { name: "Guardar cobro" }).click()
    // Ya no queda nada por cobrar y en "Lo que entró" el turno es una tarjeta con sus dos pagos.
    await expect(fila.getByRole("button", { name: "Cobrar" })).toHaveCount(0)
    await expect(fila.getByText("en 2 pagos")).toBeVisible()
    await fila.screenshot({ path: "reportes/cobro-agrupado.png" })
    expect(cobros.sort()).toEqual(["debito", "efectivo"])
  })
})
