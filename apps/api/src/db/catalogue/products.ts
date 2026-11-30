import type { SeedObject } from './fields';
import {
  auditFields,
  idField,
  lookupRelation,
  recordNumberField,
} from './fields';
import { uomOptions } from './options';

/**
 * The product master — what a quotation, an invoice, a contract and a
 * subscription put on their lines.
 *
 * Observed 2026-09-26 at /v1/product: 132 products, 131 of them active. The
 * legacy screen carries a "Selling Price" grid of five price levels against two
 * columns each (inclusive and exclusive of the 10% GST). Here the default
 * level's price is the product's own `price` and every other level is a
 * `product-prices` row beneath it. Only the inclusive price is stored: the
 * exclusive one is the same number divided by 1.1, and storing both is storing
 * a rounding difference nobody will reconcile.
 *
 * Department and Category are select options rather than lookup catalogues
 * because that is what they are in the legacy system — a flat list with no
 * attributes of its own. If either grows a field, it becomes a catalogue object
 * (CONTRIBUTING.md, "How the code is organised").
 */
export const productObjects: SeedObject[] = [
  {
    tableName: 'product',
    nameSingular: 'product',
    namePlural: 'products',
    labelSingular: 'Product',
    labelPlural: 'Products',
    icon: 'Package',
    labelIdentifierFieldName: 'name',
    // Mirrors the live numbering: TP-PR00132.
    recordNumberPattern: 'TP-PR{seq:5}',
    fields: [
      idField,
      recordNumberField('Product code'),
      {
        name: 'name',
        label: 'Product name',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'alias',
        label: 'Product alias',
        type: 'TEXT',
        isNullable: false,
        isSearchable: true,
      },
      {
        name: 'status',
        label: 'Status',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'active',
        options: [
          { value: 'active', label: 'Active', tone: 'active' },
          { value: 'nonactive', label: 'Nonactive', tone: 'inactive' },
          { value: 'deleted', label: 'Deleted', tone: 'archived' },
        ],
      },
      {
        name: 'type',
        label: 'Type',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'normal',
        options: [
          { value: 'normal', label: 'Normal', tone: 'neutral' },
          { value: 'package', label: 'Package / Set', tone: 'neutral' },
          { value: 'parts', label: 'Parts', tone: 'neutral' },
          { value: 'services', label: 'Services/Labour', tone: 'neutral' },
          { value: 'subscription', label: 'Subscription', tone: 'neutral' },
          {
            value: 'discount_amount',
            label: 'Discount Amount',
            tone: 'neutral',
          },
          {
            value: 'discount_percent',
            label: 'Discount Percent',
            tone: 'neutral',
          },
        ],
      },
      {
        name: 'department',
        label: 'Department',
        type: 'SELECT',
        options: [
          { value: 'adas_cameras', label: 'ADAS Cameras', tone: 'neutral' },
          {
            value: 'dashboard_cameras',
            label: 'Dashboard Cameras',
            tone: 'neutral',
          },
          {
            value: 'vehicle_trackers',
            label: 'Vehicle Trackers',
            tone: 'neutral',
          },
          {
            value: 'personal_trackers',
            label: 'Personal Trackers',
            tone: 'neutral',
          },
          { value: 'asset_trackers', label: 'Asset Trackers', tone: 'neutral' },
          {
            value: 'telematics_and_sensors',
            label: 'Telematics and Sensors',
            tone: 'neutral',
          },
          {
            value: 'networking_and_communication',
            label: 'Networking and Communication',
            tone: 'neutral',
          },
          {
            value: 'power_and_electrical_components',
            label: 'Power and Electrical Components',
            tone: 'neutral',
          },
          {
            value: 'lighting_and_displays',
            label: 'Lighting and Displays',
            tone: 'neutral',
          },
          {
            value: 'installation_and_maintenance_tools',
            label: 'Installation and Maintenance Tools',
            tone: 'neutral',
          },
          {
            value: 'consumables_and_spare_parts',
            label: 'Consumables and Spare Parts',
            tone: 'neutral',
          },
          {
            value: 'sim_cards_active',
            label: 'SIM Cards Active',
            tone: 'neutral',
          },
        ],
      },
      {
        name: 'category',
        label: 'Category',
        type: 'SELECT',
        // The 30 the live system offers, in its order.
        options: [
          'Accessories',
          'OBD-II Adapters',
          'CAN Bus Interfaces',
          'IoT Sensors',
          'RFID and NFC Tags',
          'Wireless Modules',
          'Data Loggers',
          'Power Supplies',
          'Batteries and Chargers',
          'Cables and Wiires',
          'Relay and Switches',
          'Connectors',
          'Fuses and Circuit Protection',
          'LED Components',
          'Display Modules',
          'Soldering Equipment',
          'Testing and Measurement',
          'Crimping Tools',
          'Stripper Tools',
          'Cutters Tools',
          'Protective Enclosures',
          'Alcohol Testing Devices',
          'Screw and Mounts',
          'Adhesive and Sealants',
          'Mounting Kits',
          'Insulation Materials',
          'Cable Management',
          'Digicel Tracking Sims',
          'Digicel Data Sims',
          'Vodafone Tracking Sims',
        ].map((label) => ({
          value: label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          label,
          tone: 'neutral' as const,
        })),
      },
      {
        name: 'description',
        label: 'Description',
        type: 'LONG_TEXT',
        isSearchable: true,
      },
      { name: 'barcode', label: 'Barcode / UPC code', type: 'TEXT' },
      { name: 'cost', label: 'Unit cost price', type: 'CURRENCY' },
      {
        name: 'uom',
        label: 'UOM',
        type: 'SELECT',
        isNullable: false,
        defaultValue: 'pcs',
        options: uomOptions,
      },
      {
        name: 'taxable',
        label: 'Taxable',
        type: 'BOOLEAN',
        isNullable: false,
        defaultValue: true,
      },
      {
        // The default level's price, GST inclusive — what a customer pays
        // unless a contract or a `product-prices` row says otherwise.
        name: 'price',
        label: 'Price',
        type: 'CURRENCY',
      },
      { name: 'notes', label: 'Notes', type: 'LONG_TEXT' },
      ...auditFields,
    ],
    // The legacy list screen's columns, in its order.
    defaultColumns: [
      'status',
      'recordNumber',
      'name',
      'alias',
      'description',
      'type',
      'price',
      'uom',
      'department',
      'category',
      'barcode',
    ],
    views: [
      { name: 'Active', status: ['active'], isDefault: true },
      { name: 'Nonactive', status: ['nonactive'] },
      { name: 'Deleted', status: ['deleted'] },
      { name: 'All products' },
    ],
  },
  {
    tableName: 'product_price',
    nameSingular: 'product-price',
    namePlural: 'product-prices',
    labelSingular: 'Level price',
    labelPlural: 'Level prices',
    icon: 'BadgeDollarSign',
    labelIdentifierFieldName: 'recordNumber',
    recordNumberPattern: 'TP-PP{seq:6}',
    // A row of one product's Selling Price grid, reached from the product.
    showInMenu: false,
    fields: [
      idField,
      recordNumberField('Price no.'),
      {
        ...lookupRelation('productId', 'Product', 'products', 'CASCADE'),
        isNullable: false,
      },
      {
        ...lookupRelation(
          'priceLevelId',
          'Price level',
          'price-levels',
          'RESTRICT',
        ),
        isNullable: false,
      },
      {
        name: 'price',
        label: 'Price',
        type: 'CURRENCY',
        isNullable: false,
      },
      ...auditFields,
    ],
    defaultColumns: ['priceLevelId', 'price', 'productId'],
  },
];
