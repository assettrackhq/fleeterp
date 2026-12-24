import {
  AlarmClock,
  BadgeDollarSign,
  Banknote,
  Boxes,
  BuildingComplex,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  Contact,
  Cpu,
  CreditCard,
  FileMinus,
  FileText,
  Handshake,
  Hourglass,
  Layers,
  type LucideIcon,
  MapPin,
  Network,
  Package,
  PackagePlus,
  PowerOff,
  Radio,
  RadioTower,
  ReceiptText,
  Repeat,
  SignalHigh,
  Table,
  Tags,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react';

/**
 * Every icon the catalogue is allowed to name.
 *
 * Metadata names an icon as a string, because the catalogue is data in a
 * database rather than code — but lucide's own `icons` map is 1,600 glyphs, and
 * importing it to look one up shipped 607 kB (159 kB gzipped) of the bundle for
 * the fifteen the application draws. Naming them individually lets the bundler
 * drop the rest.
 *
 * So this list and the server have to agree, and `lucideIcon.test.ts` is what
 * makes them: it reads every icon name out of the API's catalogue and its
 * report definitions, and fails if one of them is missing here — which is how
 * the asset audit's ClipboardCheck was found drawing a table.
 */
export const LUCIDE_ICONS = {
  AlarmClock,
  BadgeDollarSign,
  Banknote,
  Boxes,
  BuildingComplex,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  Contact,
  Cpu,
  CreditCard,
  FileMinus,
  FileText,
  Handshake,
  Hourglass,
  Layers,
  MapPin,
  Network,
  Package,
  PackagePlus,
  PowerOff,
  Radio,
  RadioTower,
  ReceiptText,
  Repeat,
  SignalHigh,
  Table,
  Tags,
  Truck,
  Warehouse,
  Wrench,
} satisfies Record<string, LucideIcon>;

export const resolveLucideIcon = (name: string): LucideIcon => {
  const icon = LUCIDE_ICONS[name as keyof typeof LUCIDE_ICONS];

  // Otherwise a name nothing answers to is silent: the menu quietly draws a
  // generic table. Lucide renamed Building2 to BuildingComplex exactly once,
  // and that is how it was found.
  if (icon === undefined && import.meta.env.DEV) {
    console.warn(
      `No icon named "${name}" in LUCIDE_ICONS — falling back to Table`,
    );
  }

  return icon ?? Table;
};
