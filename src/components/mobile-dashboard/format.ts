import { prettyBytesHelper } from '@/helper/utils'

const toBytes = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0)

export const splitSpeed = (value: number) => {
  const formatted = prettyBytesHelper(toBytes(value), { maximumFractionDigits: 1 })
  const match = /^([\d.,]+)\s*(.+)$/.exec(formatted)

  return {
    value: match?.[1] ?? '0',
    unit: `${match?.[2] ?? 'B'}/s`,
  }
}

export const compactBytes = (value: number) =>
  prettyBytesHelper(toBytes(value), { maximumFractionDigits: 1 }).replace(/\s+/g, '')

export const compactBytesShort = (value: number) =>
  prettyBytesHelper(toBytes(value), { maximumFractionDigits: 0 }).replace(/\s+/g, '')

export const formatAxisRate = (value: number) => {
  const bytes = toBytes(value)
  if (bytes < 1_000) return `${Math.round(bytes)}B`
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(bytes >= 10_000 ? 0 : 1)}K`
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(bytes >= 10_000_000 ? 0 : 1)}M`
  return `${(bytes / 1_000_000_000).toFixed(1)}G`
}
