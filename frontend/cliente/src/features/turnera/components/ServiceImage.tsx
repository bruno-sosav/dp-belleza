import type { Service } from "@dp/shared/types/servicio.types"

type Props = {
  service: Service
  className: string
  loading?: "lazy" | "eager"
}

/**
 * Qué altura de la foto mostrar cuando el recorte la achica (la tarjeta es apaisada y las
 * fotos verticales). Por defecto el centro; estas tienen el tratamiento más abajo.
 */
const FOCO: Record<string, string> = {
  "/fotos/servicios/limpieza-glow.jpg": "50% 80%",
  "/fotos/servicios/dermapen.jpg": "50% 95%",
  "/fotos/servicios/peeling-corporal.jpg": "50% 90%",
  "/fotos/servicios/depilacion-soprano.jpg": "50% 90%",
  "/fotos/servicios/masaje-descontracturante.jpg": "50% 70%",
}

/** Foto del servicio o, si no tiene, un bloque con la inicial del mismo tamaño. */
export default function ServiceImage({ service, className, loading }: Props) {
  if (service.image) {
    return (
      <img
        src={service.image}
        alt={service.name}
        loading={loading}
        className={`${className} object-cover`}
        style={{ objectPosition: FOCO[service.image] ?? "50% 50%" }}
      />
    )
  }
  return (
    <div
      role="img"
      aria-label={service.name}
      className={`${className} flex items-center justify-center bg-cream-dark font-display text-4xl text-leaf/60`}
    >
      {service.name.charAt(0)}
    </div>
  )
}
