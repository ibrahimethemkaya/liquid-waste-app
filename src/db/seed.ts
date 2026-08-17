/**
 * Idempotent seed. Run it as often as you like — it upserts on natural keys
 * (account number, email, state code, label) and leaves the database in the
 * same state every time.
 *
 *   pnpm db:seed
 *
 * It also creates the Supabase auth users, which is why it needs the service
 * role key. Passwords come from .env.local; a missing one is a hard stop
 * rather than a default, because a seeded account with a guessable password
 * outlives the demo.
 */

import { config } from 'dotenv';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { and, eq, isNull, sql as raw } from 'drizzle-orm';
import { createClient } from '@supabase/supabase-js';
import * as schema from './schema';
import { SEED_CUSTOMERS, SEED_REGION, SEED_SERVICE_TYPES, SEED_VEHICLES } from './seed-data';
import { serviceDateIn } from '@/lib/time';

config({ path: '.env.local' });

const ORG_NAME = process.env.NEXT_PUBLIC_COMPANY_NAME ?? 'Chesapeake Liquid Waste';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in .env.local (see .env.example).`);
  return value;
}

const people = [
  { key: 'SEED_ADMIN_EMAIL', pw: 'SEED_ADMIN_PASSWORD', name: 'Dispatch Admin', role: 'admin' },
  { key: 'SEED_FIELD_EMAIL_1', pw: 'SEED_FIELD_PASSWORD', name: 'Ray Alvarez', role: 'field_user' },
  { key: 'SEED_FIELD_EMAIL_2', pw: 'SEED_FIELD_PASSWORD', name: 'Junior Baptiste', role: 'field_user' },
] as const;

async function main() {
  const databaseUrl = required('DATABASE_URL');
  const supabaseUrl = required('NEXT_PUBLIC_SUPABASE_URL');
  const serviceKey = required('SUPABASE_SERVICE_ROLE_KEY');

  const sql = postgres(databaseUrl, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    // --- Organization ------------------------------------------------------
    let [org] = await db.select().from(schema.organizations).limit(1);
    if (!org) {
      [org] = await db.insert(schema.organizations).values({ name: ORG_NAME }).returning();
    }
    if (!org) throw new Error('Could not create the organization.');
    console.log(`organization  ${org.name}`);

    // --- Region ------------------------------------------------------------
    const [region] = await db
      .insert(schema.regions)
      .values({
        organizationId: org.id,
        stateCode: SEED_REGION.stateCode,
        name: SEED_REGION.name,
        timezone: SEED_REGION.timezone,
        invoicePrefix: SEED_REGION.invoicePrefix,
        permitNumber: SEED_REGION.permitNumber,
        complianceProfile: SEED_REGION.complianceProfile,
      })
      .onConflictDoUpdate({
        target: [schema.regions.organizationId, schema.regions.stateCode],
        set: {
          name: SEED_REGION.name,
          timezone: SEED_REGION.timezone,
          invoicePrefix: SEED_REGION.invoicePrefix,
          permitNumber: SEED_REGION.permitNumber,
          complianceProfile: SEED_REGION.complianceProfile,
        },
      })
      .returning();
    if (!region) throw new Error('Could not create the region.');
    console.log(`region        ${region.name} (${region.timezone})`);

    // --- Service types and vehicles ---------------------------------------
    for (const st of SEED_SERVICE_TYPES) {
      await db
        .insert(schema.serviceTypes)
        .values({ organizationId: org.id, ...st })
        .onConflictDoUpdate({
          target: [schema.serviceTypes.organizationId, schema.serviceTypes.name],
          set: { defaultDurationMin: st.defaultDurationMin, active: true },
        });
    }
    for (const v of SEED_VEHICLES) {
      await db
        .insert(schema.vehicles)
        .values({ organizationId: org.id, ...v })
        .onConflictDoUpdate({
          target: [schema.vehicles.organizationId, schema.vehicles.label],
          set: { plate: v.plate, tankCapacityGallons: v.tankCapacityGallons, active: true },
        });
    }
    console.log(`catalogue     ${SEED_SERVICE_TYPES.length} service types, ${SEED_VEHICLES.length} vehicles`);

    // --- Users -------------------------------------------------------------
    // The auth user and the app row are kept in step by email. An auth user
    // that already exists is reused rather than recreated, so re-running the
    // seed never invalidates a password someone is already using.
    const { data: existing } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const byEmail = new Map(
      (existing?.users ?? []).map((u) => [u.email?.toLowerCase() ?? '', u.id]),
    );

    for (const person of people) {
      const email = required(person.key).toLowerCase();
      const password = required(person.pw);

      let authUserId = byEmail.get(email);
      if (!authUserId) {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          app_metadata: { role: person.role },
        });
        if (error) throw new Error(`Creating auth user ${email}: ${error.message}`);
        authUserId = data.user.id;
      }

      await db
        .insert(schema.users)
        .values({
          organizationId: org.id,
          authUserId,
          email,
          fullName: person.name,
          role: person.role,
          active: true,
        })
        .onConflictDoUpdate({
          target: schema.users.email,
          set: { authUserId, fullName: person.name, role: person.role, active: true },
        });
      console.log(`user          ${email.padEnd(28)} ${person.role}`);
    }

    // --- Customers, sites, assets -----------------------------------------
    let siteCount = 0;
    let assetCount = 0;

    for (const c of SEED_CUSTOMERS) {
      const [customer] = await db
        .insert(schema.customers)
        .values({
          organizationId: org.id,
          name: c.name,
          accountNo: c.accountNo,
          taxId: c.taxId,
          billingAddress: c.billingAddress,
          contactName: c.contactName,
          contactPhone: c.contactPhone,
        })
        .onConflictDoUpdate({
          target: [schema.customers.organizationId, schema.customers.accountNo],
          set: {
            name: c.name,
            taxId: c.taxId,
            billingAddress: c.billingAddress,
            contactName: c.contactName,
            contactPhone: c.contactPhone,
            deletedAt: null,
          },
        })
        .returning();
      if (!customer) throw new Error(`Could not upsert customer ${c.accountNo}`);

      for (const s of c.sites) {
        // Sites have no natural unique key in the schema — a customer can have
        // two tanks at one address — so the seed matches on (customer, name).
        const [found] = await db
          .select({ id: schema.sites.id })
          .from(schema.sites)
          .where(and(eq(schema.sites.customerId, customer.id), eq(schema.sites.name, s.name)))
          .limit(1);

        const values = {
          organizationId: org.id,
          customerId: customer.id,
          regionId: region.id,
          name: s.name,
          address: s.address,
          lat: s.lat,
          lng: s.lng,
          accessNotes: s.accessNotes,
          gateCode: s.gateCode,
          contactName: s.contactName,
          contactPhone: s.contactPhone,
          deletedAt: null,
        };

        const site = found
          ? (await db
              .update(schema.sites)
              .set(values)
              .where(eq(schema.sites.id, found.id))
              .returning())[0]
          : (await db.insert(schema.sites).values(values).returning())[0];
        if (!site) throw new Error(`Could not upsert site ${s.name}`);
        siteCount += 1;

        for (const a of s.assets) {
          const label = a.label ?? a.assetType;
          const [foundAsset] = await db
            .select({ id: schema.assets.id })
            .from(schema.assets)
            .where(and(eq(schema.assets.siteId, site.id), eq(schema.assets.label, label)))
            .limit(1);

          const assetValues = {
            organizationId: org.id,
            siteId: site.id,
            assetType: a.assetType,
            label,
            capacityGallons: a.capacityGallons,
            notes: a.notes,
            deletedAt: null,
          };

          if (foundAsset) {
            await db.update(schema.assets).set(assetValues).where(eq(schema.assets.id, foundAsset.id));
          } else {
            await db.insert(schema.assets).values(assetValues);
          }
          assetCount += 1;
        }
      }
    }
    console.log(`locations     ${SEED_CUSTOMERS.length} customers, ${siteCount} sites, ${assetCount} assets`);

    // --- A day of work so the app opens with something on the board -------
    const today = serviceDateIn(region.timezone);
    const drivers = await db
      .select()
      .from(schema.users)
      .where(and(eq(schema.users.organizationId, org.id), eq(schema.users.role, 'field_user')));
    const vehicles = await db.select().from(schema.vehicles).where(eq(schema.vehicles.organizationId, org.id));
    const serviceTypes = await db
      .select()
      .from(schema.serviceTypes)
      .where(eq(schema.serviceTypes.organizationId, org.id));
    const openAssets = await db
      .select({ id: schema.assets.id, type: schema.assets.assetType })
      .from(schema.assets)
      .innerJoin(schema.sites, eq(schema.sites.id, schema.assets.siteId))
      .where(and(eq(schema.assets.organizationId, org.id), isNull(schema.assets.deletedAt), isNull(schema.sites.deletedAt)))
      .orderBy(schema.assets.createdAt);

    const typeFor = (assetType: schema.AssetType) => {
      const wanted =
        assetType === 'grease_trap'
          ? 'Commercial grease trap'
          : assetType === 'septic_tank'
            ? 'Large residential pump'
            : 'Inspection';
      return serviceTypes.find((t) => t.name === wanted) ?? serviceTypes[0];
    };

    let stops = 0;
    for (const [index, driver] of drivers.entries()) {
      // The uniqueness on (region, date, driver) is a *partial* index — it only
      // covers assigned routes, so the unassigned column can exist alongside
      // them. Postgres will not match a partial index from ON CONFLICT without
      // repeating its WHERE clause, so this reads first and inserts second, the
      // same way ensureRoute() does in src/db/queries/routes.ts.
      const existing = await db
        .select({ id: schema.routes.id })
        .from(schema.routes)
        .where(
          and(
            eq(schema.routes.organizationId, org.id),
            eq(schema.routes.regionId, region.id),
            eq(schema.routes.serviceDate, today),
            eq(schema.routes.assignedUserId, driver.id),
          ),
        )
        .limit(1);

      const route =
        existing[0] ??
        (
          await db
            .insert(schema.routes)
            .values({
              organizationId: org.id,
              regionId: region.id,
              serviceDate: today,
              assignedUserId: driver.id,
              vehicleId: vehicles[index % Math.max(vehicles.length, 1)]?.id ?? null,
              status: 'planned',
            })
            .returning({ id: schema.routes.id })
        )[0];

      if (!route) continue;

      // Only fill an empty route. A re-run must not disturb a day someone is
      // already working, or duplicate its stops.
      const [{ count = 0 } = { count: 0 }] = await db
        .select({ count: raw<number>`count(*)::int` })
        .from(schema.workOrders)
        .where(eq(schema.workOrders.routeId, route.id));
      if (count > 0) continue;

      const slice = openAssets.slice(index * 5, index * 5 + 5);
      for (const [i, asset] of slice.entries()) {
        const serviceType = typeFor(asset.type);
        if (!serviceType) continue;
        await db.insert(schema.workOrders).values({
          organizationId: org.id,
          routeId: route.id,
          assetId: asset.id,
          serviceTypeId: serviceType.id,
          sequence: i + 1,
          status: 'scheduled',
          adminNotes: i === 0 ? 'First stop of the day — call ahead before rolling.' : null,
        });
        stops += 1;
      }
    }
    console.log(`day plan      ${today}: ${drivers.length} routes, ${stops} new stops`);
    console.log('\nSeed complete.');
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error('\nSeed failed:\n', error instanceof Error ? error.message : error);
  process.exit(1);
});
