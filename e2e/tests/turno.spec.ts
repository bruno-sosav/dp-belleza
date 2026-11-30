import { ADMIN_EMAIL, ADMIN_PASSWORD, CLIENTA, PANEL, WEB, expect, limpiar, test } from "./base"

// La vida de un turno de punta a punta: la clienta reserva en la web, la dueña la ve
// en el panel y la clienta lo encuentra con su DNI en "Mi turno".
test.describe.serial("Turno de punta a punta", () => {
  test.beforeAll(limpiar)
  test.afterAll(limpiar)

  test("una clienta reserva un turno desde la web", async ({ page }) => {
    await page.goto(`${WEB}/servicios`)
    // El "Reservar" de una tarjeta de servicio, no el del navbar (que va a /servicios).
    await page.locator('main a[href^="/reservar/"]').first().click()
    await expect(page.getByRole("heading", { name: "Reservar turno" })).toBeVisible()

    // DNI nuevo: pide registrarse.
    await page.getByLabel("DNI").fill(CLIENTA.dni)
    await page.getByRole("button", { name: "Continuar" }).click()
    await page.getByLabel("Nombre y apellido").fill(CLIENTA.nombre)
    await page.getByLabel("Teléfono").fill(CLIENTA.telefono)
    await page.getByRole("button", { name: "Continuar" }).click()
    // El pago se elige siempre, aunque el local no cobre seña.
    await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled()
    await page.getByRole("radio", { name: /Efectivo/ }).check()
    await page.getByRole("button", { name: "Continuar" }).click()

    // Primer día con horarios libres desde dentro de 3 días: así el turno se puede
    // cancelar desde la web después (la regla por defecto es hasta 24 hs antes).
    const desde = new Date()
    desde.setDate(desde.getDate() + 3)
    const mesesHasta = (desde.getMonth() - new Date().getMonth() + 12) % 12
    for (let i = 0; i < mesesHasta; i++) await page.getByRole("button", { name: "Mes siguiente" }).click()

    const calendario = page.locator("section", { has: page.getByRole("heading", { name: "1. Elegí el día" }) })
    const horarios = page.locator("section", { has: page.getByRole("heading", { name: "2. Elegí el horario" }) })
    const horarioLibre = horarios.getByRole("button", { name: /^\d{2}:\d{2}$/ }).and(page.locator(":enabled"))
    let elegido = false
    for (let mes = 0; mes < 3 && !elegido; mes++) {
      const dias = calendario.getByRole("button", { name: /^\d{1,2}$/ }).and(page.locator(":enabled"))
      for (let i = 0; i < (await dias.count()) && !elegido; i++) {
        if (mes === 0 && Number(await dias.nth(i).textContent()) < desde.getDate()) continue
        await dias.nth(i).click()
        await expect(horarios.getByText(/Buscando horarios/)).toHaveCount(0)
        if (await horarioLibre.count()) {
          await horarioLibre.first().click()
          elegido = true
        }
      }
      if (!elegido) await page.getByRole("button", { name: "Mes siguiente" }).click()
    }
    expect(elegido, "ningún día de los próximos 3 meses tiene horarios libres").toBe(true)

    await page.getByRole("button", { name: "Continuar" }).click()
    const reserva = page.waitForResponse((r) => r.url().endsWith("/api/turnos") && r.request().method() === "POST")
    await page.getByRole("button", { name: "Confirmar turno" }).click()
    // 201 Created: el turno quedó guardado en la base.
    expect((await reserva).status()).toBe(201)

    await expect(page.getByRole("heading", { name: "¡Turno reservado!" })).toBeVisible()
  })

  test("la dueña ve a la clienta y su turno en el panel", async ({ page }) => {
    await page.goto(PANEL)
    await page.getByLabel("Email").fill(ADMIN_EMAIL)
    await page.getByLabel("Contraseña").fill(ADMIN_PASSWORD)
    await page.getByRole("button", { name: "Entrar" }).click()
    await expect(page.getByText("Sesión de")).toBeVisible()

    await page.getByRole("link", { name: "Clientas" }).click()
    await page.getByPlaceholder(/Buscar por nombre/).fill("E2E")
    await page.getByRole("link", { name: new RegExp(CLIENTA.nombre) }).first().click()

    await expect(page.getByRole("heading", { name: CLIENTA.nombre })).toBeVisible()
    await expect(page.getByText("Próximo turno")).toBeVisible()
    // El DNI con el que reservó en la web.
    await expect(page.getByText("DNI 99.559.801")).toBeVisible()
  })

  test("la clienta ve su turno en Mi turno con el DNI y puede pedir cancelarlo por WhatsApp", async ({ page }) => {
    await page.goto(`${WEB}/mi-turno`)
    await page.getByLabel("DNI").fill(CLIENTA.dni)
    await page.getByRole("button", { name: "Ver mis turnos" }).click()

    await expect(page.getByRole("heading", { name: /^¡Hola,/ })).toBeVisible()
    // Un turno, con su botón para pedir la cancelación.
    const whatsapp = page.getByRole("link", { name: "Cancelar o cambiar por WhatsApp" })
    await expect(whatsapp).toHaveCount(1)
    await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\//)
  })
})
