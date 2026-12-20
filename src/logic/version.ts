import { version } from "../../package.json"

/** The app version, straight from package.json: one source of truth
 *  for the header badge and anything else that reports it. */
export const APP_VERSION = version

/** The header badge for a version, e.g. "v0.0.0". */
export function versionLabel(appVersion: string = APP_VERSION): string {
  return `v${appVersion}`
}
