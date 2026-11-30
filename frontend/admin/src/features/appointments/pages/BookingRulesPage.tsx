import PageHeader from "../../../shared/components/PageHeader"
import TurnosTabs from "../components/TurnosTabs"
import IntervaloTurnos from "../components/IntervaloTurnos"
import CancelacionWeb from "../components/CancelacionWeb"
import AnticipacionReserva from "../components/AnticipacionReserva"

/** Turnos → Reglas: cómo se reserva desde la web y hasta cuándo se puede cancelar. */
export default function BookingRulesPage() {
  return (
    <div>
      <PageHeader title="Turnos" description="Cómo reservan las clientas desde la web y hasta cuándo pueden cancelar." withPeriod={false} action={<TurnosTabs />} />
      <div className="space-y-6">
        <AnticipacionReserva />
        <IntervaloTurnos />
        <CancelacionWeb />
      </div>
    </div>
  )
}
