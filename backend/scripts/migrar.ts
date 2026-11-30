// Corre las migraciones de database/migrations que falten, en orden, y anota cada una en `migraciones`.
// Uso: npm run migrar -w @dp/backend
// Base armada a mano (antes de este script): npm run migrar -w @dp/backend -- --ya-aplicadas-hasta 17
// Usa MIGRACIONES_USER / MIGRACIONES_PASSWORD (un usuario que pueda crear y alterar tablas, como dp_dev);
// si faltan, DB_USER / DB_PASSWORD.
import { readdir, readFile } from "node:fs/promises"
import dotenv from "dotenv"
import mysql from "mysql2/promise"

dotenv.config({ path: [".env.local", ".env"], quiet: true })

const CARPETA = new URL("../../database/migrations/", import.meta.url)

const argumento = process.argv.indexOf("--ya-aplicadas-hasta")
const yaAplicadasHasta = argumento > 0 ? Number(process.argv[argumento + 1]) : 0
if (argumento > 0 && !Number.isInteger(yaAplicadasHasta)) {
  console.error("Uso: npm run migrar -- --ya-aplicadas-hasta <número de la última migración ya aplicada>")
  process.exit(1)
}

const archivos = (await readdir(CARPETA))
  .map((archivo) => ({ archivo, version: Number(/^V(\d+)_.+\.sql$/.exec(archivo)?.[1]) }))
  .filter((m) => m.version > 0)
  .sort((a, b) => a.version - b.version)

const conexion = await mysql.createConnection({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.MIGRACIONES_USER ?? process.env.DB_USER,
  password: process.env.MIGRACIONES_PASSWORD ?? process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? "dp_belleza",
  // Cada archivo trae varias sentencias.
  multipleStatements: true,
})

try {
  await conexion.query(
    `CREATE TABLE IF NOT EXISTS migraciones (
       version     INT UNSIGNED PRIMARY KEY,
       archivo     VARCHAR(255) NOT NULL,
       aplicada_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  )
  const [filas] = await conexion.query<mysql.RowDataPacket[]>("SELECT version FROM migraciones")
  const aplicadas = new Set(filas.map((f) => Number(f.version)))

  let corridas = 0
  for (const { archivo, version } of archivos) {
    if (aplicadas.has(version)) continue
    if (version <= yaAplicadasHasta) {
      await conexion.query("INSERT INTO migraciones (version, archivo) VALUES (?, ?)", [version, archivo])
      console.log(`✓ ${archivo} (ya estaba aplicada)`)
      continue
    }
    // MySQL no deshace cambios de estructura: si una falla a la mitad, se corta acá y no se anota.
    await conexion.query(await readFile(new URL(archivo, CARPETA), "utf8"))
    await conexion.query("INSERT INTO migraciones (version, archivo) VALUES (?, ?)", [version, archivo])
    console.log(`→ ${archivo}`)
    corridas++
  }
  console.log(corridas ? `Listo: ${corridas} migración(es) aplicada(s).` : "La base ya estaba al día.")
} catch (err) {
  console.error("Falló una migración:", err instanceof Error ? err.message : err)
  process.exitCode = 1
} finally {
  await conexion.end()
}
