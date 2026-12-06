import { buildApp } from '../src/server'

let app: ReturnType<typeof buildApp> | undefined
const handler = (req: Request) => (app ??= buildApp()).fetch(req)
export const GET = handler
export const POST = handler
export const OPTIONS = handler
export const maxDuration = 120
