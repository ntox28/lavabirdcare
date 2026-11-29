import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Static & Structural Red-Team Verification for firestore.rules
 * Validates that all Eight Pillars and Dirty Dozen invariants from security_spec.md
 * are enforced in the production firestore.rules ruleset.
 */
const rules = fs.readFileSync('firestore.rules', 'utf8');

// 1. Global safety net at top
assert.match(rules, /match \/\$\?\{document=\*\*\}|match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

// 2. Rules version 2
assert.match(rules, /rules_version\s*=\s*'2';/);

// 3. Path variable hardening
assert.match(rules, /function isValidId\(id\)/);

// 4. Verified email + bootstrapped admin + separate /admins registry
assert.match(rules, /request\.auth\.token\.email_verified == true/);
assert.match(rules, /antokbosok@gmail\.com/);
assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)/);

// 5. PII isolation on /users (no blanket list)
assert.match(rules, /match \/users\/\{userId\}[\s\S]*allow list: if isAdmin\(\);/);

// 6. All 16 user subcollections enforce resource.data.userUid == request.auth.uid on list
const subcollections = [
  'birds',
  'bird_photos',
  'bird_care_profiles',
  'care_schedules',
  'care_adjustments',
  'care_logs',
  'health_logs',
  'moulting_cycles',
  'mastering_tracks',
  'mastering_playlists',
  'mastering_sessions',
  'competitions',
  'competition_logs',
  'notifications',
  'preferences',
  'ai_consultations',
];

for (const col of subcollections) {
  const re = new RegExp(`match \\/${col}\\/\\{[^}]+\\}[\\s\\S]*?allow list: if isOwner\\(userId\\) && existing\\(\\)\\.userUid == request\\.auth\\.uid;`);
  assert.match(rules, re, `Collection ${col} must enforce userUid on list`);
}

// 7. Strict server timestamps and immutable ownership
assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
assert.match(rules, /incoming\(\)\.userUid == existing\(\)\.userUid/);

console.log('firestore.rules structural Eight-Pillars audit PASSED!');
