'use client'

import { LogOut } from 'lucide-react'
import { useRef } from 'react'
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

    return (
        <>
            {/* Outside the menu, because the menu's contents are removed as soon as it closes */}
            <form ref={signOutForm} action="/auth/signout" method="post" hidden />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="rounded-full uppercase" aria-label="Account">
                        {email.charAt(0) || '?'}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="py-2.5 sm:py-1.5" onSelect={() => signOutForm.current?.requestSubmit()}>
                        <LogOut />
                        Sign out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    )
}
