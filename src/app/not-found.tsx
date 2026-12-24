import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <Card className="max-w-md w-full">
                <CardHeader className="text-center">
                    <div className="mx-auto p-3 bg-muted rounded-full w-fit mb-4">
                        <AlertTriangle className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <CardTitle>Page Not Found</CardTitle>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                    <p className="text-muted-foreground text-sm">
                        The page you&apos;re looking for doesn&apos;t exist or has been moved.
                    </p>
                    <Button asChild>
                        <Link href="/">Go to Dashboard</Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}
