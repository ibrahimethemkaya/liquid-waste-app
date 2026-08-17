import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, latSchema, lngSchema, ok } from '@/lib/api';
import { publicEnv } from '@/lib/env';

/**
 * Mapbox Geocoding, proxied.
 *
 * The token is public by design, but going through the server keeps the request
 * pattern — which addresses this company services — off the browser's network
 * log and out of a shared referrer, and gives one place to add a rate limit
 * when the search box gets held down.
 */

const querySchema = z.union([
  z.object({ q: z.string().trim().min(3).max(200) }),
  z.object({ lat: latSchema, lng: lngSchema }),
]);

type Feature = { place_name?: string; center?: [number, number]; text?: string };

export async function GET(request: Request) {
  try {
    await requireRole('any');

    const url = new URL(request.url);
    const raw = url.searchParams.get('q');
    const lat = url.searchParams.get('lat');
    const lng = url.searchParams.get('lng');

    const parsed = querySchema.parse(
      raw !== null ? { q: raw } : { lat: Number(lat), lng: Number(lng) },
    );

    const endpoint =
      'q' in parsed
        ? `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(parsed.q)}.json` +
          `?access_token=${publicEnv.NEXT_PUBLIC_MAPBOX_TOKEN}&country=us&limit=5&types=address,poi,place,postcode`
        : `https://api.mapbox.com/geocoding/v5/mapbox.places/${parsed.lng},${parsed.lat}.json` +
          `?access_token=${publicEnv.NEXT_PUBLIC_MAPBOX_TOKEN}&country=us&limit=1&types=address,poi`;

    const response = await fetch(endpoint, { next: { revalidate: 3600 } });
    if (!response.ok) {
      return ok({ results: [], error: 'Address lookup is unavailable right now.' }, 200);
    }

    const data = (await response.json()) as { features?: Feature[] };
    const results = (data.features ?? [])
      .filter((f): f is Feature & { center: [number, number] } => Array.isArray(f.center))
      .map((f) => ({
        label: f.place_name ?? f.text ?? 'Unnamed place',
        lng: f.center[0],
        lat: f.center[1],
      }));

    return ok({ results });
  } catch (error) {
    return fail(error);
  }
}
