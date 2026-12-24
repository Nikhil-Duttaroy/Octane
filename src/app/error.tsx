'use client'

import { startTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface ErrorBoundaryProps {
    error: Error & { digest?: string }
    reset: () => void
}

export default function Error({ error, reset }: ErrorBoundaryProps) {
    const router = useRouter()

    // reset() alone re-renders the same failed result; refresh() fetches the data again.
    const retry = () => {
        startTransition(() => {
            router.refresh()
            reset()
        })
    }

    useEffect(() => {
        // Log to error reporting service
        console.error('Application Error:', error)
    }, [error])

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <Card className="max-w-md w-full">
                <CardHeader className="text-center">
                    <div className="mx-auto p-3 bg-destructive/10 rounded-full w-fit mb-4">
                        <AlertTriangle className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle>Something went wrong</CardTitle>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                    <p className="text-muted-foreground text-sm">
                        This page couldn&apos;t be loaded. If the database is briefly unreachable, trying again in a moment usually helps.
                    </p>
                    {error.message && (
                        <p className="text-xs text-muted-foreground bg-muted p-2 rounded font-mono">
                            {error.message}
                        </p>
                    )}
                    <Button onClick={retry} className="gap-2">
                        <RefreshCw className="h-4 w-4" />
                        Try Again
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}
