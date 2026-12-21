import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const requireStringArray = (fixture, key) => {
  if (fixture[key] === undefined) return

  if (
    !Array.isArray(fixture[key]) ||
    fixture[key].some((item) => typeof item !== 'string' || !item.trim())
  ) {
    throw new Error(`fixture.${key} 必须是非空字符串数组`)
  }
}

const requireObject = (value, label) => {
  if (!isObject(value)) throw new Error(`${label} 必须是对象`)
}

const requireNonNegativeInteger = (value, label) => {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} 必须是非负整数`)
  }
}

const requirePositiveInteger = (value, label) => {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} 必须是正整数`)
  }
}

const requireOptionalString = (object, key, label) => {
  if (object[key] !== undefined && (typeof object[key] !== 'string' || !object[key].trim())) {
    throw new Error(`${label}.${key} 必须是非空字符串`)
  }
}

export const validateClashFixture = (fixture) => {
  requireObject(fixture, 'Clash fixture')
  requireStringArray(fixture, 'nodeNames')
  requireStringArray(fixture, 'strategyGroups')
  requireStringArray(fixture, 'nodeGroups')
  requireStringArray(fixture, 'groupTypes')

  if (fixture.counts !== undefined) {
    requireObject(fixture.counts, 'fixture.counts')
    if (fixture.counts.connections !== undefined) {
      requireNonNegativeInteger(fixture.counts.connections, 'fixture.counts.connections')
    }
    if (fixture.counts.providers !== undefined) {
      requirePositiveInteger(fixture.counts.providers, 'fixture.counts.providers')
    }
    if (fixture.counts.logs !== undefined) {
      requireNonNegativeInteger(fixture.counts.logs, 'fixture.counts.logs')
    }
  }

  if (fixture.nodeRegions !== undefined) {
    if (!Array.isArray(fixture.nodeRegions) || !fixture.nodeRegions.length) {
      throw new Error('fixture.nodeRegions 必须是非空数组')
    }

    fixture.nodeRegions.forEach((region, index) => {
      const label = `fixture.nodeRegions[${index}]`
      requireObject(region, label)
      requireOptionalString(region, 'label', label)
      if (typeof region.label !== 'string' || !region.label.trim()) {
        throw new Error(`${label}.label 必须是非空字符串`)
      }
      requirePositiveInteger(region.count, `${label}.count`)
      if (region.flag !== undefined && typeof region.flag !== 'string') {
        throw new Error(`${label}.flag 必须是字符串`)
      }
    })
  }

  if (fixture.nodeGroupRegions !== undefined) {
    requireObject(fixture.nodeGroupRegions, 'fixture.nodeGroupRegions')
    for (const [group, region] of Object.entries(fixture.nodeGroupRegions)) {
      if (!group.trim() || typeof region !== 'string' || !region.trim()) {
        throw new Error('fixture.nodeGroupRegions 的组名和地区名都必须是非空字符串')
      }
    }
  }

  if (fixture.connectionProfiles !== undefined) {
    if (!Array.isArray(fixture.connectionProfiles) || !fixture.connectionProfiles.length) {
      throw new Error('fixture.connectionProfiles 必须是非空数组')
    }

    fixture.connectionProfiles.forEach((profile, index) => {
      const label = `fixture.connectionProfiles[${index}]`
      requireObject(profile, label)
      for (const key of [
        'host',
        'strategyGroup',
        'nodeGroup',
        'nodeRegion',
        'network',
        'type',
        'process',
        'sourceIP',
        'destinationIP',
        'rule',
        'rulePayload',
      ]) {
        requireOptionalString(profile, key, label)
      }
      for (const key of ['sourcePort', 'destinationPort']) {
        if (profile[key] !== undefined) {
          requirePositiveInteger(profile[key], `${label}.${key}`)
        }
      }
      for (const key of ['upload', 'download']) {
        if (profile[key] !== undefined) {
          requireNonNegativeInteger(profile[key], `${label}.${key}`)
        }
      }
    })
  }

  if (fixture.logs !== undefined) {
    requireObject(fixture.logs, 'fixture.logs')
    if (fixture.logs.burst !== undefined) {
      requirePositiveInteger(fixture.logs.burst, 'fixture.logs.burst')
    }
    if (fixture.logs.intervalMs !== undefined) {
      requirePositiveInteger(fixture.logs.intervalMs, 'fixture.logs.intervalMs')
    }
  }

  if (fixture.logTemplates !== undefined) {
    if (!Array.isArray(fixture.logTemplates) || !fixture.logTemplates.length) {
      throw new Error('fixture.logTemplates 必须是非空数组')
    }

    fixture.logTemplates.forEach((template, index) => {
      const label = `fixture.logTemplates[${index}]`
      requireObject(template, label)
      if (typeof template.payload !== 'string' || !template.payload.trim()) {
        throw new Error(`${label}.payload 必须是非空字符串`)
      }
      if (
        template.type !== undefined &&
        !['trace', 'debug', 'info', 'warning', 'error', 'fatal', 'panic'].includes(template.type)
      ) {
        throw new Error(`${label}.type 不是支持的日志级别`)
      }
    })
  }

  return fixture
}

export const loadClashFixture = (fixturePath) => {
  const absolutePath = resolve(fixturePath)
  const fixture = JSON.parse(readFileSync(absolutePath, 'utf8'))

  return validateClashFixture(fixture)
}
