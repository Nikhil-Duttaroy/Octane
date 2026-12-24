import { CloudOff } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RetryButton } from './retry-button'

/** Shown by the proxy in place of any page while Supabase can't be reached. */
export default function Unavailable() {
    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <Card className="max-w-md w-full">
                <CardHeader className="text-center">
                    <div className="mx-auto p-3 bg-muted rounded-full w-fit mb-4">
                        <CloudOff className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <CardTitle>Can&apos;t reach your data right now</CardTitle>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                    <p className="text-muted-foreground text-sm">
                        The database isn&apos;t answering. If Octane hasn&apos;t been used for a week, Supabase has
                        probably paused it: open the Supabase dashboard and restore the project.
                    </p>
                    <RetryButton />
                </CardContent>
            </Card>
        </div>
    )
}
