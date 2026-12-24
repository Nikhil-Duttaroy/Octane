import { cn } from '@/lib/utils'

function Skeleton({ className }: { className?: string }) {
    return <div className={cn('animate-pulse rounded-md bg-muted', className)} />
}

function CardSkeleton({ className }: { className?: string }) {
    return <div className={cn('animate-pulse rounded-xl border bg-card', className)} />
}

export function DashboardSkeleton() {
    return (
        <div className="mx-auto min-h-screen max-w-4xl space-y-6 p-4 sm:space-y-8 sm:p-8">
            <div className="flex items-center justify-between">
                <Skeleton className="h-9 w-28" />
                <Skeleton className="size-11 rounded-full sm:size-9" />
            </div>
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-6 w-32" />
                    <Skeleton className="h-11 w-32 sm:h-9" />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    <CardSkeleton className="h-64" />
                    <CardSkeleton className="h-64" />
                </div>
            </div>
        </div>
    )
}

export function VehicleDetailsSkeleton() {
    return (
        <div className="mx-auto min-h-screen max-w-5xl space-y-4 p-4 sm:space-y-6 sm:p-8">
            <Skeleton className="h-5 w-20" />
            <div className="flex items-center gap-3">
                <Skeleton className="size-13 rounded-full" />
                <div className="space-y-2">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-4 w-28" />
                </div>
            </div>
            <Skeleton className="h-12 w-full sm:hidden" />
            <CardSkeleton className="h-40 sm:h-24" />
            <div className="grid items-start gap-4 md:grid-cols-3 md:gap-6">
                <CardSkeleton className="h-80 md:col-span-2" />
                <CardSkeleton className="h-64 md:row-span-2" />
                <CardSkeleton className="h-96 md:col-span-2" />
            </div>
        </div>
    )
}
