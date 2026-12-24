import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface FormFieldProps {
    label: string
    htmlFor: string
    hint?: ReactNode
    className?: string
    children: ReactNode
}

export function FormField({ label, htmlFor, hint, className, children }: FormFieldProps) {
    return (
        <div className={cn('grid content-start gap-2', className)}>
            <Label htmlFor={htmlFor}>{label}</Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    )
}

export function FormError({ children }: { children: string | null }) {
    if (!children) return null
    return <p role="alert" className="text-sm text-destructive">{children}</p>
}
