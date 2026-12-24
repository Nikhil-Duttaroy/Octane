import { Fuel, Receipt, Wrench } from 'lucide-react'

/** The icon and colour that tell the kinds of entries apart. */
export const LOG_STYLE = {
    FUEL: { Icon: Fuel, color: 'bg-blue-500/10 text-blue-400' },
    SERVICE: { Icon: Wrench, color: 'bg-orange-500/10 text-orange-400' },
    EXPENSE: { Icon: Receipt, color: 'bg-emerald-500/10 text-emerald-400' },
    TRIP: { Icon: Receipt, color: 'bg-emerald-500/10 text-emerald-400' },
}
