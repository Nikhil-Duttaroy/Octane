// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { removeSubscription, saveSubscription, sendTestNotification } from '@/app/notifications/actions'
import { UserMenu } from '@/components/user-menu'

vi.mock('@/app/notifications/actions', () => ({ saveSubscription: vi.fn(), removeSubscription: vi.fn(), sendTestNotification: vi.fn() }))

beforeAll(() => {
    globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
    Element.prototype.hasPointerCapture = () => false
    Element.prototype.scrollIntoView = () => {}
})

const device = { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } }
const unsubscribe = vi.fn(async () => true)
let subscribed: boolean

/** A browser that supports push, answering the permission question with `answer`. */
function browser(answer: NotificationPermission, current: NotificationPermission = 'default') {
    const subscription = { endpoint: device.endpoint, toJSON: () => device, unsubscribe }
    const registration = {
        pushManager: {
            getSubscription: async () => (subscribed ? subscription : null),
            subscribe: async () => {
                subscribed = true
                return subscription
            },
        },
    }
    vi.stubGlobal('PushManager', class {})
    vi.stubGlobal('Notification', { permission: current, requestPermission: async () => answer })
    Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: { register: async () => registration, getRegistration: async () => registration, ready: Promise.resolve(registration) },
    })
}

beforeEach(() => {
    subscribed = false
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'public'
    unsubscribe.mockClear()
    for (const action of [saveSubscription, removeSubscription, sendTestNotification]) vi.mocked(action).mockReset().mockResolvedValue({ success: true })
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'serviceWorker')
})

const user = userEvent.setup()
const click = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }))
async function openSettings() {
    render(<UserMenu email="rider@example.com" />)
    await click('Account')
    await user.click(await screen.findByRole('menuitem', { name: /notifications/i }))
}

test('turning them on saves this device and offers a test', async () => {
    browser('granted')
    await openSettings()
    await click(/turn on/i)
    await click(/send a test/i)
    expect(saveSubscription).toHaveBeenCalledWith(device)
    expect(sendTestNotification).toHaveBeenCalledWith(device)
    expect(await screen.findByText(/test sent/i)).toBeTruthy()
})

test('if saving fails they stay off and it says why', async () => {
    vi.mocked(saveSubscription).mockResolvedValue({ error: 'Failed to turn on notifications' })
    browser('granted')
    await openSettings()
    await click(/turn on/i)
    expect(await screen.findByText('Failed to turn on notifications')).toBeTruthy()
    expect(unsubscribe).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /turn on/i })).toBeTruthy()
})

test('refusing the permission explains how to undo that', async () => {
    browser('denied')
    await openSettings()
    await click(/turn on/i)
    expect(await screen.findByText(/blocked/i)).toBeTruthy()
    expect(saveSubscription).not.toHaveBeenCalled()
})

test('they can be turned off again', async () => {
    subscribed = true
    browser('granted', 'granted')
    await openSettings()
    await click(/turn off/i)
    expect(removeSubscription).toHaveBeenCalledWith(device.endpoint)
    expect(unsubscribe).toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: /turn on/i })).toBeTruthy()
})

test('an iPhone that has not installed the app is told to add it to the Home Screen', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')
    await openSettings()
    expect(await screen.findByText(/add to home screen/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /turn on/i })).toBeNull()
})

test('a browser without notifications says so', async () => {
    await openSettings()
    expect(await screen.findByText(/doesn't support/i)).toBeTruthy()
})

test('closing the permission question without answering says what to do', async () => {
    browser('default')
    await openSettings()
    await click(/turn on/i)
    expect(await screen.findByText(/choose allow/i)).toBeTruthy()
    expect(saveSubscription).not.toHaveBeenCalled()
})

test('opening the settings saves the device again, in case the server lost it', async () => {
    subscribed = true
    browser('granted', 'granted')
    await openSettings()
    expect(await screen.findByRole('button', { name: /turn off/i })).toBeTruthy()
    expect(saveSubscription).toHaveBeenCalledWith(device)
})

test('a device that cannot be saved is not shown as on', async () => {
    vi.mocked(saveSubscription).mockResolvedValue({ error: 'Failed to turn on notifications' })
    subscribed = true
    browser('granted', 'granted')
    await openSettings()
    expect(await screen.findByRole('button', { name: /turn on/i })).toBeTruthy()
})

test('a push service that never answers is reported instead of loading forever', async () => {
    browser('granted')
    const registration = await navigator.serviceWorker.ready
    registration.pushManager.subscribe = () => new Promise(() => {})
    await openSettings()
    const button = await screen.findByRole('button', { name: /turn on/i })
    vi.useFakeTimers()
    fireEvent.click(button)
    await act(() => vi.advanceTimersByTimeAsync(31_000))
    vi.useRealTimers()
    expect(screen.getByText(/isn't answering/i)).toBeTruthy()
    expect((screen.getByRole('button', { name: /turn on/i }) as HTMLButtonElement).disabled).toBe(false)
})
