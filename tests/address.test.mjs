// D-29 — composeShippingAddress() unit tests. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { composeShippingAddress, formatAddressLines, SHIPPING_ADDRESS_MAX } from "../lib/utils/address.ts";

const a = {
  addressLine: "99/1 หมู่ 2 ถนนเทพกระษัตรี",
  subdistrict: "รัษฎา",
  district: "เมืองภูเก็ต",
  province: "ภูเก็ต",
  postalCode: "83000",
};

test("A1 Thai postal order on three lines", () =>
  assert.equal(composeShippingAddress(a), "99/1 หมู่ 2 ถนนเทพกระษัตรี\nรัษฎา เมืองภูเก็ต\nภูเก็ต 83000"));

test("A2 same text as a saved address shows (picker match)", () =>
  assert.equal(
    composeShippingAddress(a),
    formatAddressLines({
      address_line: a.addressLine,
      subdistrict: a.subdistrict,
      district: a.district,
      province: a.province,
      postal_code: a.postalCode,
    }).join("\n"),
  ));

test("A3 extra spaces and line breaks inside a field are collapsed", () =>
  assert.equal(
    composeShippingAddress({ ...a, addressLine: "  99/1   หมู่ 2\n\nถนนเทพกระษัตรี ", district: " เมืองภูเก็ต  " }),
    "99/1 หมู่ 2 ถนนเทพกระษัตรี\nรัษฎา เมืองภูเก็ต\nภูเก็ต 83000",
  ));

test("A4 longest allowed fields can exceed the 500-char column (action must check)", () => {
  const long = composeShippingAddress({
    addressLine: "ก".repeat(300),
    subdistrict: "ข".repeat(100),
    district: "ค".repeat(100),
    province: "ง".repeat(100),
    postalCode: "83000",
  });
  assert.ok(long.length > SHIPPING_ADDRESS_MAX);
});
