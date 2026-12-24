'use client'

import { format } from 'date-fns'
import { Loader2, Receipt } from 'lucide-react'
import { useState } from 'react'
import { addExpense } from '@/app/logs/actions'
import { FormError, FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

const PRESETS = ['Parking', 'Toll', 'Insurance', 'PUC', 'Wash', 'Gear']

interface AddExpenseDialogProps {
    vehicleId: string
    vehicleName: string
    className?: string
}

export function AddExpenseDialog({ className, ...form }: AddExpenseDialogProps) {
    const [open, setOpen] = useState(false)

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className={className}>
                    <Receipt />
                    Expense
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add expense</DialogTitle>
                    <DialogDescription>{form.vehicleName}</DialogDescription>
                </DialogHeader>
                <ExpenseForm vehicleId={form.vehicleId} onSaved={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    )
}

/** Separate from the dialog so every opening starts with a fresh form. */
function ExpenseForm({ vehicleId, onSaved }: { vehicleId: string; onSaved: () => void }) {
    const [item, setItem] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const result = await addExpense(new FormData(event.currentTarget))
            if (result.error) setError(result.error)
            else onSaved()
        } catch {
            setError('Failed to save. Please check your connection and try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4">
            <input type="hidden" name="vehicle_id" value={vehicleId} />
            <FormField label="What for" htmlFor="expense_item">
                <Input id="expense_item" name="service_type" placeholder="Parking" value={item} onChange={(e) => setItem(e.target.value)} required />
                <div className="grid grid-cols-3 gap-2">
                    {PRESETS.map((preset) => (
                        <Button key={preset} type="button" size="sm" variant={item === preset ? 'default' : 'outline'} onClick={() => setItem(preset)}>
                            {preset}
                        </Button>
                    ))}
                </div>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
                <FormField label="Amount (₹)" htmlFor="expense_cost">
                    <Input id="expense_cost" name="cost" type="number" inputMode="decimal" min="0.01" step="0.01" required />
                </FormField>
                <FormField label="Date" htmlFor="expense_date">
                    <Input id="expense_date" name="date" type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} required />
                </FormField>
            </div>
            <FormField label="Note" htmlFor="expense_notes">
                <Input id="expense_notes" name="notes" placeholder="Optional" />
            </FormField>
            <FormError>{error}</FormError>
            <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                Save
            </Button>
        </form>
    )
}
