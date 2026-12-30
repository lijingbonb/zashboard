import {
  createDaeConfigSourceAPI,
  fetchDaeRuntimeAPI,
  resumeDaeAPI,
  suspendDaeAPI,
} from '@/api/dae'
import { i18n } from '@/i18n'
import type { DaeGeoDataDownload } from '@/types'
import { acquireRuntime, daeGroupDetails, runtimeSample } from './driver/dae'
import { fetchProxies } from './proxies'

export {
  deleteDaeDnsCacheEntryAPI as deleteDaeDnsCacheEntry,
  deleteDaeDnsCacheNameAPI as deleteDaeDnsCacheName,
  fetchDaeConfigAPI as fetchDaeConfig,
  fetchDaeConfigSourceAPI as fetchDaeConfigSource,
  fetchDaeDatapathAPI as fetchDaeDatapath,
  fetchDaeDnsCacheAPI as fetchDaeDnsCache,
  fetchDaeDnsLogAPI as fetchDaeDnsLog,
  fetchDaeDnsRulesAPI as fetchDaeDnsRules,
  fetchDaeGeoDataAPI as fetchDaeGeoData,
  fetchDaeRuntimeSettingsAPI as fetchDaeRuntimeSettings,
  patchDaeRuntimeSettingsAPI as patchDaeRuntimeSettings,
  saveDaeConfigSourceAPI as saveDaeConfigSource,
  updateDaeGeoDataAPI as updateDaeGeoData,
  validateDaeConfigAPI as validateDaeConfig,
} from '@/api/dae'

export { daeGroupDetails }

export const downloadRouteLabel = (download: DaeGeoDataDownload) => {
  const route = i18n.global.t(`daeRoute_${download.route}`)

  if (download.route !== 'group') return route

  const group = daeGroupDetails.value.find((item) => item.id === download.group_id)

  return `${route} · ${group?.name ?? download.group_id ?? '-'}`
}

export const daeRuntime = runtimeSample

export const subscribeDaeRuntime = acquireRuntime

export const fetchDaeRuntime = async () => {
  daeRuntime.value = await fetchDaeRuntimeAPI()

  return daeRuntime.value
}

export const createDaeConfigSource = async (path: string, content: string) => {
  await createDaeConfigSourceAPI(path, content)
  await fetchProxies()
}

export const suspendDae = async () => {
  await suspendDaeAPI()
  await fetchDaeRuntime()
}

export const resumeDae = async () => {
  await resumeDaeAPI()
  await fetchDaeRuntime()
  await fetchProxies()
}
