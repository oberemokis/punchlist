const ID_BYTES = 16;
const HEX_RADIX = 16;
const HEX_WIDTH = 2;

// A random id for a save request and for a new item. crypto.randomUUID needs a secure context,
// and staging pages are often plain http, so the id is built from getRandomValues instead.
export function randomId(crypto: Crypto): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return Array.from(bytes, (byte) => byte.toString(HEX_RADIX).padStart(HEX_WIDTH, "0")).join("");
}
