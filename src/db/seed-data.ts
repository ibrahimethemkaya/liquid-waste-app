import type { AssetType } from './schema';

/**
 * Demo data. Facility names are invented; coordinates are real places in
 * Maryland so the map opens somewhere that looks like the launch market.
 *
 * This file and seed.ts are the only two places in the repository allowed to
 * name a state or a timezone. Everything else reads it from the regions table.
 */

export const SEED_REGION = {
  stateCode: 'MD',
  name: 'Maryland — Central',
  timezone: 'America/New_York',
  invoicePrefix: 'MD',
  permitNumber: 'MDE-LSH-2026-0418',
  /**
   * State-specific behaviour lives here, never in code. Adding another state
   * means inserting another region row, not editing a component.
   */
  complianceProfile: {
    hauler_permit_label: 'MDE Liquid Waste Hauler Permit',
    ticket_required_fields: ['entity_name', 'entity_id_no', 'gallons_pumped', 'signer_name'],
    manifest_required: false,
    disposal_facility_required: true,
    gallons_precision: 2,
  },
} as const;

export const SEED_SERVICE_TYPES = [
  { name: 'Small residential pump', defaultDurationMin: 25 },
  { name: 'Large residential pump', defaultDurationMin: 45 },
  { name: 'Commercial grease trap', defaultDurationMin: 75 },
  { name: 'ATU maintenance', defaultDurationMin: 50 },
  { name: 'Inspection', defaultDurationMin: 105 },
] as const;

export const SEED_VEHICLES = [
  { label: 'Truck 41', plate: 'MD 4H12L', tankCapacityGallons: 3500 },
  { label: 'Truck 52', plate: 'MD 7K88T', tankCapacityGallons: 4500 },
] as const;

type SeedAsset = {
  assetType: AssetType;
  label: string | null;
  capacityGallons: number;
  notes: string | null;
};

type SeedSite = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  accessNotes: string | null;
  gateCode: string | null;
  contactName: string | null;
  contactPhone: string | null;
  assets: SeedAsset[];
};

type SeedCustomer = {
  name: string;
  accountNo: string;
  taxId: string | null;
  billingAddress: string | null;
  contactName: string | null;
  contactPhone: string | null;
  sites: SeedSite[];
};

export const SEED_CUSTOMERS: SeedCustomer[] = [
  {
    name: 'Patapsco Regional Medical Center',
    accountNo: 'PRMC-001',
    taxId: '52-1884031',
    billingAddress: '1200 Wilkens Ave, Baltimore, MD 21223',
    contactName: 'Dana Whitfield',
    contactPhone: '(410) 555-0142',
    sites: [
      {
        name: 'Main Campus — Kitchen',
        address: '1200 Wilkens Ave, Baltimore, MD 21223',
        lat: 39.2793,
        lng: -76.6541,
        accessNotes:
          'Loading dock on the south side, off Wilkens. Dock plate is padlocked — front desk has the key. Do not block bay 3, it is the linen run.',
        gateCode: '4417',
        contactName: 'Marcus Reyes',
        contactPhone: '(410) 555-0188',
        assets: [
          {
            assetType: 'grease_trap',
            label: 'Kitchen GT-1',
            capacityGallons: 1500,
            notes: 'Two lids, both under the dock ramp. Second lid is heavy.',
          },
          {
            assetType: 'grease_trap',
            label: 'Cafeteria GT-2',
            capacityGallons: 750,
            notes: null,
          },
        ],
      },
      {
        name: 'Outpatient Pavilion',
        address: '1240 Wilkens Ave, Baltimore, MD 21223',
        lat: 39.2801,
        lng: -76.6559,
        accessNotes: 'Enter from the rear lot. Lift station is behind the generator pad.',
        gateCode: '2290',
        contactName: 'Facilities desk',
        contactPhone: '(410) 555-0190',
        assets: [
          {
            assetType: 'lift_station',
            label: 'LS-North',
            capacityGallons: 2000,
            notes: 'Alarm panel is inside the mechanical room, code posted on the door.',
          },
        ],
      },
    ],
  },
  {
    name: 'City of Bowie — Public Works',
    accountNo: 'BOWIE-PW',
    taxId: '52-6000842',
    billingAddress: '2614 Kenhill Dr, Bowie, MD 20715',
    contactName: 'Alicia Grant',
    contactPhone: '(301) 555-0117',
    sites: [
      {
        name: 'City Hall',
        address: '15901 Excalibur Rd, Bowie, MD 20716',
        lat: 38.9426,
        lng: -76.7305,
        accessNotes: 'Service road behind the council chamber. Gate is chained after 4pm.',
        gateCode: '8801',
        contactName: 'Night custodian',
        contactPhone: '(301) 555-0119',
        assets: [
          { assetType: 'septic_tank', label: 'ST-1', capacityGallons: 1250, notes: null },
        ],
      },
      {
        name: 'Kenhill Community Center',
        address: '2614 Kenhill Dr, Bowie, MD 20715',
        lat: 38.9702,
        lng: -76.7386,
        accessNotes: 'Park in the gravel lot. Tank lid is under the playground mulch — flagged.',
        gateCode: null,
        contactName: 'Alicia Grant',
        contactPhone: '(301) 555-0117',
        assets: [
          { assetType: 'septic_tank', label: 'ST-Main', capacityGallons: 1000, notes: null },
          {
            assetType: 'grease_trap',
            label: 'Concession GT',
            capacityGallons: 300,
            notes: 'Only serviced in summer season.',
          },
        ],
      },
    ],
  },
  {
    name: 'Anne Arundel County Schools',
    accountNo: 'AACPS-004',
    taxId: '52-6000838',
    billingAddress: '2644 Riva Rd, Annapolis, MD 21401',
    contactName: 'Ted Kowalski',
    contactPhone: '(410) 555-0233',
    sites: [
      {
        name: 'Broadneck High School',
        address: '1265 Green Holly Dr, Annapolis, MD 21409',
        lat: 39.0119,
        lng: -76.4693,
        accessNotes:
          'Bus loop is closed 2:15–3:00pm. Kitchen trap access is through the receiving door, ring the bell twice.',
        gateCode: '1122',
        contactName: 'Kitchen manager',
        contactPhone: '(410) 555-0244',
        assets: [
          { assetType: 'grease_trap', label: 'Cafeteria GT', capacityGallons: 1000, notes: null },
        ],
      },
      {
        name: 'Severna Park Elementary',
        address: '54 McKinsey Rd, Severna Park, MD 21146',
        lat: 39.0698,
        lng: -76.5457,
        accessNotes: 'Tight turn at the fence line — back in from Evergreen, not McKinsey.',
        gateCode: '3355',
        contactName: 'Building services',
        contactPhone: '(410) 555-0251',
        assets: [
          { assetType: 'grease_trap', label: 'GT-1', capacityGallons: 500, notes: null },
          {
            assetType: 'lift_station',
            label: 'LS-Field',
            capacityGallons: 1500,
            notes: 'Pump 2 has been cycling short. Note the run hours on every visit.',
          },
        ],
      },
    ],
  },
  {
    name: 'Howard County Government',
    accountNo: 'HOCO-011',
    taxId: '52-6000915',
    billingAddress: '3430 Court House Dr, Ellicott City, MD 21043',
    contactName: 'Rosa Delgado',
    contactPhone: '(410) 555-0301',
    sites: [
      {
        name: 'Circuit Court Building',
        address: '9250 Bendix Rd, Columbia, MD 21045',
        lat: 39.1876,
        lng: -76.8236,
        accessNotes: 'Security check at the west entrance. Driver must show the hauler permit.',
        gateCode: '7043',
        contactName: 'Security desk',
        contactPhone: '(410) 555-0309',
        assets: [
          { assetType: 'lift_station', label: 'LS-Basement', capacityGallons: 2500, notes: null },
        ],
      },
      {
        name: 'Roads Division Yard',
        address: '7100 Oakland Mills Rd, Columbia, MD 21046',
        lat: 39.1799,
        lng: -76.8384,
        accessNotes: 'Open 6am. Wash bay separator is on the far side of the salt dome.',
        gateCode: '9016',
        contactName: 'Yard foreman',
        contactPhone: '(410) 555-0312',
        assets: [
          {
            assetType: 'grease_trap',
            label: 'Wash bay separator',
            capacityGallons: 2000,
            notes: 'Oil–water separator, not a kitchen trap. Heavier solids.',
          },
        ],
      },
    ],
  },
  {
    name: 'Frederick Senior Living',
    accountNo: 'FSL-007',
    taxId: '52-1993740',
    billingAddress: '1930 Rosemont Ave, Frederick, MD 21702',
    contactName: 'Priya Nair',
    contactPhone: '(301) 555-0402',
    sites: [
      {
        name: 'Rosemont Campus',
        address: '1930 Rosemont Ave, Frederick, MD 21702',
        lat: 39.4326,
        lng: -77.4258,
        accessNotes: 'Residents walk the loop road in the morning. Use the kitchen drive only.',
        gateCode: '5567',
        contactName: 'Priya Nair',
        contactPhone: '(301) 555-0402',
        assets: [
          { assetType: 'grease_trap', label: 'Dining GT', capacityGallons: 1250, notes: null },
          { assetType: 'septic_tank', label: 'ST-Cottages', capacityGallons: 2000, notes: null },
        ],
      },
    ],
  },
  {
    name: 'Silver Spring Transit Authority',
    accountNo: 'SSTA-002',
    taxId: '52-2104488',
    billingAddress: '8401 Colesville Rd, Silver Spring, MD 20910',
    contactName: 'Andre Boone',
    contactPhone: '(301) 555-0511',
    sites: [
      {
        name: 'Colesville Bus Depot',
        address: '8401 Colesville Rd, Silver Spring, MD 20910',
        lat: 38.9959,
        lng: -77.0269,
        accessNotes:
          'Depot is live 4am–1am. Coordinate with dispatch before entering the pit lane.',
        gateCode: '6624',
        contactName: 'Depot dispatch',
        contactPhone: '(301) 555-0514',
        assets: [
          {
            assetType: 'lift_station',
            label: 'LS-Pit',
            capacityGallons: 3000,
            notes: 'Confined space. Two-person entry, no exceptions.',
          },
          { assetType: 'grease_trap', label: 'Canteen GT', capacityGallons: 400, notes: null },
        ],
      },
    ],
  },
  {
    name: 'Towson Family Restaurants',
    accountNo: 'TFR-019',
    taxId: '52-1770233',
    billingAddress: '825 Dulaney Valley Rd, Towson, MD 21204',
    contactName: 'Nick Petrou',
    contactPhone: '(410) 555-0620',
    sites: [
      {
        name: 'Dulaney Valley Diner',
        address: '825 Dulaney Valley Rd, Towson, MD 21204',
        lat: 39.4025,
        lng: -76.6019,
        accessNotes: 'Alley access only, before 10am. Trap is beside the dumpster corral.',
        gateCode: null,
        contactName: 'Nick Petrou',
        contactPhone: '(410) 555-0620',
        assets: [
          { assetType: 'grease_trap', label: 'GT-1', capacityGallons: 750, notes: null },
        ],
      },
      {
        name: 'Loch Raven Grill',
        address: '1401 Taylor Ave, Towson, MD 21286',
        lat: 39.3894,
        lng: -76.5723,
        accessNotes: 'Low canopy at the rear — clearance 11 ft 6 in. Send the small truck.',
        gateCode: '4802',
        contactName: 'Shift lead',
        contactPhone: '(410) 555-0633',
        assets: [
          { assetType: 'grease_trap', label: 'GT-Kitchen', capacityGallons: 500, notes: null },
        ],
      },
    ],
  },
  {
    name: 'Rockville Public Library System',
    accountNo: 'RPLS-006',
    taxId: '52-6001200',
    billingAddress: '21 Maryland Ave, Rockville, MD 20850',
    contactName: 'Helen Ostrowski',
    contactPhone: '(240) 555-0704',
    sites: [
      {
        name: 'Rockville Central Branch',
        address: '21 Maryland Ave, Rockville, MD 20850',
        lat: 39.0842,
        lng: -77.1528,
        accessNotes: 'Garage level P2, clearance 8 ft. Lift station is behind the elevator core.',
        gateCode: '3140',
        contactName: 'Building engineer',
        contactPhone: '(240) 555-0709',
        assets: [
          { assetType: 'lift_station', label: 'LS-P2', capacityGallons: 1200, notes: null },
        ],
      },
    ],
  },
  {
    name: 'Chesapeake Bay Marina Group',
    accountNo: 'CBMG-013',
    taxId: '52-2233901',
    billingAddress: '326 First St, Annapolis, MD 21403',
    contactName: 'Gus Halloran',
    contactPhone: '(410) 555-0810',
    sites: [
      {
        name: 'Eastport Marina',
        address: '326 First St, Annapolis, MD 21403',
        lat: 38.9755,
        lng: -76.4816,
        accessNotes:
          'Pier gate is card access — Gus meets the truck. Hose run is long, bring the 100 ft.',
        gateCode: '2071',
        contactName: 'Gus Halloran',
        contactPhone: '(410) 555-0810',
        assets: [
          { assetType: 'septic_tank', label: 'Pumpout holding', capacityGallons: 3000, notes: null },
        ],
      },
    ],
  },
  {
    name: 'Hagerstown Industrial Park Assoc.',
    accountNo: 'HIPA-021',
    taxId: '52-1660477',
    billingAddress: '14515 Pennsylvania Ave, Hagerstown, MD 21742',
    contactName: 'Wendy Cho',
    contactPhone: '(301) 555-0905',
    sites: [
      {
        name: 'Building C — Shared Facilities',
        address: '14515 Pennsylvania Ave, Hagerstown, MD 21742',
        lat: 39.6786,
        lng: -77.7183,
        accessNotes: 'Long haul out here — schedule as the last stop or the first.',
        gateCode: '7788',
        contactName: 'Wendy Cho',
        contactPhone: '(301) 555-0905',
        assets: [
          { assetType: 'septic_tank', label: 'ST-C1', capacityGallons: 2500, notes: null },
          {
            assetType: 'lift_station',
            label: 'LS-C2',
            capacityGallons: 1800,
            notes: 'Float switch replaced Mar 2026.',
          },
        ],
      },
    ],
  },
];
