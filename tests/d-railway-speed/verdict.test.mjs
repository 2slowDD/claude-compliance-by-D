// node --test tests/d-railway-speed/
import test from 'node:test';
import assert from 'node:assert/strict';
import { verdictFor } from '../../skills/d-railway-speed/scripts/verdict.mjs';

const samples = [800, 820, 850, 900, 950].map((ms, i) => ({ deployment_id: `d${i}`, bench_min_ms: ms })); // median 850
const read = (ms, model = 'AMD EPYC') => verdictFor(ms, model, samples).verdict;

test('at the median, below it and up to 2 % above it is FAST', () => {
  assert.deepEqual([read(800), read(850), read(867)], ['FAST', 'FAST', 'FAST']);
});
test('more than 2 % above the median is SLOW', () => {
  assert.equal(read(868), 'SLOW');
});
test('a CPU model on the slow list is SLOW, whatever the reading', () => {
  assert.equal(read(700, 'Intel Xeon Processor (Icelake)'), 'SLOW');
});
test('too few deployments give no verdict', () => {
  assert.equal(verdictFor(700, 'AMD EPYC', samples.slice(0, 3)).verdict, 'CALIBRATING');
});
