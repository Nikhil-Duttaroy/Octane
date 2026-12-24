'use client'

import { format, parseISO } from 'date-fns'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisTicks, type mileageTrend } from '@/lib/fuel'

const MAX_POINTS = 20

interface MileageChartProps {
    trend: ReturnType<typeof mileageTrend>
    average: number | null
}

export function MileageChart({ trend, average }: MileageChartProps) {
    const points = trend.slice(-MAX_POINTS)

    if (points.length < 2) {
        return (
            <p className="py-8 text-center text-sm text-muted-foreground">
                Your mileage trend appears here after three full tanks.
            </p>
        )
    }

    const latest = points[points.length - 1]
    const ticks = axisTicks([...points.map((p) => p.mileage), average ?? latest.mileage])

    return (
        <figure>
            <div className="h-52" role="img" aria-label={`Mileage of the last ${points.length} full tanks. Latest ${latest.mileage.toFixed(1)} km/L, average ${average?.toFixed(1)} km/L. Each value is in the history below.`}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={points} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis
                            dataKey="id"
                            tickFormatter={(id) => format(parseISO(points.find((p) => p.id === id)!.date), 'd MMM')}
                            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                            tickLine={false}
                            axisLine={{ stroke: 'var(--border)' }}
                            tickMargin={8}
                            minTickGap={28}
                            interval="preserveStartEnd"
                        />
                        <YAxis
                            domain={[ticks[0], ticks[ticks.length - 1]]}
                            ticks={ticks}
                            interval={0}
                            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                            tickLine={false}
                            axisLine={false}
                            width={32}
                        />
                        {average !== null && (
                            <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" />
                        )}
                        <Tooltip
                            cursor={{ stroke: 'var(--muted-foreground)', strokeWidth: 1 }}
                            content={({ active, payload }) => {
                                const point = active && (payload?.[0]?.payload as (typeof points)[number] | undefined)
                                if (!point) return null
                                return (
                                    <div className="rounded-md border bg-popover px-3 py-2 shadow-lg">
                                        <p className="font-semibold">{point.mileage.toFixed(1)} km/L</p>
                                        <p className="text-xs text-muted-foreground">{format(parseISO(point.date), 'd MMM yyyy')}</p>
                                    </div>
                                )
                            }}
                        />
                        <Line
                            dataKey="mileage"
                            type="linear"
                            stroke="var(--chart-1)"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'var(--card)', strokeWidth: 2 }}
                            activeDot={{ r: 6, fill: 'var(--chart-1)', stroke: 'var(--card)', strokeWidth: 2 }}
                            isAnimationActive={false}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <figcaption className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <span aria-hidden className="w-5 border-t-[1.5px] border-dashed border-muted-foreground" />
                Average {average?.toFixed(1)} km/L
            </figcaption>
        </figure>
    )
}
