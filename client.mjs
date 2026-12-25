/** Server-side SDK for the hosted inspection API. Keep out of browser bundles. */
import { env } from 'node:process'

const api = 'https://dougabako.com/api/v1/'
const byteLimit = 128 * 1024

export class DougabakoError extends Error {
  constructor(code, status = null, remaining = null) {
    super(status === null ? code : code + ' (HTTP ' + status + ')')
    this.name = 'DougabakoError'
    this.code = code
    this.status = status
    this.remaining = remaining
  }
}

function encode(input) {
  let body
  try {
    body = JSON.stringify(input, (_key, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError()
      return value
    })
  } catch {
    throw new DougabakoError('invalid_input')
  }
  if (!body || !body.startsWith('{') || body === '{}') throw new DougabakoError('invalid_input')
  if (Buffer.byteLength(body) > byteLimit) throw new DougabakoError('payload_too_large')
  return body
}

/** Call once. A report with ok=false is a successful check with findings. */
export function inspect(input, options = {}) {
  return post('inspect', input, options, data =>
    typeof data?.ok === 'boolean' && Array.isArray(data.issues) &&
    Number.isSafeInteger(data.summary?.issueCount) && data.summary.issueCount >= 0 &&
    typeof data.truncated === 'boolean')
}

/** Return shifted SRT/WebVTT text. Positive offsets move captions later. */
export function retime(input, options = {}) {
  return post('retime', input, options, data =>
    data?.ok === true && typeof data.subtitles === 'string' &&
    ['srt', 'vtt'].includes(data.summary?.format) &&
    Number.isSafeInteger(data.summary.cues) && data.summary.cues > 0 &&
    Number.isSafeInteger(data.summary.offsetMs))
}

async function post(operation, input, options, valid) {
  const key = env.DOUGABAKO_KEY
  if (!key || !/^dgb_[a-f0-9]{64}$/.test(key)) throw new DougabakoError('invalid_key')
  const language = options?.language === undefined ? 'en' : options.language
  if (!['ja', 'en'].includes(language)) throw new DougabakoError('invalid_language')
  const body = encode(input)
  const signal = AbortSignal.timeout(15000)
  let status = null
  let remaining = null
  try {
    const response = await fetch(api + operation, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': language,
        'X-Dougabako-Key': key,
      },
      redirect: 'manual', credentials: 'omit', cache: 'no-store', body, signal,
    })
    status = response.status
    const count = response.headers.get('X-Inspection-Remaining')
    if (/^\d{1,9}$/.test(count ?? '')) remaining = Number(count)
    if (status !== 200) {
      await response.body?.cancel().catch(() => {})
      throw new DougabakoError('http_error', status, remaining)
    }
    const data = await response.json()
    if (!valid(data)) {
      throw new DougabakoError('invalid_response', status, remaining)
    }
    return { ...data, remaining }
  } catch (error) {
    if (error instanceof DougabakoError) throw error
    // Never relay raw HTTP bodies, authorization headers or nested transport errors.
    const code = signal.aborted || error?.name === 'TimeoutError'
      ? 'timeout' : error instanceof SyntaxError ? 'invalid_response' : 'network_error'
    throw new DougabakoError(code, status, remaining)
  }
}
