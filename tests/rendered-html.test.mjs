import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the complete owner safety portal", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<html[^>]+lang="zh-Hant-TW"/i);
  assert.match(html, /豚安/);
  assert.match(html, /立即急診/);
  assert.match(html, /維生素 C/);
  assert.match(html, /魚腥草/);
  assert.match(html, /動物用藥品許可證查詢/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("public output contains no owner prescription calculator", async () => {
  const html = await (await render()).text();
  assert.doesNotMatch(
    html,
    /(?:enrofloxacin|meloxicam|ivermectin).{0,80}\d+(?:\.\d+)?\s*mg\s*\/\s*kg/i,
  );
  assert.doesNotMatch(html, /抗生素.{0,30}(?:建議自行|可自行使用|家中常備)/i);
  assert.doesNotMatch(html, /(?:胃管|針刺放氣|自行注射).{0,30}(?:步驟|教學)/i);
});
