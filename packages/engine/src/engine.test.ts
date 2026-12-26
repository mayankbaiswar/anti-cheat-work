import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulatedSession, evaluateAllTiers, evaluateSession } from './index.js';

test('Honest deliberate speaker stays Clear across all zero-install tiers via warmup self-calibration', () => {
  const session = createSimulatedSession('honest-baseline');
  const results = evaluateAllTiers(session);

  assert.equal(results.pro.baseline.calibrated, true);
  assert.ok((results.pro.baseline.latencyMultiplier ?? 99) < 1.3);
  assert.ok(results.free.probability < 15, `Free prob too high: ${results.free.probability}`);
  assert.ok(results.pro.probability < 10, `Pro prob too high (exonerating probe should lower it): ${results.pro.probability}`);
  assert.ok(results.enterprise.probability < 10, `Enterprise prob too high: ${results.enterprise.probability}`);
  assert.equal(results.enterprise.correlatedClusters.length, 0);
});

test('ParakeetAI stealth overlay is caught with high confidence with ZERO candidate install', () => {
  const session = createSimulatedSession('parakeet-stealth-overlay');
  const results = evaluateAllTiers(session);

  assert.equal(results.pro.baseline.calibrated, true);
  assert.ok((results.pro.baseline.latencyMultiplier ?? 0) >= 3.0);

  // Free only sees raw gaze + basic latency without self-calibration or probing
  assert.ok(results.free.probability < 65, `Free should stay below Pro/Enterprise: ${results.free.probability}`);
  assert.ok(results.free.gatedSignalCount > 0);

  // Pro catches stealth overlay via warmup divergence + temporal correlation + live probe breakdown
  assert.ok(results.pro.probability >= 90, `Pro should catch stealth overlay: ${results.pro.probability}`);
  assert.ok(results.pro.correlatedClusters.length >= 3);
  assert.ok(results.pro.suggestedProbes.length >= 2);

  // Enterprise adds shared-screen IDE linear code transcription forensics
  assert.ok(results.enterprise.probability >= 95);
  assert.ok(results.enterprise.confidence > results.pro.confidence);
  assert.ok(results.pro.confidence > results.free.confidence);
  assert.equal(results.enterprise.primaryVector, 'local_stealth_overlay');
});

test('Second-device phone copilot is caught and attributed to second_device_assistance', () => {
  const session = createSimulatedSession('second-device-phone');
  const pro = evaluateSession(session, 'pro');
  const enterprise = evaluateSession(session, 'enterprise');

  assert.ok(pro.probability >= 90, `Pro should catch second device: ${pro.probability}`);
  assert.equal(pro.primaryVector, 'second_device_assistance');
  assert.equal(enterprise.primaryVector, 'second_device_assistance');
});

test('Shared-screen instant code injection is caught on Enterprise tier with zero browser SDK', () => {
  const session = createSimulatedSession('shared-screen-paste-copilot');
  const pro = evaluateSession(session, 'pro');
  const enterprise = evaluateSession(session, 'enterprise');

  assert.ok(enterprise.probability > pro.probability);
  assert.ok(enterprise.probability >= 85, `Enterprise should strongly flag instant code injection: ${enterprise.probability}`);
  assert.equal(enterprise.primaryVector, 'browser_or_extension_aid');
});
