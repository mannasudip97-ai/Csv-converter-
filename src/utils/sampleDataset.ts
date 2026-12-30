/**
 * Generates a realistic 7,442-record x 22-column caret (^) delimited CSV dataset
 * for testing large-file parsing, delimiter auto-detection, Excel single-sheet export,
 * leading-zero preservation, number/date formatting, and multi-page A4 landscape PDFs.
 */

export const TEST_RECORD_COUNT = 7442;
export const TEST_COLUMN_COUNT = 22;
export const TEST_FILE_NAME = 'regional_ledger_7442x22_caret.csv';

const HEADERS = [
  'Record_ID',
  'Order_Date',
  'Ship_Date',
  'Region',
  'Branch_Code',
  'Warehouse',
  'Sales_Rep',
  'Customer_ID',
  'Customer_Name',
  'Postal_Code',
  'Product_SKU',
  'Category',
  'Product_Name',
  'Unit_Qty',
  'Unit_Price',
  'Discount_Pct',
  'Tax_Rate',
  'Subtotal',
  'Tax_Amount',
  'Total_Amount',
  'Status',
  'Delivery_Notes',
];

const REGIONS = ['Northeast', 'Southeast', 'Midwest', 'Southwest', 'Pacific', 'Mountain'];
const WAREHOUSES = ['WH-NY01', 'WH-GA04', 'WH-IL02', 'WH-TX07', 'WH-CA09', 'WH-WA03'];
const REPS = [
  'A. Patel',
  'M. Santos',
  'R. Chen',
  'K. Okafor',
  'L. Novak',
  'S. Mukherjee',
  'J. Morales',
  'D. Kim',
  'T. Lindqvist',
  'H. Mansour',
];
const CUSTOMERS = [
  'Northstar Logistics',
  'Harbor Medical Supply',
  'Summit Retail Group',
  'Bluewater Energy',
  'Clearview Foods',
  'Meridian Construction',
  'Redwood Systems',
  'Crestline Manufacturing',
  'Oakridge Healthcare',
  'Bayside Distributors',
];
const CATEGORIES = ['Hardware', 'Supplies', 'Electronics', 'Packaging', 'Instrumentation'];
const PRODUCTS: Array<{ sku: string; cat: string; name: string; price: number }> = [
  { sku: 'HW-1042', cat: 'Hardware', name: 'Steel Mounting Bracket', price: 24.5 },
  { sku: 'SP-2210', cat: 'Supplies', name: 'Thermal Label Roll 4x6', price: 18.75 },
  { sku: 'EL-3890', cat: 'Electronics', name: 'Barcode Scanner USB', price: 142.0 },
  { sku: 'PK-4105', cat: 'Packaging', name: 'Corrugated Carton 18x12', price: 3.4 },
  { sku: 'IN-5018', cat: 'Instrumentation', name: 'Digital Pressure Gauge', price: 289.95 },
  { sku: 'HW-1180', cat: 'Hardware', name: 'Stainless Fastener Kit', price: 36.25 },
  { sku: 'EL-3922', cat: 'Electronics', name: 'Industrial PoE Switch', price: 215.5 },
  { sku: 'SP-2409', cat: 'Supplies', name: 'Tamper-Evident Seal Pack', price: 29.0 },
  { sku: 'PK-4312', cat: 'Packaging', name: 'Protective Foam Sheet', price: 11.8 },
  { sku: 'IN-5190', cat: 'Instrumentation', name: 'Calibration Weight Set', price: 174.6 },
];
const STATUSES = ['Delivered', 'Shipped', 'In Transit', 'Processing', 'Scheduled'];
const NOTES = [
  'Dock B, signature required',
  'Standard pallet wrap',
  'Morning window, call ahead',
  'Fragile handling requested',
  'Invoice attached inside carton',
  'Liftgate delivery confirmed',
  'Priority freight, no stack',
  'Verified count at dispatch',
];

function pad(n: number, len: number): string {
  return String(n).padStart(len, '0');
}

function addDays(baseMs: number, offsetDays: number): string {
  const dt = new Date(baseMs + offsetDays * 86_400_000);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1, 2)}-${pad(dt.getUTCDate(), 2)}`;
}

/**
 * Generates deterministic caret-delimited CSV containing exactly 7,442 data rows
 * and 22 columns (7,443 total lines including the header row).
 */
export function generateTestCaretCsv(recordCount = TEST_RECORD_COUNT): string {
  const lines: string[] = new Array(recordCount + 1);
  lines[0] = HEADERS.join('^');

  const baseDateMs = Date.UTC(2025, 0, 2);

  for (let i = 0; i < recordCount; i++) {
    // Deterministic pseudo-random spread for realistic distribution
    const seed = (i * 2654435761) >>> 0;
    const regionIdx = seed % REGIONS.length;
    const repIdx = (seed >>> 4) % REPS.length;
    const custIdx = (seed >>> 8) % CUSTOMERS.length;
    const prodIdx = (seed >>> 12) % PRODUCTS.length;
    const statusIdx = (seed >>> 16) % STATUSES.length;
    const noteIdx = (seed >>> 20) % NOTES.length;

    const product = PRODUCTS[prodIdx];
    const orderOffset = i % 360;
    const shipOffset = orderOffset + 1 + (seed % 7);

    const qty = 1 + ((i * 7 + (seed % 19)) % 85);
    const price = product.price;
    const discountPct = ((i % 5) * 2.5); // 0, 2.5, 5.0, 7.5, 10.0
    const taxRate = 5 + ((regionIdx % 4) * 1.25); // 5.00, 6.25, 7.50, 8.75

    const gross = qty * price;
    const subtotal = Number((gross * (1 - discountPct / 100)).toFixed(2));
    const taxAmount = Number((subtotal * (taxRate / 100)).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    const recordId = `00${pad(i + 1, 5)}`; // Leading zeros intentionally preserved
    const branchCode = `0${regionIdx + 1}${(seed % 9) + 1}`;
    const customerId = `C-${pad(1000 + (custIdx * 37 + (i % 25)), 5)}`;
    const postalCode = `${pad(1000 + ((seed % 89000) + 100), 5)}`;

    // Note: some Delivery_Notes intentionally contain commas (",") to verify
    // caret (^) delimiter detection does NOT mistakenly split on commas.
    lines[i + 1] = [
      recordId,
      addDays(baseDateMs, orderOffset),
      addDays(baseDateMs, shipOffset),
      REGIONS[regionIdx],
      branchCode,
      WAREHOUSES[regionIdx],
      REPS[repIdx],
      customerId,
      CUSTOMERS[custIdx],
      postalCode,
      product.sku,
      CATEGORIES[prodIdx % CATEGORIES.length],
      product.name,
      String(qty),
      price.toFixed(2),
      `${discountPct.toFixed(1)}%`,
      `${taxRate.toFixed(2)}%`,
      `$${subtotal.toFixed(2)}`,
      `$${taxAmount.toFixed(2)}`,
      `$${totalAmount.toFixed(2)}`,
      STATUSES[statusIdx],
      NOTES[noteIdx],
    ].join('^');
  }

  return lines.join('\n');
}
