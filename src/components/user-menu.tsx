'use client'

import { Bell, LogOut } from 'lucide-react'
import { useRef, useState } from 'react'
import { NotificationsDialog } from '@/components/notifications-dialog'
import { Button } from '@/components/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function UserMenu({ email }: { email: string }) {
    const signOutForm = useRef<HTMLFormElement>(null)
    const [showNotifications, setShowNotifications] = useState(false)

    return (
        <>
            {/* These are outside the menu, because its contents are removed as soon as it closes */}
            <form ref={signOutForm} action="/auth/signout" method="post" hidden />
            <NotificationsDialog open={showNotifications} onOpenChange={setShowNotifications} />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="rounded-full uppercase" aria-label="Account">
                        {email.charAt(0) || '?'}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="py-2.5 sm:py-1.5" onSelect={() => setShowNotifications(true)}>
                        <Bell />
                        Notifications
                    </DropdownMenuItem>
                    <DropdownMenuItem className="py-2.5 sm:py-1.5" onSelect={() => signOutForm.current?.requestSubmit()}>
                        <LogOut />
                        Sign out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    )
}
