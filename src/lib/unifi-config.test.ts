import { test } from "node:test";
import assert from "node:assert/strict";
import { isUnifiActivationRequiredError, resolveUnifiHostId, sanitizeUnifiErrorBody, saveUnifiConfigWithDeferredActivation, UNIFI_ACTIVATION_REQUIRED_ERROR, unifiConfigSchema, unifiPublicView, unifiSitesUrl } from "./unifi-config";
import { encryptUnifiKey, decryptUnifiKey } from "./unifi-crypto.server";

test("UniFi settings keep credentials out of the admin read response", () => {
  const view = unifiPublicView({ console_id: "console", site_id: "", session_minutes: 240,
    api_key_encrypted: "synthetic-ciphertext", last_test_at: null, last_test_ok: false });
  assert.equal(view.hasApiKey, true);
  assert.equal("api_key_encrypted" in view, false);
  assert.equal("apiKey" in view, false);
});
test("UniFi credentials are only sent to Ubiquiti's fixed API origin", () => {
  assert.equal(new URL(unifiSitesUrl("abc_DEF-123")).origin, "https://api.ui.com");
  assert.equal(new URL(unifiSitesUrl("console:123")).pathname, "/v1/connector/consoles/console%3A123/proxy/network/integration/v1/sites");
  assert.equal(unifiConfigSchema.safeParse({ consoleId: "console:123", siteId: "", sessionMinutes: 240 }).success, true);
  assert.throws(() => unifiSitesUrl("../../evil.example"));
  assert.throws(() => unifiSitesUrl("https://evil.example"));
});
test("Only the activation prerequisite error allows configuration to save with guest access off", () => {
  assert.equal(isUnifiActivationRequiredError(new Error(UNIFI_ACTIVATION_REQUIRED_ERROR)), true);
  assert.equal(isUnifiActivationRequiredError(new Error("Couldn't save UniFi settings.")), false);
  assert.equal(isUnifiActivationRequiredError(UNIFI_ACTIVATION_REQUIRED_ERROR), false);
});
test("A blocked activation still saves configuration with guest access off", async () => {
  const attempts: boolean[] = [];
  const result = await saveUnifiConfigWithDeferredActivation(true, async (accessEnabled) => {
    attempts.push(accessEnabled);
    if (accessEnabled) throw new Error(UNIFI_ACTIVATION_REQUIRED_ERROR);
    return { accessEnabled };
  });
  assert.deepEqual(attempts, [true, false]);
  assert.deepEqual(result, { saved: { accessEnabled: false }, activationDeferred: true });
});
test("Other configuration save failures are not hidden by the activation fallback", async () => {
  await assert.rejects(saveUnifiConfigWithDeferredActivation(true, async () => {
    throw new Error("Couldn't save UniFi settings.");
  }), /Couldn't save UniFi settings/);
  await assert.rejects(saveUnifiConfigWithDeferredActivation(false, async () => {
    throw new Error(UNIFI_ACTIVATION_REQUIRED_ERROR);
  }));
});
test("UniFi settings reject invalid session lengths", () => {
  const base = { consoleId: "console", siteId: "" };
  assert.equal(unifiConfigSchema.safeParse({ ...base, sessionMinutes: 15 }).success, true);
  assert.equal(unifiConfigSchema.safeParse({ ...base, sessionMinutes: 1440 }).success, true);
  assert.equal(unifiConfigSchema.safeParse({ ...base, sessionMinutes: 14 }).success, false);
  assert.equal(unifiConfigSchema.safeParse({ ...base, sessionMinutes: 1441 }).success, false);
});
test("UniFi diagnostics preserve the provider error and redact credentials", () => {
  const fixture = "test-fixture-not-a-provider-key";
  assert.equal(sanitizeUnifiErrorBody(JSON.stringify({ code: 401, message: "Invalid API key", apiKey: fixture, private: "hidden" }), fixture), '{"code":401,"message":"Invalid API key"}');
  assert.equal(sanitizeUnifiErrorBody(`Bearer ${fixture}`, fixture), "Bearer [redacted]");
  assert.equal(sanitizeUnifiErrorBody("", fixture), "No response body.");
});
test("UniFi API key is encrypted and rejects tampering", async () => {
  // Synthetic test fixtures only, never production secrets.
  const fixture = "test-fixture-not-a-provider-key";
  const encrypted = await encryptUnifiKey(fixture, "test-fixture-encryption-secret");
  assert.notEqual(encrypted, fixture);
  assert.equal(await decryptUnifiKey(encrypted, "test-fixture-encryption-secret"), fixture);
  await assert.rejects(decryptUnifiKey(encrypted, "wrong-test-fixture"));
});
test("A short UniFi console ID resolves to the one full host ID Site Manager lists", () => {
  const hosts = { data: [{ id: "AAA111:123456" }, { id: "BBB222:987654" }] };
  assert.equal(resolveUnifiHostId("AAA111", hosts), "AAA111:123456");
  assert.equal(resolveUnifiHostId("aaa111", hosts), "AAA111:123456");
  assert.equal(resolveUnifiHostId("AAA111:123456", hosts), "AAA111:123456");
  assert.equal(resolveUnifiHostId("CCC333", hosts), null);
  assert.equal(resolveUnifiHostId("AAA111", { data: [{ id: "AAA111:1" }, { id: "AAA111:2" }] }), null);
  assert.equal(resolveUnifiHostId("AAA111", { data: [{ id: "https://evil.example" }] }), null);
});
