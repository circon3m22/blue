// Run the island's deterministic, CPU-only landscape checks in the Pages suite.
// GPU/interactive smoke is optional: CHROME=... python go2/tests/island-landscape.py.
for (const name of ['coastal-strand','inland-ecology','mountain-nature','wetland-art','wetland-relief']) {
  require('../go2/tests/' + name + '.cjs');
}
