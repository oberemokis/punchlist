// Decides whether a URL query parameter carries a secret (P-RED-2 in docs/product.md). A name is
// split into words at `_`, `-`, `.`, `/`, brackets and camelCase humps, so `access_token`, `apiKey` and
// `X-Amz-Signature` are found by their words. Glued names such as `sessionid` or `accesstoken`
// are found by a few explicit forms, by the long words they end or start with, and by session
// ids anywhere inside, as in `JSESSIONID` or `ASPSESSIONIDQAQB`. A name that is not a secret,
// such as `promoCode`, may be redacted too: losing it costs less than leaking a real one.

// A word equal to one of these, or to its plural, is a secret.
const SECRET_WORDS: ReadonlySet<string> = new Set([
  "token",
  "code",
  "password",
  "passwd",
  "pwd",
  "pass",
  "secret",
  "key",
  "auth",
  "session",
  "sid",
  "signature",
  "sig",
  "jwt",
  "otp",
  "credential",
  "apikey",
  "sessionid",
  "authkey",
  "accesskey",
  "secretkey",
  "privatekey",
  "oauth",
  "authorization",
  "passcode",
  "passphrase",
  "ticket",
  "csrf",
  "xsrf",
  "pin",
  "saml",
]);

// Long enough that a word containing them at either end is still about them: `accesstoken`,
// `tokenid`, `userpassword`, `clientsecret`, `sessionkey`, `phpsessid`. Short words like `key`
// or `code` are left out here because `monkey` and `zipcode` are not secrets.
const SECRET_AFFIXES: readonly string[] = [
  "token",
  "password",
  "secret",
  "session",
  "sessid",
  "signature",
];

// Found anywhere in a word.
const SECRET_INFIXES: readonly string[] = ["sessionid", "sessid"];

function wordsOf(name: string): readonly string[] {
  return name
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .toLowerCase()
    .split(/[\s_.[\]/-]+/)
    .filter((word) => word !== "");
}

function isSecretWord(word: string): boolean {
  if (SECRET_WORDS.has(word) || (word.endsWith("s") && SECRET_WORDS.has(word.slice(0, -1)))) {
    return true;
  }

  return (
    SECRET_AFFIXES.some((affix) => word.startsWith(affix) || word.endsWith(affix)) ||
    SECRET_INFIXES.some((infix) => word.includes(infix))
  );
}

/**
 * Whether a query parameter named `name` must not reach the prompt. `extraNames` are per-site
 * additions (P-SET-5), compared with the whole name, ignoring case.
 */
export function isSecretParameter(name: string, extraNames: readonly string[] = []): boolean {
  const lowered = name.toLowerCase();
  if (extraNames.some((extra) => extra.toLowerCase() === lowered)) {
    return true;
  }

  return wordsOf(name).some(isSecretWord);
}
