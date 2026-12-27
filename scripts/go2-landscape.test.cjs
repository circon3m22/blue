// Run the island's deterministic, CPU-only landscape checks in the Pages suite.
// Browser checks: CHROME=... python go2/tests/island-landscape.py or go2/tests/south-capes.py / atlas-capes-smoke.py.
for (const name of ['coastal-strand','inland-ecology','mountain-nature','wetland-art','wetland-relief','cape-explore','west-cape','east-cape','atlas-landmarks','atlas-landmarks']) {
  require('../go2/tests/' + name + '.cjs');
}
