import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "./csv";

test("quotes, line breaks and empty values survive", () => {
  assert.equal(toCsv(["Name", "Note"], [['Zoë "Z"', "a,b\nc"], ["Bo", null]]), '\uFEFF"Name","Note"\r\n"Zoë ""Z""","a,b\nc"\r\n"Bo",""\r\n');
});

test("text from guests can never run as a formula, and phone numbers stay as they are", () => {
  const cells = (v: string) => toCsv(["x"], [[v]]).split("\r\n")[1];
  for (const bad of ['=HYPERLINK("http://x")', "+cmd|calc", "@SUM(A1)", "-1+cmd()", "\t=1"]) assert.ok(cells(bad).startsWith(`"'`), bad);
  assert.equal(cells("+1 602-689-5361"), '"+1 602-689-5361"');
  assert.equal(cells("(602) 689-5361"), '"(602) 689-5361"');
});
