import { createECDH, randomBytes } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { generateVAPIDKeys } from 'web-push'
import { sendPush } from '@/lib/push'

// Uses the real library, up to the point where it opens a connection.
const device = () => {
    const keys = createECDH('prime256v1')
    return { endpoint: 'https://127.0.0.1:1/device', p256dh: keys.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') }
}
const payload = { title: 'CB350RS', body: 'PUC due tomorrow', url: '/', tag: 'test' }

beforeEach(() => {
    const { publicKey, privateKey } = generateVAPIDKeys()
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = publicKey
    process.env.VAPID_PRIVATE_KEY = privateKey
})

test('a push service that cannot be reached is an error, not a device that is gone', async () => {
    await expect(sendPush(device(), payload)).rejects.toMatchObject({ code: 'ECONNREFUSED' })
})

test('missing keys are named in the error', async () => {
    delete process.env.VAPID_PRIVATE_KEY
    await expect(sendPush(device(), payload)).rejects.toThrow(/VAPID_PRIVATE_KEY/)
})
