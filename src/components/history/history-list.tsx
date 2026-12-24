'use client'

import { format, parseISO } from 'date-fns'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMoney, formatNumber } from '@/lib/format'
import { groupByMonth } from '@/lib/fuel'
import type { LogWithEfficiency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LogDetailsDialog } from './log-details-dialog'
import { LOG_STYLE } from './log-style'

export function HistoryList({ vehicleId, logs }: { vehicleId: string; logs: LogWithEfficiency[] }) {
    const [selectedLog, setSelectedLog] = useState<LogWithEfficiency | null>(null)

    return (
        <>
            <Card className="gap-4 py-5">
                <CardHeader className="flex items-center justify-between px-5">
                    <CardTitle>History</CardTitle>
                    {logs.length > 0 && (
                        <Button asChild variant="outline" size="sm">
                            <a href={`/vehicles/${vehicleId}/export`} download>
                                <Download />
                                Export
                            </a>
                        </Button>
                    )}
                </CardHeader>
                <CardContent className="space-y-6 px-5">
                    {logs.length === 0 && (
                        <p className="py-8 text-center text-sm text-muted-foreground">Nothing logged yet. Add your first fill-up!</p>
                    )}
                    {groupByMonth(logs).map(({ month, logs, total }) => (
                        <section key={month}>
                            <div className="flex items-baseline justify-between border-b pb-2 text-sm text-muted-foreground">
                                <h3>{format(parseISO(`${month}-01`), 'MMMM yyyy')}</h3>
                                <span>{formatMoney(total)}</span>
                            </div>
                            <ul className="divide-y">
                                {logs.map((log) => (
                                    <li key={log.id}>
                                        <LogRow log={log} onClick={() => setSelectedLog(log)} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </CardContent>
            </Card>

            {/* Mounted per log, so edit mode and errors never carry over to the next one */}
            {selectedLog && (
                <LogDetailsDialog key={selectedLog.id} log={selectedLog} onClose={() => setSelectedLog(null)} />
            )}
        </>
    )
}

function LogRow({ log, onClick }: { log: LogWithEfficiency; onClick: () => void }) {
    const isFuel = log.type === 'FUEL'
    const { Icon, color } = LOG_STYLE[log.type]

    return (
        <button type="button" onClick={onClick} className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-md px-2 py-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <span className={cn('rounded-full p-2', color)}>
                <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                    {isFuel ? (
                        <>
                            <span>{`${formatNumber(log.liters ?? 0)} L`}</span>
                            <span className="text-sm font-normal text-muted-foreground"> at {formatMoney(log.price_per_liter ?? 0)}</span>
                        </>
                    ) : (
                        log.service_type
                    )}
                </span>
                <span className="block text-xs text-muted-foreground">
                    {format(parseISO(log.date), 'd MMM')}
                    {log.odometer_reading !== null && ` · ${formatNumber(log.odometer_reading)} km`}
                </span>
            </span>
            <span className="text-right">
                <span className="block font-medium">{formatMoney(log.cost ?? 0)}</span>
                {isFuel && (log.efficiency !== null || !log.is_full_tank) && (
                    <span className="block text-xs text-muted-foreground">
                        {log.efficiency !== null ? `${log.efficiency.toFixed(1)} km/L` : 'Partial'}
                    </span>
                )}
            </span>
        </button>
    )
}
