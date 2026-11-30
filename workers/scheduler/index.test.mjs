import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TARGETS, dispatch } from "./src/index.js";

test("every cron in wrangler.toml has a target, and vice versa", () => {
  const toml = readFileSync(new URL("./wrangler.toml", import.meta.url), "utf8");
  const crons = [...toml.matchAll(/^\s*"([^"]+)",/gm)].map((m) => m[1]);
  assert.deepEqual(crons.sort(), Object.keys(TARGETS).sort());
});

test("dispatch posts the target to the workflow_dispatch endpoint", async () => {
  let seen;
  const fakeFetch = async (url, init) => {
    seen = { url, init };
    return { status: 204, text: async () => "" };
  };
  const env = { REPO: "o/r", WORKFLOW: "refresh.yml", REF: "main", GH_DISPATCH_TOKEN: "t" };
  assert.equal(await dispatch(env, "intraday", fakeFetch), 204);
  assert.equal(seen.url, "https://api.github.com/repos/o/r/actions/workflows/refresh.yml/dispatches");
  assert.deepEqual(JSON.parse(seen.init.body), { ref: "main", inputs: { target: "intraday" } });
  assert.equal(seen.init.headers.Authorization, "Bearer t");
});

test("dispatch throws on a non-204 response", async () => {
  const env = { REPO: "o/r", WORKFLOW: "w", REF: "main", GH_DISPATCH_TOKEN: "t" };
  const bad = async () => ({ status: 401, text: async () => "Bad credentials" });
  await assert.rejects(dispatch(env, "all", bad), /HTTP 401 Bad credentials/);
});
