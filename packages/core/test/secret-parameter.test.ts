import { describe, expect, it } from "vitest";
import { isSecretParameter } from "../src/secret-parameter.ts";

describe("isSecretParameter", () => {
  it.each([
    "token",
    "access_token",
    "accessToken",
    "accesstoken",
    "refresh-token",
    "id_token",
    "tokenId",
    "code",
    "auth_code",
    "password",
    "userPassword",
    "pwd",
    "passwd",
    "client_secret",
    "clientsecret",
    "key",
    "api_key",
    "apiKey",
    "apikey",
    "keys",
    "auth",
    "oauth",
    "session",
    "sessionid",
    "PHPSESSID",
    "session_id",
    "signature",
    "X-Amz-Signature",
    "sig",
    "jwt",
    "otp",
    "credentials",
    "user[password]",
    "jsessionid",
    "JSESSIONID",
    "ASPSESSIONIDQAQB",
    "authorization",
    "passcode",
    "passphrase",
    "ticket",
    "_csrf",
    "xsrf-token",
    "csrftoken",
    "pin",
    "SAMLResponse",
    "/reset/pin",
    "authCode",
    "auth.code",
    "sessionkey",
    "tokenhash",
    "usersession",
    "requestsignature",
    "sid",
    "pass",
    "xsrf",
    "authkey",
    "accesskey",
    "privatekey",
  ])("treats %j as a secret", (name) => {
    expect(isSecretParameter(name)).toBe(true);
  });

  it.each([
    "page",
    "sort",
    "zipcode",
    "postcode",
    "monkey",
    "author",
    "authorName",
    "passport",
    "q",
    "utm_source",
    "keyword",
    "spinner",
    "pinned",
  ])("treats %j as safe", (name) => {
    expect(isSecretParameter(name)).toBe(false);
  });

  it("adds per-site names compared as a whole, ignoring case", () => {
    expect(isSecretParameter("promo_ref")).toBe(false);
    expect(isSecretParameter("Promo_Ref", ["promo_ref"])).toBe(true);
    expect(isSecretParameter("promo_ref_type", ["promo_ref"])).toBe(false);
  });
});
