'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { MapSite } from '@/db/queries/sites';
import { SiteMap } from '@/components/map/site-map';
import { Confirm } from '@/components/ui/confirm';
import { NewSitePanel } from './new-site-panel';
import { EditSitePanel } from './edit-site-panel';
import { useT } from '@/lib/i18n/provider';

type Customer = { id: string; name: string; accountNo: string };

export function AdminMapClient({ sites, customers }: { sites: MapSite[]; customers: Customer[] }) {
  const router = useRouter();
  const t = useT();
  const [, startTransition] = useTransition();

  const [creatingAt, setCreatingAt] = useState<{ lat: number; lng: number } | null>(null);
  const [editing, setEditing] = useState<MapSite | null>(null);
  const [archiving, setArchiving] = useState<MapSite | null>(null);
  const [pendingMove, setPendingMove] = useState<{ site: MapSite; lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  // A message is a dictionary key plus whatever it interpolates — "3 stops
  // still open" has to survive translation with the 3 intact.
  const [message, setMessage] = useState<{ key: string; vars?: Record<string, string | number> } | null>(null);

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
        const body = (await response.json()) as { error?: string; vars?: Record<string, string | number> };
        setMessage({ key: body.error ?? 'map.moveFailed', vars: body.vars });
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
        const body = (await response.json()) as { error?: string; vars?: Record<string, string | number> };
        setMessage({ key: body.error ?? 'map.archiveFailed', vars: body.vars });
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
                setMessage({ key: 'map.saved' });
                refresh();
              }}
            />
          ) : editing ? (
            <EditSitePanel
              site={editing}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                setMessage({ key: 'map.updated' });
                refresh();
              }}
            />
          ) : null
        }
      />

      <Confirm
        open={Boolean(pendingMove)}
        title={t('map.confirmMoveTitle')}
        body={
          pendingMove
            ? t('map.confirmMoveBody', {
                name: pendingMove.site.name,
                coords: `${pendingMove.lat.toFixed(5)}, ${pendingMove.lng.toFixed(5)}`,
              })
            : null
        }
        confirmLabel={t('map.confirmMoveAction')}
        busy={busy}
        onConfirm={confirmMove}
        onCancel={() => {
          setPendingMove(null);
          refresh();
        }}
      />

      <Confirm
        open={Boolean(archiving)}
        title={t('map.confirmArchiveTitle')}
        destructive
        body={
          archiving
            ? t('map.confirmArchiveBody', {
                name: archiving.name,
                tanks: t('asset.tankCount', { count: archiving.assets.length }),
              })
            : null
        }
        confirmLabel={t('map.confirmArchiveAction')}
        busy={busy}
        onConfirm={confirmArchive}
        onCancel={() => setArchiving(null)}
      />

      {message ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2">
          <p className="flex items-center gap-3 rounded-md border border-line bg-steel px-3.5 py-2 text-small font-medium text-raised shadow-panel">
            {t(message.key, message.vars)}
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="text-micro font-semibold uppercase tracking-wider text-hivis"
            >
              {t('common.dismiss')}
            </button>
          </p>
        </div>
      ) : null}
    </>
  );
}
