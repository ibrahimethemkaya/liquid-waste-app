/**
 * Handing the driver off to Apple Maps.
 *
 * We do not build turn-by-turn. Apple Maps knows the traffic, speaks the
 * directions out loud, and is the app the driver already trusts. Our job ends
 * at the coordinates.
 */

/** The native scheme. Opens the Maps app directly on an iPad. */
export function appleMapsScheme(lat: number, lng: number): string {
  return `maps://?daddr=${lat},${lng}&dirflg=d`;
}

/** The universal link, which works in any browser and still opens the app on
 *  iOS. Used as the href so a click always goes somewhere. */
export function appleMapsHref(lat: number, lng: number): string {
  return `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
}
