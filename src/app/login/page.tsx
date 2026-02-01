'use client'

import { useSearchParams } from 'next/navigation'
import { login, signInWithGoogle } from '../auth/actions'
import { Button } from '@/components/ui/button'
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ChromeIcon, Mail } from 'lucide-react'
import { Suspense } from 'react'

function LoginForm() {
    const searchParams = useSearchParams()
    const error = searchParams.get('error')
    const message = searchParams.get('message')

    return (
        <Card className="w-full max-w-md border-border/50 bg-card/95 backdrop-blur-sm">
            <CardHeader className="space-y-1 text-center">
                <CardTitle className="text-2xl font-bold tracking-tight">
                    Welcome back
                </CardTitle>
                <CardDescription>
                    Sign in to your account to track your vehicles
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <form action={signInWithGoogle}>
                        <Button
                            variant="outline"
                            className="w-full bg-background hover:bg-muted/50 transition-colors"
                            type="submit"
                        >
                            <ChromeIcon className="mr-2 h-4 w-4" />
                            Continue with Google
                        </Button>
                    </form>
                </div>

                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border/50" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">
                            Or continue with email
                        </span>
                    </div>
                </div>

                <form className="space-y-4" action={login}>
                    <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="m@example.com"
                            required
                            className="bg-background/50"
                        />
                    </div>
                    <Button type="submit" className="w-full">
                        <Mail className="mr-2 h-4 w-4" />
                        Send Magic Link
                    </Button>
                </form>

                {(error || message) && (
                    <div
                        className={`p-3 rounded-md text-sm text-center ${error
                                ? 'bg-destructive/15 text-destructive border border-destructive/20'
                                : 'bg-primary/10 text-primary border border-primary/20'
                            }`}
                    >
                        {error || message}
                    </div>
                )}
            </CardContent>
            <CardFooter className="flex flex-col space-y-2 text-center text-xs text-muted-foreground">
                <div>
                    By clicking continue, you agree to our{' '}
                    <span className="underline hover:text-primary cursor-pointer">
                        Terms of Service
                    </span>{' '}
                    and{' '}
                    <span className="underline hover:text-primary cursor-pointer">
                        Privacy Policy
                    </span>
                    .
                </div>
            </CardFooter>
        </Card>
    )
}

export default function LoginPage() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-secondary/20 relative overflow-hidden">
            {/* Background decorations for that premium feel */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-accent/5 rounded-full blur-3xl pointer-events-none" />

            <Suspense fallback={<div>Loading...</div>}>
                <LoginForm />
            </Suspense>
        </div>
    )
}
