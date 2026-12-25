export type InspectionInput = Record<string, unknown> & {
  subtitles?: string
  description?: string
  media?: Record<string, unknown> & {
    durationSec?: number
    width?: number
    height?: number
    lufs?: number
    truePeakDb?: number
    hasAudio?: boolean
  }
  delivery?: {required: string[], present: string[]}
  limits?: Record<string, unknown>
}
export interface InspectionIssue {
  code: string
  message: string
  line?: number
  requiredIndex?: number
  target?: number
  actual?: number
  [field: string]: unknown
}
export interface InspectionReport {
  ok: boolean
  summary: {issueCount: number, [field: string]: unknown}
  issues: InspectionIssue[]
  truncated: boolean
  remaining: number | null
  [field: string]: unknown
}
export type ErrorCode = 'invalid_key' | 'invalid_language' | 'invalid_input' |
  'payload_too_large' | 'http_error' | 'invalid_response' | 'timeout' | 'network_error'
export class DougabakoError extends Error {
  constructor(code: ErrorCode, status?: number | null, remaining?: number | null)
  readonly code: ErrorCode
  readonly status: number | null
  readonly remaining: number | null
}
export function inspect(input: InspectionInput, options?: {language?: 'en' | 'ja'}): Promise<InspectionReport>
export interface RetimeInput {
  subtitles: string
  offsetMs: number
  durationSec?: number
}
export interface RetimeReport {
  ok: true
  subtitles: string
  summary: {format: 'srt' | 'vtt', cues: number, offsetMs: number}
  remaining: number | null
}
export function retime(input: RetimeInput, options?: {language?: 'en' | 'ja'}): Promise<RetimeReport>
