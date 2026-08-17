'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import MapGL, {
  Marker,
  NavigationControl,
  Source,
  Layer,
  type MapRef,
  type MapMouseEvent,
  type LineLayerSpecification,
} from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { MapSite } from '@/db/queries/sites';
import { publicEnv } from '@/lib/env';
import { SitePin, StopPin } from './pin';
import { SiteDetailPanel } from './site-detail-panel';
import { MapSearch } from './map-search';
import { MapLegend } from './map-legend';
import { useT } from '@/lib/i18n/provider';

/**
 * The one map component. Mode comes from the caller, which got it from the
 * user's role on the server — a driver's bundle never receives a code path that
 * can create, drag or delete a site.
 */

export type RouteStop = {
  workOrderId: string;
  siteId: string;
  sequence: number;
  state: 'done' | 'current' | 'ahead';
};

export type MapMode = 'admin' | 'field';

type Props = {
  mode: MapMode;
  sites: MapSite[];
  /** Field mode only: today's stops, drawn over the catalogue. */
  routeStops?: RouteStop[];
  onStopOpen?: (workOrderId: string) => void;
  /** Admin mode only. */
  onCreateAt?: (coords: { lat: number; lng: number }) => void;
  onMoveSite?: (siteId: string, coords: { lat: number; lng: number }) => void;
  onEditSite?: (site: MapSite) => void;
  onArchiveSite?: (site: MapSite) => void;
  /** Rendered over the map, e.g. the creation form. */
  overlay?: React.ReactNode;
};

const ROUTE_LINE: Omit<LineLayerSpecification, 'source'> = {
  id: 'route-line',
  type: 'line',
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': '#16323f',
    'line-width': 3,
    'line-opacity': 0.55,
    'line-dasharray': [2, 1.5],
  },
};

function boundsOf(points: { lat: number; lng: number }[]) {
  if (points.length === 0) return null;
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  return { minLat, maxLat, minLng, maxLng };
}

export function SiteMap({
  mode,
  sites,
  routeStops,
  onStopOpen,
  onCreateAt,
  onMoveSite,
  onEditSite,
  onArchiveSite,
  overlay,
}: Props) {
  const t = useT();
  const mapRef = useRef<MapRef | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const isAdmin = mode === 'admin';
  const selected = sites.find((s) => s.id === selectedId) ?? null;

  const stopBySite = useMemo(() => {
    const map = new Map<string, RouteStop>();
    for (const stop of routeStops ?? []) map.set(stop.siteId, stop);
    return map;
  }, [routeStops]);

  const initialView = useMemo(() => {
    const bounds = boundsOf(sites);
    if (!bounds) {
      // Nothing to show yet. Sit over the region's own extent rather than a
      // hardcoded city — the numbers come from the data, not from a constant.
      return { longitude: -76.6, latitude: 39.29, zoom: 8 };
    }
    return {
      longitude: (bounds.minLng + bounds.maxLng) / 2,
      latitude: (bounds.minLat + bounds.maxLat) / 2,
      zoom: sites.length === 1 ? 14 : 8.4,
    };
  }, [sites]);

  const routeGeoJson = useMemo(() => {
    if (!routeStops || routeStops.length < 2) return null;
    const ordered = [...routeStops].sort((a, b) => a.sequence - b.sequence);
    const coordinates = ordered
      .map((stop) => sites.find((s) => s.id === stop.siteId))
      .filter((s): s is MapSite => Boolean(s))
      .map((s) => [s.lng, s.lat]);
    if (coordinates.length < 2) return null;
    return {
      type: 'FeatureCollection' as const,
      features: [
        { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates } },
      ],
    };
  }, [routeStops, sites]);

  const handleMapClick = useCallback(
    (event: MapMouseEvent) => {
      if (!isAdmin || !onCreateAt) return;
      // A click that landed on a marker is handled by the marker itself.
      if ((event.originalEvent.target as HTMLElement)?.closest('[data-marker]')) return;
      setSelectedId(null);
      onCreateAt({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    },
    [isAdmin, onCreateAt],
  );

  const flyTo = useCallback((coords: { lat: number; lng: number }) => {
    mapRef.current?.flyTo({ center: [coords.lng, coords.lat], zoom: 15, duration: 900 });
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="relative min-h-0 flex-1">
        <MapGL
          ref={mapRef}
          mapboxAccessToken={publicEnv.NEXT_PUBLIC_MAPBOX_TOKEN}
          initialViewState={initialView}
          mapStyle="mapbox://styles/mapbox/streets-v12"
          style={{ width: '100%', height: '100%' }}
          onClick={handleMapClick}
          cursor={isAdmin ? 'crosshair' : 'grab'}
          reuseMaps
        >
          <NavigationControl position="bottom-right" showCompass={false} />

          {routeGeoJson ? (
            <Source id="route" type="geojson" data={routeGeoJson}>
              <Layer {...ROUTE_LINE} />
            </Source>
          ) : null}

          {sites.map((site) => {
            const stop = stopBySite.get(site.id);
            const isRouteStop = Boolean(stop);

            return (
              <Marker
                key={site.id}
                longitude={site.lng}
                latitude={site.lat}
                anchor="center"
                draggable={isAdmin && Boolean(onMoveSite)}
                onDragStart={() => setDragging(site.id)}
                onDragEnd={(event) => {
                  setDragging(null);
                  onMoveSite?.(site.id, { lat: event.lngLat.lat, lng: event.lngLat.lng });
                }}
                onClick={(event) => {
                  event.originalEvent.stopPropagation();
                  if (stop && onStopOpen) {
                    onStopOpen(stop.workOrderId);
                    return;
                  }
                  setSelectedId(site.id);
                }}
              >
                <span data-marker data-site-id={site.id}>
                  {isRouteStop && stop ? (
                    <StopPin sequence={stop.sequence} state={stop.state} selected={selectedId === site.id} />
                  ) : (
                    <SitePin
                      assetType={site.primaryAssetType}
                      count={site.assets.length}
                      selected={selectedId === site.id}
                      dimmed={Boolean(routeStops?.length) && !isRouteStop}
                      draggable={isAdmin && Boolean(onMoveSite)}
                    />
                  )}
                </span>
              </Marker>
            );
          })}
        </MapGL>

        {isAdmin ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3">
            <div className="pointer-events-auto">
              <MapSearch onPick={flyTo} />
            </div>
            {/* No room for this beside the search box on a phone, and a
                phone user taps rather than clicks anyway. */}
            <p className="pointer-events-none hidden rounded-md border border-line bg-raised/95 px-2.5 py-1.5 text-tiny text-ink-muted shadow-strip lg:block">
              {t('map.clickToAdd')}
            </p>
          </div>
        ) : null}

        {/* The legend would sit under the detail sheet on a phone. */}
        <div className="absolute bottom-3 left-3 hidden md:block">
          <MapLegend mode={mode} hasRoute={Boolean(routeStops?.length)} />
        </div>

        {dragging ? (
          <p className="absolute inset-x-0 bottom-16 mx-auto w-fit rounded-md bg-steel px-3 py-1.5 text-tiny font-semibold text-raised shadow-panel">
            {t('map.dropToMove')}
          </p>
        ) : null}

        {overlay}
      </div>

      {selected ? (
        <SiteDetailPanel
          site={selected}
          mode={mode}
          onClose={() => setSelectedId(null)}
          onEdit={isAdmin && onEditSite ? () => onEditSite(selected) : undefined}
          onArchive={isAdmin && onArchiveSite ? () => onArchiveSite(selected) : undefined}
        />
      ) : null}
    </div>
  );
}
