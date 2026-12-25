// run: node test/limits-test.js
const assert = require("assert");
const { retryOn429 } = require("../lib/getTmdb");
const { cacheWrapCollectionDetails } = require("../lib/cache");

const httpError = (status) => Object.assign(new Error(`status ${status}`), { response: { status, headers: {} } });

(async () => {
  let calls = 0;
  const failTimes = (n, status) => async () => {
    if (calls++ < n) throw httpError(status);
    return "ok";
  };

  assert.equal(await retryOn429(failTimes(2, 429), 2, 1), "ok");
  assert.equal(calls, 3);

  calls = 0;
  await assert.rejects(retryOn429(failTimes(9, 429), 2, 1), /429/);
  assert.equal(calls, 3);

  calls = 0;
  await assert.rejects(retryOn429(failTimes(9, 404), 2, 1), /404/);
  assert.equal(calls, 1);

  // collection is fetched once and then served from the sqlite cache
  let fetches = 0;
  const id = `limits-test-${Date.now()}`;
  const load = async () => ({ name: "Collection", fetches: ++fetches });
  await cacheWrapCollectionDetails(id, load, { ttl: 60000, refreshThreshold: 1 });
  assert.deepEqual(await cacheWrapCollectionDetails(id, load, { ttl: 60000, refreshThreshold: 1 }), {
    name: "Collection",
    fetches: 1,
  });

  console.log("limits-test passed");
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
