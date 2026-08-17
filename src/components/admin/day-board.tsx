'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Map as MapIcon, ChevronDown } from 'lucide-react';
import type { BoardRoute, BoardStop } from '@/db/queries/routes';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { useT } from '@/lib/i18n/provider';
import { formatDuration } from '@/lib/time';
import { cn } from '@/lib/utils';
import { StopStrip, StopStripGhost } from './stop-strip';
import { RouteColumn } from './route-column';

const UNASSIGNED = 'unassigned';

type Column = { key: string; userId: string | null; name: string; vehicleLabel: string | null; stopIds: string[] };

/**
 * The dispatcher's board. Columns are drivers; the leftmost is the pile of work
 * nobody owns yet.
 *
 * Dragging is optimistic: the strip lands where it was dropped, the server is
 * told the whole new layout, and if that call fails the board snaps back to
 * exactly what the database still says. A card that silently returns to its old
 * slot with no explanation is the failure mode this avoids.
 */
export function DayBoard({
  routes,
  drivers,
  serviceDate,
  onOpenMap,
  mapOpen,
}: {
  routes: BoardRoute[];
  drivers: { id: string; fullName: string }[];
  serviceDate: string;
  onOpenMap: (routeKey: string | null) => void;
  mapOpen: boolean;
}) {
  const router = useRouter();
  const t = useT();

  const stopsById = useMemo(() => {
    const map = new Map<string, BoardStop>();
    for (const route of routes) for (const stop of route.stops) map.set(stop.id, stop);
    return map;
  }, [routes]);

  const serverColumns = useMemo<Column[]>(() => {
    const unassignedRoute = routes.find((r) => r.assignedUserId === null);
    const columns: Column[] = [
      {
        key: UNASSIGNED,
        userId: null,
        name: '',
        vehicleLabel: null,
        stopIds: (unassignedRoute?.stops ?? []).map((s) => s.id),
      },
    ];

    for (const driver of drivers) {
      const route = routes.find((r) => r.assignedUserId === driver.id);
      columns.push({
        key: driver.id,
        userId: driver.id,
        name: driver.fullName,
        vehicleLabel: route?.vehicleLabel ?? null,
        stopIds: (route?.stops ?? []).map((s) => s.id),
      });
    }
    return columns;
  }, [routes, drivers]);

  const [columns, setColumns] = useState<Column[]>(serverColumns);
  const [serverSnapshot, setServerSnapshot] = useState<Column[]>(serverColumns);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BoardStop | null>(null);
  const [busy, setBusy] = useState(false);

  // Server data is the source of truth; adopt it whenever it changes underneath.
  if (serverColumns !== serverSnapshot && activeId === null) {
    setServerSnapshot(serverColumns);
    setColumns(serverColumns);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function columnOf(id: string): Column | undefined {
    return columns.find((column) => column.key === id || column.stopIds.includes(id));
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const from = columnOf(String(active.id));
    const to = columnOf(String(over.id));
    if (!from || !to || from.key === to.key) return;

    setColumns((current) =>
      current.map((column) => {
        if (column.key === from.key) {
          return { ...column, stopIds: column.stopIds.filter((id) => id !== String(active.id)) };
        }
        if (column.key === to.key) {
          const overIndex = column.stopIds.indexOf(String(over.id));
          const next = [...column.stopIds];
          next.splice(overIndex >= 0 ? overIndex : next.length, 0, String(active.id));
          return { ...column, stopIds: next };
        }
        return column;
      }),
    );
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const column = columnOf(String(active.id));
    if (!column) return;

    let next = columns;
    const overIndex = column.stopIds.indexOf(String(over.id));
    const activeIndex = column.stopIds.indexOf(String(active.id));

    if (overIndex >= 0 && activeIndex >= 0 && overIndex !== activeIndex) {
      const reordered = [...column.stopIds];
      reordered.splice(activeIndex, 1);
      reordered.splice(overIndex, 0, String(active.id));
      next = columns.map((c) => (c.key === column.key ? { ...c, stopIds: reordered } : c));
      setColumns(next);
    }

    await persist(next);
  }

  async function persist(layout: Column[]) {
    const rollback = serverSnapshot;
    setError(null);
    try {
      const response = await fetch('/api/stops', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          serviceDate,
          columns: layout.map((column) => ({
            assignedUserId: column.userId,
            workOrderIds: column.stopIds,
          })),
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setColumns(rollback);
        setError(body.error ?? 'day.saveFailed');
        return;
      }
      router.refresh();
    } catch {
      setColumns(rollback);
      setError('day.unreachable');
    }
  }

  /** Moves a stop to another driver without a drag — the phone path, and a
   *  keyboard-reachable one on the desktop too. */
  async function assignStop(workOrderId: string, userId: string | null) {
    const next = columns.map((column) => ({
      ...column,
      stopIds:
        column.key === (userId ?? UNASSIGNED)
          ? [...column.stopIds.filter((id) => id !== workOrderId), workOrderId]
          : column.stopIds.filter((id) => id !== workOrderId),
    }));
    setColumns(next);
    await persist(next);
  }

  async function saveNotes(workOrderId: string, adminNotes: string) {
    setError(null);
    const response = await fetch(`/api/stops/${workOrderId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ adminNotes }),
    });
    if (!response.ok) {
      setError('day.noteFailed');
      return;
    }
    router.refresh();
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/stops/${removing.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? 'day.removeFailed');
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  const activeStop = activeId ? stopsById.get(activeId) : null;
  const totalStops = columns.reduce((sum, c) => sum + c.stopIds.length, 0);
  const assignedMinutes = columns
    .filter((c) => c.userId)
    .reduce(
      (sum, column) =>
        sum + column.stopIds.reduce((s, id) => s + (stopsById.get(id)?.durationMin ?? 0), 0),
      0,
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-raised px-3 py-2 md:px-4">
        <p className="data text-tiny text-ink-muted">
          {t('day.summary', { count: totalStops, duration: formatDuration(assignedMinutes, t) })}
        </p>
        <Button
          variant={mapOpen ? 'steel' : 'outline'}
          size="sm"
          onClick={() => onOpenMap(mapOpen ? null : UNASSIGNED)}
          className="ml-auto"
        >
          <MapIcon className="size-3.5" aria-hidden />
          {mapOpen ? t('day.hideMap') : t('day.showMap')}
          <ChevronDown className={cn('size-3.5 transition-transform', mapOpen && 'rotate-180')} aria-hidden />
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-3 border-b border-skipped/30 bg-skipped-soft px-4 py-2 text-small text-skipped"
        >
          {t(error)}
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-micro font-semibold uppercase tracking-wider"
          >
            {t('common.dismiss')}
          </button>
        </p>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {/* Columns sit side by side on a desk and stack on a phone. Swiping
            between near-full-width columns sounds fine and is not: the first
            one a dispatcher lands on is whichever happens to be leftmost, and
            they have to swipe past it to reach the driver they wanted. */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:flex-row md:overflow-x-auto md:overflow-y-hidden">
          {columns.map((column) => (
            <RouteColumn
              key={column.key}
              id={column.key}
              name={column.userId === null ? t('day.unassigned') : column.name}
              vehicleLabel={column.vehicleLabel}
              unassigned={column.userId === null}
              minutes={column.stopIds.reduce((s, id) => s + (stopsById.get(id)?.durationMin ?? 0), 0)}
              onFocusMap={() => onOpenMap(column.key)}
            >
              <SortableContext items={column.stopIds} strategy={verticalListSortingStrategy}>
                <ul className="space-y-2">
                  {column.stopIds.map((id) => {
                    const stop = stopsById.get(id);
                    if (!stop) return null;
                    return (
                      <StopStrip
                        key={id}
                        stop={stop}
                        drivers={drivers}
                        assignedUserId={column.userId}
                        onAssign={(userId) => assignStop(id, userId)}
                        dragging={activeId === id}
                        onNotesChange={(value) => saveNotes(id, value)}
                        onRemove={() => setRemoving(stop)}
                      />
                    );
                  })}
                </ul>
              </SortableContext>

              {column.stopIds.length === 0 ? (
                <p className="rounded-md border border-dashed border-line-strong px-3 py-6 text-center text-tiny text-ink-faint">
                  {column.userId === null ? t('day.unassignedEmpty') : t('day.driverEmpty')}
                </p>
              ) : null}
            </RouteColumn>
          ))}
        </div>

        <DragOverlay>{activeStop ? <StopStripGhost stop={activeStop} /> : null}</DragOverlay>
      </DndContext>

      <Confirm
        open={Boolean(removing)}
        title={t('day.confirmRemoveTitle')}
        destructive
        body={
          removing
            ? t('day.confirmRemoveBody', {
                sequence: removing.sequence,
                customer: removing.customerName,
                site: removing.siteName,
              })
            : null
        }
        confirmLabel={t('day.confirmRemoveAction')}
        busy={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
