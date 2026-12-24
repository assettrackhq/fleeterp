import { eq, inArray } from 'drizzle-orm';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { contract } from '#/db/schema/contract';
import { creditNote } from '#/db/schema/creditNote';
import {
  customer,
  customerContact,
  customerDivision,
} from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import { jobForm } from '#/db/schema/jobForm';
import {
  assetLocation,
  assetName,
  assetType,
  priceLevel,
  simCardProvider,
  simCardType,
} from '#/db/schema/masterData';
import { fieldMetadata, objectMetadata, view } from '#/db/schema/metadata';
import { payment } from '#/db/schema/payment';
import { product } from '#/db/schema/product';
import { quotation } from '#/db/schema/quotation';
import { role } from '#/db/schema/role';
import {
  simCardActivation,
  simCardDeactivation,
  simCardReceive,
} from '#/db/schema/simBatch';
import { simCard } from '#/db/schema/simCard';
import { subscription } from '#/db/schema/subscription';
import { taskType } from '#/db/schema/taskType';
import { seedRoles } from '#/modules/role/seedRoles';
import { seedCatalogue } from './seedCatalogue';
import { createRandom, insertInChunks, pad, pick } from './seedHelpers';
import {
  ASSET_TYPE_NAMES,
  seedLookups,
  TASK_TYPES as TASK_TYPE_SEEDS,
} from './seedLookups';
import { seedProfile } from './seedProfile';
import { seedReceivables } from './seedReceivables';
import { loadSeedCustomers, seedSales } from './seedSales';

/**
 * Seeds the metadata catalogue for one workspace, plus its views and a set of
 * demo records. It does not create users or organisations — Better Auth owns
 * those tables, and an account is created by an administrator.
 *
 * Field names, labels and every status value come from the legacy system,
 * because they are what the business already calls things.
 *
 * Idempotent: an already-seeded workspace keeps its catalogue and its records.
 * `SEED_RESET=1` drops both first, which is what to run after changing the
 * shape of an object.
 *
 * Run: WORKSPACE_ID=<organization id> [SEED_CUSTOMERS=250] pnpm db:seed
 */
const workspaceId = process.env.WORKSPACE_ID;

if (workspaceId === undefined) {
  console.error('Set WORKSPACE_ID to the Better Auth organization id first.');
  process.exit(1);
}

// Enough rows that the virtualised table, the cursor pagination and the
// prefetch-on-scroll are actually exercised by a local run. The live system
// holds about 20,000 assets, so this is still the small end.
const customerCount = Number(process.env.SEED_CUSTOMERS ?? 250);
const assetsPerCustomer = 3;
const jobFormCount = Number(process.env.SEED_JOB_FORMS ?? 180);
const simCardCount = Number(process.env.SEED_SIM_CARDS ?? 400);
// The first few customers are the resellers others are billed through.
const resellerCount = 8;

const PREFIXES = [
  'Highlands',
  'Coastal',
  'Pacific',
  'Momase',
  'Niugini',
  'Ramu',
  'Sepik',
  'Bougainville',
  'Kokoda',
  'Morobe',
];
const TRADES = [
  'Logistics',
  'Haulage',
  'Mining Services',
  'Civil',
  'Freight',
  'Transport',
  'Plant Hire',
  'Agriculture',
  'Fisheries',
  'Security',
];
const SUFFIXES = ['Ltd', 'Pty Ltd', 'Group', 'Holdings', 'Enterprises'];
// Each town with the province it is in: a PNG reader notices "Goroka, NCD".
const PROVINCE_OF = {
  'Port Moresby': 'NCD',
  Lae: 'Morobe',
  'Mount Hagen': 'Western Highlands',
  Madang: 'Madang',
  Kokopo: 'East New Britain',
  Tabubil: 'Western',
  Goroka: 'Eastern Highlands',
  Wewak: 'East Sepik',
} as const;
const TOWNS = Object.keys(PROVINCE_OF) as (keyof typeof PROVINCE_OF)[];
// Lots and sections, not suburbs, so any street reads right in any town.
const STREETS = [
  'Portion 1573',
  'Section 24, Allotment 8',
  'Lot 8, Main Street',
  'Allotment 12, Section 40',
  'Portion 402',
  'Section 51, Allotment 3',
];
const FIRST_NAMES = [
  'John',
  'Mary',
  'Peter',
  'Grace',
  'Steven',
  'Anna',
  'Paul',
  'Rachel',
  'Michael',
  'Esther',
];
const LAST_NAMES = [
  'Awabu',
  'Kaupa',
  'Sialis',
  'Tovue',
  'Wari',
  'Nanau',
  'Bogan',
  'Kiap',
  'Mendi',
  'Kila',
];
const DEVICES = [
  'Atrack AL300',
  'Teltonika FMB920',
  'Queclink GV75',
  'Ruptela FM-Eco4',
  'Atrack AK7',
  'Teltonika FMC130',
  'Streamax X3-H0402',
];
const VEHICLES = [
  'Hilux',
  'Land Cruiser',
  'Ranger',
  'Canter',
  'Prime Mover',
  'Excavator',
  'Water Truck',
  'Bus',
];
const PLATE_PREFIXES = ['BAA', 'BCF', 'BHI', 'LAE', 'POM', 'CBA'];
const DIVISIONS = [
  'Oktedimine',
  'POM Depot',
  'Lae Yard',
  'Highlands Fleet',
  'Marine',
];

// Weighted by repetition, and `as const` so the column's enum type is kept.
// The live tenant is 37 potential / 654 active / 290 nonactive.
const CUSTOMER_STATUSES = [
  'active',
  'active',
  'active',
  'active',
  'nonactive',
  'nonactive',
  'potential',
] as const;
const REFERRED_BY = [
  'none',
  'none',
  'customer',
  'friend',
  'google',
  'sign',
  'other',
] as const;
// The rows `seedLookups` writes, weighted towards what the live tenant holds
// most of.
const PRICE_LEVELS = [
  'Retail',
  'Retail',
  'Retail',
  'Level 2',
  'Level 3',
  'Level 4',
  'Level 5',
];
const ASSET_TYPES = [
  'Standard Tracker',
  'Standard Tracker',
  ...ASSET_TYPE_NAMES,
];
const TECHNICIANS = [
  'John Paul Awabu',
  'Mark Kila',
  'Peter Sialis',
  'Grace Tovue',
  'Steven Wari',
];
const TASK_TYPES = [
  'New Installation',
  ...TASK_TYPE_SEEDS.map((taskType) => taskType.name),
];
// Weighted the way the live system actually looks: 11,419 completed forms
// against 110 open ones.
const JOB_FORM_STATUSES = [
  'completed',
  'completed',
  'completed',
  'completed',
  'completed',
  'prepared',
  'programmed',
  'signed',
] as const;
const CHECKLIST_ITEMS = [
  'dashLights',
  'stereo',
  'engineLight',
  'airCon',
  'indicators',
  'horn',
  'centralLocking',
  'interiorLight',
  'windows',
  'brakeLight',
];
// Blank 39 · Active 13,786 · Deactivate 2,549 in the live tenant.
const SIM_STATUSES = [
  'active',
  'active',
  'active',
  'active',
  'active',
  'deactivate',
  'blank',
] as const;
// The two carriers the live tenant buys from, with the mailing lists that make
// a batch request send itself.
const PROVIDER_SEEDS = [
  {
    name: 'Digicel',
    contactName: 'Corporate Sales',
    contactNo: '67576000000',
    contactEmail: 'corporate@digicel.example',
    activationEmail: 'm2m.activations@digicel.example',
    activationCcEmails: [
      'accounts@acme-tracking.example',
      'operations@acme-tracking.example',
    ],
    deactivationEmail: 'm2m.deactivations@digicel.example',
    deactivationCcEmails: ['accounts@acme-tracking.example'],
  },
  {
    name: 'Vodafone',
    contactName: 'Business Care',
    contactNo: '67572000000',
    contactEmail: 'business@vodafone.example',
    activationEmail: 'iot.activations@vodafone.example',
    activationCcEmails: ['accounts@acme-tracking.example'],
    deactivationEmail: 'iot.deactivations@vodafone.example',
    deactivationCcEmails: ['accounts@acme-tracking.example'],
  },
];

// A type belongs to one provider and carries the unit price the batch
// documents multiply by their quantity.
const SIM_TYPE_SEEDS = [
  { name: '50MB Tracking', provider: 'Digicel', amountMicros: 16_500_000 },
  { name: '100MB Tracking', provider: 'Digicel', amountMicros: 27_500_000 },
  { name: 'D Blank Sim', provider: 'Digicel', amountMicros: 5_000_000 },
  { name: 'V Tracking SIM', provider: 'Vodafone', amountMicros: 18_000_000 },
];

const plate = (random: () => number): string =>
  `${pick(PLATE_PREFIXES, random)} ${pad(Math.floor(random() * 1000), 3)}`;

type LookupRow = { id: string; name: string };

type MasterData = WorkspaceLookups & {
  assetNames: LookupRow[];
  assetLocations: LookupRow[];
  providers: LookupRow[];
  simTypes: (LookupRow & { providerId: string })[];
};

type WorkspaceLookups = {
  priceLevels: LookupRow[];
  assetTypes: LookupRow[];
  taskTypes: LookupRow[];
};

/** Written with the workspace by `seedLookups`, so only ever read here. */
const loadWorkspaceLookups = async (): Promise<WorkspaceLookups> => ({
  priceLevels: await db
    .select({ id: priceLevel.id, name: priceLevel.name })
    .from(priceLevel)
    .where(eq(priceLevel.workspaceId, workspaceId)),
  assetTypes: await db
    .select({ id: assetType.id, name: assetType.name })
    .from(assetType)
    .where(eq(assetType.workspaceId, workspaceId)),
  taskTypes: await db
    .select({ id: taskType.id, name: taskType.name })
    .from(taskType)
    .where(eq(taskType.workspaceId, workspaceId)),
});

const lookupId = (rows: LookupRow[], name: string): string => {
  const row = rows.find((candidate) => candidate.name === name);

  if (row === undefined) throw new Error(`No lookup row named "${name}"`);

  return row.id;
};

/**
 * The catalogues come first: an asset cannot name its model until the model is
 * a row. Every generator below reads its ids from here rather than writing a
 * string, which is the whole point of the change.
 */
const seedMasterData = async (): Promise<MasterData> => {
  const assetNames = await db
    .insert(assetName)
    .values(
      DEVICES.map((name, index) => ({
        workspaceId,
        recordNumber: `TP-AN${pad(index + 1, 5)}`,
        name,
      })),
    )
    .returning({ id: assetName.id, name: assetName.name });

  const assetLocations = await db
    .insert(assetLocation)
    .values(
      TOWNS.map((name, index) => ({
        workspaceId,
        recordNumber: `TP-AL${pad(index + 1, 5)}`,
        name,
      })),
    )
    .returning({ id: assetLocation.id, name: assetLocation.name });

  const providers = await db
    .insert(simCardProvider)
    .values(
      PROVIDER_SEEDS.map((provider, index) => ({
        workspaceId,
        recordNumber: `TP-SP${pad(index + 1, 5)}`,
        ...provider,
      })),
    )
    .returning({ id: simCardProvider.id, name: simCardProvider.name });

  const simTypes = await db
    .insert(simCardType)
    .values(
      SIM_TYPE_SEEDS.map((type, index) => ({
        workspaceId,
        recordNumber: `TP-ST${pad(index + 1, 5)}`,
        name: type.name,
        providerId: lookupId(providers, type.provider),
        price: { amountMicros: type.amountMicros, currencyCode: 'PGK' },
      })),
    )
    .returning({
      id: simCardType.id,
      name: simCardType.name,
      providerId: simCardType.providerId,
    });

  console.log(
    `Seeded master data: ${assetNames.length} asset names, ${assetLocations.length} locations, ${providers.length} SIM providers, ${simTypes.length} SIM types`,
  );

  return {
    assetNames,
    assetLocations,
    providers,
    simTypes,
    ...(await loadWorkspaceLookups()),
  };
};

const loadMasterData = async (): Promise<MasterData> => ({
  ...(await loadWorkspaceLookups()),
  assetNames: await db
    .select({ id: assetName.id, name: assetName.name })
    .from(assetName)
    .where(eq(assetName.workspaceId, workspaceId)),
  assetLocations: await db
    .select({ id: assetLocation.id, name: assetLocation.name })
    .from(assetLocation)
    .where(eq(assetLocation.workspaceId, workspaceId)),
  providers: await db
    .select({ id: simCardProvider.id, name: simCardProvider.name })
    .from(simCardProvider)
    .where(eq(simCardProvider.workspaceId, workspaceId)),
  simTypes: await db
    .select({
      id: simCardType.id,
      name: simCardType.name,
      providerId: simCardType.providerId,
    })
    .from(simCardType)
    .where(eq(simCardType.workspaceId, workspaceId)),
});

const ensureMasterData = async (): Promise<MasterData> => {
  const [existing] = await db
    .select({ id: assetName.id })
    .from(assetName)
    .where(eq(assetName.workspaceId, workspaceId))
    .limit(1);

  if (existing === undefined) return seedMasterData();

  console.log('Master data already present');

  return loadMasterData();
};

/**
 * Divisions belong to the customer that has them, so an asset's division has to
 * be one of its own customer's — which is exactly what free text could not
 * guarantee and what this returns a map for.
 */
const seedCustomerDivisions = async (
  customers: { id: string }[],
): Promise<Map<string, string[]>> => {
  const random = createRandom(20260919);
  let sequence = 0;

  const rows = customers.flatMap((owner) => {
    const count = Math.floor(random() * 3);
    const start = Math.floor(random() * DIVISIONS.length);

    return Array.from({ length: count }, (_, index) => {
      sequence += 1;

      return {
        workspaceId,
        recordNumber: `TP-CD${pad(sequence, 5)}`,
        customerId: owner.id,
        // Consecutive names from a rotating start, so one customer never gets
        // the same division twice.
        name: DIVISIONS[(start + index) % DIVISIONS.length] ?? 'Head Office',
        notes: null,
      };
    });
  });

  const inserted: { id: string; customerId: string }[] = [];

  await insertInChunks(rows, async (chunk) => {
    const returned = await db.insert(customerDivision).values(chunk).returning({
      id: customerDivision.id,
      customerId: customerDivision.customerId,
    });

    inserted.push(...returned);
  });

  console.log(`Seeded ${inserted.length} customer divisions`);

  const byCustomer = new Map<string, string[]>();

  for (const row of inserted) {
    byCustomer.set(row.customerId, [
      ...(byCustomer.get(row.customerId) ?? []),
      row.id,
    ]);
  }

  return byCustomer;
};

const seedCustomers = async (master: MasterData) => {
  const random = createRandom(20260915);
  // Two customers with one name make every picker and search ambiguous; there
  // are 500 combinations for 250 customers, so drawing again always ends.
  const usedNames = new Set<string>();
  const uniqueName = (): string => {
    const name = `${pick(PREFIXES, random)} ${pick(TRADES, random)} ${pick(SUFFIXES, random)}`;

    if (usedNames.has(name)) return uniqueName();

    usedNames.add(name);

    return name;
  };

  const customerRows = Array.from({ length: customerCount }, (_, index) => {
    const town = pick(TOWNS, random);
    const isReseller = index < resellerCount;
    const businessName = `${uniqueName()}${isReseller ? ' (Reseller)' : ''}`;
    const slug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '');

    return {
      workspaceId,
      recordNumber: `TP-C${pad(index + 1, 6)}`,
      externalRef: random() > 0.7 ? pad(Math.floor(random() * 1e8), 8) : null,
      businessName,
      firstName: pick(FIRST_NAMES, random),
      lastName: pick(LAST_NAMES, random),
      status: isReseller
        ? ('active' as const)
        : pick(CUSTOMER_STATUSES, random),
      isReseller: isReseller ? ('yes' as const) : ('no' as const),
      email: `ops@${slug.slice(0, 18)}.example`,
      phone: `675${pad(Math.floor(random() * 90000000) + 10000000, 8)}`,
      address: pick(STREETS, random),
      address2: `${town}, ${PROVINCE_OF[town]}`,
      city: town,
      state: 'PNG',
      zip: pad(Math.floor(random() * 900) + 100, 3),
      referredBy: pick(REFERRED_BY, random),
      priceLevelId: lookupId(master.priceLevels, pick(PRICE_LEVELS, random)),
      paymentTerm: pick([26, 26, 26, 14, 30], random),
      gst: random() > 0.15,
      taxNumber: `5${pad(Math.floor(random() * 100000000), 9)}`,
      notes: null,
    };
  });

  const customers = await db
    .insert(customer)
    .values(customerRows)
    .returning({ id: customer.id });

  console.log(`Seeded ${customers.length} customers`);

  // Roughly one customer in six is billed through a reseller, which is what
  // makes the self-referencing relation visible on the list screen.
  const resellerIds = customers.slice(0, resellerCount).map((row) => row.id);
  const billedThrough = customers
    .slice(resellerCount)
    .filter(() => random() > 0.82);

  for (const target of billedThrough) {
    await db
      .update(customer)
      .set({ resellerId: pick(resellerIds, random) })
      .where(eq(customer.id, target.id));
  }

  console.log(`Linked ${billedThrough.length} customers to a reseller`);

  // Contacts exist on a customer that has someone to call; the legacy form
  // allows up to five.
  const contactRows = customers.flatMap((owner, index) =>
    Array.from({ length: Math.floor(random() * 3) }, (_, contactIndex) => ({
      workspaceId,
      recordNumber: `TP-CC${pad(index * 5 + contactIndex + 1, 6)}`,
      customerId: owner.id,
      name: `${pick(FIRST_NAMES, random)} ${pick(LAST_NAMES, random)}`,
      position: pick(
        ['Fleet Manager', 'Operations', 'Accounts', 'Workshop', 'Director'],
        random,
      ),
      phone: `675${pad(Math.floor(random() * 90000000) + 10000000, 8)}`,
      extension:
        random() > 0.75 ? pad(Math.floor(random() * 900) + 100, 3) : null,
      email: `contact${index}${contactIndex}@example.com`,
    })),
  );

  await insertInChunks(contactRows, (chunk) =>
    db.insert(customerContact).values(chunk),
  );

  console.log(`Seeded ${contactRows.length} customer contacts`);

  return customers;
};

type AssetSeedContext = {
  master: MasterData;
  random: () => number;
  now: number;
};

const buildAssetRow = (
  context: AssetSeedContext,
  customerId: string,
  divisionIds: string[],
  sequence: number,
): typeof asset.$inferInsert => {
  const { master, random, now } = context;
  const isStock = sequence % 4 === 0;
  const installedAt = isStock
    ? null
    : new Date(now - Math.floor(random() * 900) * 86400000);
  // Not every asset carries a SIM: a laminate job and a personal tracker do
  // not, and that is what makes the SIM-on-asset report show gaps.
  const hasSim = random() > 0.15;
  const provider = random() > 0.25 ? 'Digicel' : 'Vodafone';

  return {
    workspaceId,
    recordNumber: `TP-A${pad(sequence, 6)}`,
    assetTypeId: lookupId(master.assetTypes, pick(ASSET_TYPES, random)),
    customerId: isStock ? null : customerId,
    assetNameId: pick(master.assetNames, random).id,
    vehicleRefName: isStock
      ? null
      : `${plate(random)} ${pick(VEHICLES, random)}`,
    assetLocationId: isStock
      ? lookupId(master.assetLocations, 'Port Moresby')
      : null,
    lastStockLocationId: pick(master.assetLocations, random).id,
    customerDivisionId:
      !isStock && divisionIds.length > 0 && random() > 0.4
        ? pick(divisionIds, random)
        : null,
    imei: `35${pad(Math.floor(random() * 1000000000000) + 1, 13)}`,
    serialNumber: `SN${pad(sequence, 8)}`,
    // The ICCID as the carrier issues it — 19 digits behind 8967503.
    simCardIccid: hasSim
      ? `8967503${pad(1000000000 + sequence, 10)}${sequence % 10}`
      : null,
    mobileNo: hasSim ? `675${pad(70000000 + sequence, 8)}` : null,
    simProviderId: hasSim ? lookupId(master.providers, provider) : null,
    status: isStock ? 'in_stock' : 'installed',
    purchaseDate: new Date(now - Math.floor(random() * 1200) * 86400000),
    warrantyEndDate: new Date(now + Math.floor(random() * 240 - 30) * 86400000),
    installedAt,
    lastServiceAt:
      random() > 0.4 && installedAt !== null
        ? new Date(installedAt.getTime() + 86400000 * (30 + random() * 400))
        : null,
    notes: null,
    properties: {},
  };
};

const seedAssets = async (
  customers: { id: string }[],
  master: MasterData,
  divisionsByCustomer: Map<string, string[]>,
) => {
  const context: AssetSeedContext = {
    master,
    random: createRandom(20260918),
    now: Date.now(),
  };

  const assetRows = customers.flatMap((owner, customerIndex) =>
    Array.from({ length: assetsPerCustomer }, (_, assetIndex) =>
      buildAssetRow(
        context,
        owner.id,
        divisionsByCustomer.get(owner.id) ?? [],
        customerIndex * assetsPerCustomer + assetIndex + 1,
      ),
    ),
  );

  await insertInChunks(assetRows, (chunk) => db.insert(asset).values(chunk));

  console.log(`Seeded ${assetRows.length} assets`);
};

const seedJobForms = async (master: MasterData) => {
  const random = createRandom(20260916);
  const now = Date.now();

  const customers = await db
    .select({ id: customer.id })
    .from(customer)
    .where(eq(customer.workspaceId, workspaceId));
  const assets = await db
    .select({ id: asset.id })
    .from(asset)
    .where(eq(asset.workspaceId, workspaceId));

  const rows = Array.from({ length: jobFormCount }, (_, index) => {
    const status = pick(JOB_FORM_STATUSES, random);
    const jobDate = new Date(now - Math.floor(random() * 540) * 86400000);
    const technician = pick(TECHNICIANS, random);
    const task = pick(TASK_TYPES, random);
    const startHour = 7 + Math.floor(random() * 10);

    return {
      workspaceId,
      recordNumber: `TP-JB${pad(index + 1, 6)}`,
      type: random() > 0.92 ? ('tinting' as const) : ('tracking' as const),
      status,
      taskTypeId: lookupId(master.taskTypes, task),
      otherTask: task === 'Other Task' ? 'Customer-requested check' : null,
      jobDate,
      startTime: `${pad(startHour, 2)}:${pad(Math.floor(random() * 60), 2)}`,
      technician,
      customerId: customers[Math.floor(random() * customers.length)]?.id,
      vehicleNo: plate(random),
      makeModel: `${pick(['Toyota', 'Isuzu', 'Ford', 'Mitsubishi'], random)} ${pick(VEHICLES, random)}`,
      colour: pick(['White', 'Silver', 'Blue', 'Green', 'Black'], random),
      vehicleYear: String(2012 + Math.floor(random() * 14)),
      transmission: pick(['na', 'automatic', 'manual'] as const, random),
      oldAssetId:
        random() > 0.6
          ? assets[Math.floor(random() * assets.length)]?.id
          : null,
      newAssetId: assets[Math.floor(random() * assets.length)]?.id ?? null,
      // Every item passes on most forms; the occasional failure is what makes
      // the checklist worth keeping at all.
      checklists: Object.fromEntries(
        CHECKLIST_ITEMS.map((item) => [item, random() > 0.05]),
      ),
      details: {},
      trackerMl:
        random() > 0.7 ? `ML${pad(Math.floor(random() * 9999), 4)}` : null,
      stickerSupplied: random() > 0.35,
      authorizationName: technician,
      clientName: `${pick(FIRST_NAMES, random)} ${pick(LAST_NAMES, random)}`,
      commissionedBy: pick(TECHNICIANS, random),
      installEndAt: new Date(
        jobDate.getTime() + (startHour + 1 + random() * 4) * 3600000,
      ),
      completedAt: status === 'completed' ? jobDate : null,
      notes: null,
    };
  });

  await insertInChunks(rows, (chunk) => db.insert(jobForm).values(chunk));

  console.log(`Seeded ${rows.length} job forms`);
};

const seedSimCards = async (master: MasterData) => {
  const random = createRandom(20260917);
  const now = Date.now();

  // Fitted SIMs take the ICCID of the asset they are in, so the SIM-on-asset
  // report has something to match on — that string match is how the legacy
  // system joins the two.
  const assets = await db
    .select({ id: asset.id, simCardIccid: asset.simCardIccid })
    .from(asset)
    .where(eq(asset.workspaceId, workspaceId));
  const fittable = assets.filter((row) => row.simCardIccid !== null);

  const rows = Array.from({ length: simCardCount }, (_, index) => {
    const status = pick(SIM_STATUSES, random);
    const serialSequence = 1007152215 + index;
    const receivedAt = new Date(now - Math.floor(random() * 900) * 86400000);
    const activatedAt =
      status === 'blank'
        ? null
        : new Date(receivedAt.getTime() + 86400000 * (1 + random() * 20));
    const fittedTo =
      status === 'active' && fittable.length > 0
        ? fittable[Math.floor(random() * fittable.length)]
        : undefined;
    // The type decides the carrier and the price; picking them separately is
    // how a "Vodafone / 50MB Tracking (Digicel)" row happens.
    const simType = pick(master.simTypes, random);

    return {
      workspaceId,
      recordNumber: `TP-SIM${pad(index + 1, 6)}`,
      serialNumber: `P${serialSequence}`,
      // The carrier's own scheme: issuer prefix, then the serial, then a check
      // digit — 19 digits, which is an ICCID rather than an IMEI.
      iccid: fittedTo?.simCardIccid ?? `8967503${serialSequence}${index % 10}`,
      msisdn: `675${pad(70000000 + index, 8)}`,
      providerId: simType.providerId,
      simTypeId: simType.id,
      price: { amountMicros: 16_500_000, currencyCode: 'PGK' },
      status,
      receivedAt,
      activatedAt,
      deactivatedAt:
        status === 'deactivate'
          ? new Date(now - Math.floor(random() * 120) * 86400000)
          : null,
      // An active SIM is in a device; a blank one is on a shelf.
      assetId: fittedTo?.id ?? null,
      notes: null,
    };
  });

  await insertInChunks(rows, (chunk) => db.insert(simCard).values(chunk));

  console.log(`Seeded ${rows.length} SIM cards`);
};

/**
 * The batch documents behind the stock: a purchase waiting to be posted, two
 * that have been, and the carrier requests the active and deactivated SIMs came
 * through. The unposted one is deliberate — it is the work queue the list
 * screen opens on, and the only way to see what posting does.
 */
const seedSimBatches = async (master: MasterData) => {
  const random = createRandom(20260918);
  const now = Date.now();
  const simType = master.simTypes[0];

  if (simType === undefined) return;

  const money = (amount: number) => ({
    amountMicros: amount * 1_000_000,
    currencyCode: 'PGK',
  });

  const receives = await db
    .insert(simCardReceive)
    .values([
      {
        workspaceId,
        recordNumber: 'TP-SIMRV000001',
        name: 'DIGICEL DELIVERY',
        description: 'POM',
        status: 'posted' as const,
        receiveDate: new Date(now - 240 * 86400000),
        providerId: simType.providerId,
        simTypeId: simType.id,
        prefix: 'P',
        batchStartNumber: '1007152215',
        batchQty: 300,
        batchEndNumber: 'P1007152514',
        price: money(16.5),
        total: money(16.5 * 300),
        postedAt: new Date(now - 239 * 86400000),
      },
      {
        workspaceId,
        recordNumber: 'TP-SIMRV000002',
        name: 'DIGICEL DELIVERY',
        description: 'LAE',
        status: 'unposted' as const,
        receiveDate: new Date(now - 3 * 86400000),
        providerId: simType.providerId,
        simTypeId: simType.id,
        prefix: 'P',
        batchStartNumber: '1007160000',
        batchQty: 50,
        batchEndNumber: 'P1007160049',
        price: money(16.5),
        total: money(16.5 * 50),
      },
    ])
    .returning({ id: simCardReceive.id });

  const activations = await db
    .insert(simCardActivation)
    .values(
      ['activated', 'activated', 'emailed', 'request'].map((status, index) => ({
        workspaceId,
        recordNumber: `TP-SIMAC${pad(index + 1, 6)}`,
        name: 'REQUEST FOR ACTIVATION',
        description: index % 2 === 0 ? 'POM' : 'LAE',
        status: status as 'activated',
        requestDate: new Date(now - (200 - index * 40) * 86400000),
        activationDate:
          status === 'activated'
            ? new Date(now - (198 - index * 40) * 86400000)
            : null,
        emailedAt:
          status === 'request'
            ? null
            : new Date(now - (199 - index * 40) * 86400000),
        providerId: simType.providerId,
        simTypeId: simType.id,
        batchQty: 30,
        price: money(16.5),
        total: money(16.5 * 30),
      })),
    )
    .returning({ id: simCardActivation.id });

  const [deactivation] = await db
    .insert(simCardDeactivation)
    .values({
      workspaceId,
      recordNumber: 'TP-SIMDE000001',
      name: 'REQUEST FOR DEACTIVATION',
      description: 'POM',
      status: 'deactivated' as const,
      requestDate: new Date(now - 60 * 86400000),
      deactivationDate: new Date(now - 58 * 86400000),
      emailedAt: new Date(now - 59 * 86400000),
      providerId: simType.providerId,
      simTypeId: simType.id,
      batchQty: 20,
      price: money(16.5),
      total: money(16.5 * 20),
    })
    .returning({ id: simCardDeactivation.id });

  // The stock points back at the paperwork it came through, which is what makes
  // a SIM's history readable from its own detail page.
  const sims = await db
    .select({ id: simCard.id, status: simCard.status })
    .from(simCard)
    .where(eq(simCard.workspaceId, workspaceId));

  const posted = receives[0];

  if (posted !== undefined) {
    await db
      .update(simCard)
      .set({ simCardReceiveId: posted.id })
      .where(eq(simCard.workspaceId, workspaceId));
  }

  const activatedBatches = activations.slice(0, 2);

  for (const sim of sims) {
    if (sim.status === 'blank' || activatedBatches.length === 0) continue;

    const batch =
      activatedBatches[Math.floor(random() * activatedBatches.length)];

    await db
      .update(simCard)
      .set({
        simCardActivationId: batch?.id ?? null,
        simCardDeactivationId:
          sim.status === 'deactivate' ? (deactivation?.id ?? null) : null,
      })
      .where(eq(simCard.id, sim.id));
  }

  console.log(
    `Seeded ${receives.length} receive, ${activations.length} activation and 1 deactivation batches`,
  );
};

/**
 * Changing an object's shape changes its metadata, and metadata is seeded once.
 * Rather than teaching the seed to diff a catalogue it does not own at runtime,
 * `SEED_RESET=1` throws this workspace's demo data away and starts again.
 */
const reset = async () => {
  const objects = await db
    .select({ id: objectMetadata.id })
    .from(objectMetadata)
    .where(eq(objectMetadata.workspaceId, workspaceId));

  // Order matters: a RESTRICT foreign key (an asset's model, a SIM type's
  // provider) refuses to let the catalogue go while something still points at
  // it, so the records go first.
  await db.delete(simCard).where(eq(simCard.workspaceId, workspaceId));
  // After the SIMs: a posted receive is what a SIM points at, under RESTRICT.
  await db
    .delete(simCardReceive)
    .where(eq(simCardReceive.workspaceId, workspaceId));
  await db
    .delete(simCardActivation)
    .where(eq(simCardActivation.workspaceId, workspaceId));
  await db
    .delete(simCardDeactivation)
    .where(eq(simCardDeactivation.workspaceId, workspaceId));
  // The sales documents go before their lines' products and before the
  // customers they point at under RESTRICT. Each line table is ON DELETE
  // CASCADE from its document, so the documents are enough.
  await db.delete(quotation).where(eq(quotation.workspaceId, workspaceId));
  // What was paid and taken back points at the invoices under RESTRICT.
  await db.delete(payment).where(eq(payment.workspaceId, workspaceId));
  await db.delete(creditNote).where(eq(creditNote.workspaceId, workspaceId));
  await db.delete(invoice).where(eq(invoice.workspaceId, workspaceId));
  await db.delete(contract).where(eq(contract.workspaceId, workspaceId));
  await db
    .delete(subscription)
    .where(eq(subscription.workspaceId, workspaceId));
  await db.delete(product).where(eq(product.workspaceId, workspaceId));
  await db.delete(jobForm).where(eq(jobForm.workspaceId, workspaceId));
  await db.delete(asset).where(eq(asset.workspaceId, workspaceId));
  await db
    .delete(customerContact)
    .where(eq(customerContact.workspaceId, workspaceId));
  await db
    .delete(customerDivision)
    .where(eq(customerDivision.workspaceId, workspaceId));
  await db.delete(customer).where(eq(customer.workspaceId, workspaceId));
  await db.delete(simCardType).where(eq(simCardType.workspaceId, workspaceId));
  await db
    .delete(simCardProvider)
    .where(eq(simCardProvider.workspaceId, workspaceId));
  await db.delete(assetName).where(eq(assetName.workspaceId, workspaceId));
  await db
    .delete(assetLocation)
    .where(eq(assetLocation.workspaceId, workspaceId));
  // Seeded with the workspace, but reset with the demo data that points at
  // them: `seedLookups` writes them again below.
  await db.delete(priceLevel).where(eq(priceLevel.workspaceId, workspaceId));
  await db.delete(assetType).where(eq(assetType.workspaceId, workspaceId));
  await db.delete(taskType).where(eq(taskType.workspaceId, workspaceId));

  // A role's object overrides cascade away with the objects below, which would
  // leave the roles themselves granting their defaults only — so they go too,
  // and are seeded again with the catalogue.
  await db.delete(role).where(eq(role.workspaceId, workspaceId));

  if (objects.length > 0) {
    const ids = objects.map((object) => object.id);

    await db.delete(view).where(inArray(view.objectMetadataId, ids));
    await db
      .delete(fieldMetadata)
      .where(inArray(fieldMetadata.objectMetadataId, ids));
    await db.delete(objectMetadata).where(inArray(objectMetadata.id, ids));
  }

  console.log(
    'Reset: catalogue, roles, lookups, views and demo records dropped',
  );
};

const seed = async () => {
  if (process.env.SEED_RESET === '1') await reset();

  // seedCatalogue skips the objects that already exist, so it runs every time:
  // that is how a new module reaches an existing workspace.
  await seedCatalogue(workspaceId);
  await seedRoles(workspaceId);
  await seedLookups(workspaceId);
  await seedProfile(workspaceId);

  const master = await ensureMasterData();

  const [existingCustomer] = await db
    .select({ id: customer.id })
    .from(customer)
    .where(eq(customer.workspaceId, workspaceId))
    .limit(1);

  if (existingCustomer === undefined) {
    const customers = await seedCustomers(master);
    const divisions = await seedCustomerDivisions(customers);

    await seedAssets(customers, master, divisions);
  } else {
    console.log('Customers and assets already present');
  }

  const [existingJobForm] = await db
    .select({ id: jobForm.id })
    .from(jobForm)
    .where(eq(jobForm.workspaceId, workspaceId))
    .limit(1);

  if (existingJobForm === undefined) {
    await seedJobForms(master);
  } else {
    console.log('Job forms already present');
  }

  const [existingSimCard] = await db
    .select({ id: simCard.id })
    .from(simCard)
    .where(eq(simCard.workspaceId, workspaceId))
    .limit(1);

  if (existingSimCard === undefined) {
    await seedSimCards(master);
    await seedSimBatches(master);
  } else {
    console.log('SIM cards already present');
  }

  const [existingProduct] = await db
    .select({ id: product.id })
    .from(product)
    .where(eq(product.workspaceId, workspaceId))
    .limit(1);

  if (existingProduct === undefined) {
    await seedSales(workspaceId, await loadSeedCustomers(workspaceId));
    await seedReceivables(workspaceId);
  } else {
    console.log('Products and sales documents already present');
  }

  console.log('Seed complete.');
  process.exit(0);
};

void seed();
