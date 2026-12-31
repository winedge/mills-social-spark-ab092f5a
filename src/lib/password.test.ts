import { test } from "node:test";
import assert from "node:assert/strict";
import { RESET_REDIRECT } from "./password";

/** Runs the little script from the page head at an address and gives where it sends the visitor. */
function open(pathname: string, hash: string) {
  let to = "";
  new Function("location", RESET_REDIRECT)({ pathname, hash, replace: (u: string) => { to = u; } });
  return to;
}

test("a password link that lands on the wrong page is moved to /reset with its key", () => {
  assert.equal(open("/", "#access_token=a&type=recovery"), "/reset#access_token=a&type=recovery");
  assert.equal(open("/", "#error=access_denied&error_code=otp_expired"), "/reset#error=access_denied&error_code=otp_expired");
  assert.equal(open("/reset", "#access_token=a&type=recovery"), "");
  assert.equal(open("/", "#events"), "");
  assert.equal(open("/", "#access_token=a&type=signup"), "");
  assert.equal(open("/join", `#${"a1".repeat(32)}`), "");
});
