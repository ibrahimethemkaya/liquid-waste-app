'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { MapSite } from '@/db/queries/sites';
import { SiteMap } from '@/components/map/site-map';
import { Confirm } from '@/components/ui/confirm';
import { NewSitePanel } from './new-site-panel';
import { EditSitePanel } from './edit-site-panel';

type Customer = { id: string; name: string; accountNo: string };

export function AdminMapClient({ sites, customers }: { sites: MapSite[]; customers: Customer[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [creatingAt, setCreatingAt] = useState<{ lat: number; lng: number } | null>(null);
  const [editing, setEditing] = useState<MapSite | null>(null);
  const [archiving, setArchiving] = useState<MapSite | null>(null);
  const [pendingMove, setPendingMove] = useState<{ site: MapSite; lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = () => startTransition(() => router.refresh());

  async function confirmMove() {
    if (!pendingMove) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/sites/${pendingMove.site.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'move', lat: pendingMove.lat, lng: pendingMove.lng }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setMessage(body.error ?? 'Could not move that site.');
      }
    } finally {
      setBusy(false);
      setPendingMove(null);
      refresh();
    }
  }

  async function confirmArchive() {
    if (!archiving) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/sites/${archiving.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setMessage(body.error ?? 'Could not archive that site.');
      }
    } finally {
      setBusy(false);
      setArchiving(null);
      refresh();
    }
  }

  return (
    <>
      <SiteMap
        mode="admin"
        sites={sites}
        onCreateAt={(coords) => {
          setEditing(null);
          setCreatingAt(coords);
        }}
        onMoveSite={(siteId, coords) => {
          const site = sites.find((s) => s.id === siteId);
          if (site) setPendingMove({ site, ...coords });
          // The marker has already moved on screen. Refreshing after the
          // confirmation snaps it back if the dispatcher says no.
        }}
        onEditSite={(site) => {
          setCreatingAt(null);
          setEditing(site);
        }}
        onArchiveSite={setArchiving}
        overlay={
          creatingAt ? (
            <NewSitePanel
              coords={creatingAt}
              customers={customers}
              onCancel={() => setCreatingAt(null)}
              onCreated={() => {
                setCreatingAt(null);
                setMessage('Location saved.');
                refresh();
              }}
            />
          ) : editing ? (
            <EditSitePanel
              site={editing}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                setMessage('Location updated.');
                refresh();
              }}
            />
          ) : null
        }
      />

      <Confirm
        open={Boolean(pendingMove)}
        title="Move this location?"
        body={
          pendingMove ? (
            <>
              <strong className="font-semibold text-ink">{pendingMove.site.name}</strong> will sit at{' '}
              <span className="data">
                {pendingMove.lat.toFixed(5)}, {pendingMove.lng.toFixed(5)}
              </span>
              . Drivers navigate to this point, so it should be where the truck parks.
            </>
          ) : null
        }
        confirmLabel="Move it"
        busy={busy}
        onConfirm={confirmMove}
        onCancel={() => {
          setPendingMove(null);
          refresh();
        }}
      />

      <Confirm
        open={Boolean(archiving)}
        title="Archive this location?"
        destructive
        body={
          archiving ? (
            <>
              <strong className="font-semibold text-ink">{archiving.name}</strong> and its{' '}
              {archiving.assets.length} tank{archiving.assets.length === 1 ? '' : 's'} come off the map
              and out of the job picker. Past tickets keep their record. Nothing is deleted.
            </>
          ) : null
        }
        confirmLabel="Archive"
        busy={busy}
        onConfirm={confirmArchive}
        onCancel={() => setArchiving(null)}
      />

      {message ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2">
          <p className="flex items-center gap-3 rounded-md border border-line bg-steel px-3.5 py-2 text-small font-medium text-raised shadow-panel">
            {message}
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="text-micro font-semibold uppercase tracking-wider text-hivis"
            >
              Dismiss
            </button>
          </p>
        </div>
      ) : null}
    </>
  );
}
