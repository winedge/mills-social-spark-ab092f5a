import { test } from "node:test";
import assert from "node:assert/strict";
import { activePages } from "./active-pages";

test("each visitor counts once, on the page they opened last", () => {
  const rows = [
    { session_id: "a", path: "/" }, { session_id: "b", path: "/menu" },
    { session_id: "a", path: "/menu" }, { session_id: "c", path: "/party" },
  ];
  assert.deepEqual(activePages(rows), [{ path: "/menu", visitors: 2 }, { path: "/party", visitors: 1 }]);
  assert.deepEqual(activePages([]), []);
});
