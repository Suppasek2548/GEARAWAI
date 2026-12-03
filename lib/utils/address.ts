/** Thai postal order: address line · sub-district + district · province + postcode (D-24). */
export function formatAddressLines(a: {
  address_line: string;
  subdistrict: string;
  district: string;
  province: string;
  postal_code: string;
}): string[] {
  return [a.address_line, `${a.subdistrict} ${a.district}`, `${a.province} ${a.postal_code}`];
}

/** Most characters orders.shipping_address may hold (CHECK 10–500, migration 0007). */
export const SHIPPING_ADDRESS_MAX = 500;

/**
 * Checkout (D-29): the structured fields become the one `orders.shipping_address` text, in the same
 * three lines a saved address shows (whitespace collapsed, so order pages render it with pre-line).
 */
export function composeShippingAddress(a: {
  addressLine: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
}): string {
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  return formatAddressLines({
    address_line: clean(a.addressLine),
    subdistrict: clean(a.subdistrict),
    district: clean(a.district),
    province: clean(a.province),
    postal_code: clean(a.postalCode),
  }).join("\n");
}
