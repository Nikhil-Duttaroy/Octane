'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Wrench, Fuel } from 'lucide-react'
import { format } from 'date-fns'
import { useState } from 'react'
import { LogDetailsDialog } from './log-details-dialog'

interface HistoryListProps {
    logs: any[]
}

export function HistoryList({ logs }: HistoryListProps) {
    const [selectedLog, setSelectedLog] = useState<any>(null)

    // Sort logs by odometer just in case, though they come sorted.
    // We need to know who is "latest" (index 0).
    const isLatest = selectedLog && logs.length > 0 && selectedLog.id === logs[0].id

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>History</CardTitle>
                </CardHeader>
                <CardContent>
                    {logs.length === 0 ? (
                        <p className="text-muted-foreground text-sm text-center py-8">No logs found. Add your first fuel entry!</p>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[30px]"></TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead className="hidden md:table-cell">Odo</TableHead>
                                    <TableHead>Activity</TableHead>
                                    <TableHead className="hidden sm:table-cell">Efficiency</TableHead>
                                    <TableHead className="text-right">Cost</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map((log: any) => (
                                    <TableRow
                                        key={log.id}
                                        className="cursor-pointer hover:bg-muted/50"
                                        onClick={() => setSelectedLog(log)}
                                    >
                                        <TableCell>
                                            {log.type === 'SERVICE' ? (
                                                <div className="p-1.5 bg-orange-100 dark:bg-orange-900/30 rounded-full w-fit">
                                                    <Wrench className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                                                </div>
                                            ) : (
                                                <div className="p-1.5 bg-blue-100 dark:bg-blue-900/30 rounded-full w-fit">
                                                    <Fuel className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="font-medium text-xs sm:text-sm whitespace-nowrap">{format(new Date(log.date), 'MMM d')}</TableCell>
                                        <TableCell className="text-xs sm:text-sm hidden md:table-cell">{log.odometer_reading}</TableCell>
                                        <TableCell className="text-xs sm:text-sm">
                                            {log.type === 'SERVICE' ? (
                                                <span className="font-medium line-clamp-1">{log.service_type}</span>
                                            ) : (
                                                <div className="flex flex-col sm:block">
                                                    <span>{log.liters} L</span>
                                                    <span className="text-muted-foreground text-[10px] sm:ml-1">@ ₹{log.price_per_liter}</span>
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="hidden sm:table-cell">
                                            {log.type === 'FUEL' && log.efficiency > 0 ? (
                                                <span className="inline-flex items-center rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20 whitespace-nowrap">
                                                    {log.efficiency.toFixed(1)} km/L
                                                </span>
                                            ) : <span className="text-muted-foreground">-</span>}
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-xs sm:text-sm">
                                            {log.cost ? `₹${log.cost}` : '-'}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            <LogDetailsDialog
                log={selectedLog}
                isOpen={!!selectedLog}
                onClose={() => setSelectedLog(null)}
                isLatest={isLatest}
            />
        </>
    )
}
