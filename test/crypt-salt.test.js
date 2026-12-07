'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { identify } = require('../identify.js');

// Public fixture text: HashDetector-Test-2026 (not a real credential).
// Generated with OpenSSL 1.1.1f: openssl passwd <flag> -salt <setting> -stdin
// Flags: -1 / -apr1 / -5 / -6. Settings are the salt, optionally rounds=1000$salt.
// The expected strings are fixed fixtures; npm test does not need OpenSSL.
const vectors = [
  ['md5crypt', 500, '$1$_$Z8uwE4J5i6tS2CXK0ZxrJ0'],
  ['md5crypt', 500, '$1$salt_123$w5dJSMWUP7jfBCZKIheRn/'],
  ['Apache apr1', 1600, '$apr1$_$.iVIdHA0lncaFr2QwqF0v0'],
  ['Apache apr1', 1600, '$apr1$salt_123$fIG/bLWxLwqKmGTihb.U20'],
  ['sha256crypt', 7400, '$5$_$xtre6UC0qToxdY2M/63xZw8EUjQOVV4yNRB5T0yXd2A'],
  ['sha256crypt', 7400, '$5$salt_12345678901$KFmGSbTkA2BMRLncBPG3lU7ppdYDNcz4sWxGh2ffbw8'],
  ['sha256crypt', 7400, '$5$rounds=1000$salt_12345678901$zn1iBp/lOLPhStgFq4aBWxwxBvZWf3ilpPMRWMkKZyB'],
  ['sha512crypt', 1800, '$6$_$KmwG9L22kwKZWCHtC3bs03OvzHk.LTUDPe/aB0EHnXrYbJLYo35/GhAszIkkcurp./iAGD6k56/f4d.Jx2p6N.'],
  ['sha512crypt', 1800, '$6$salt_12345678901$3bllPO78x9LFtxgHFII0ew5HpoYquBcaXwC2B4gNqsWszlAFbfaexu7oZBCcGqfRilfVWgiae/VO9I5G7YA82.'],
  ['sha512crypt', 1800, '$6$rounds=1000$salt_12345678901$QgOnOtimsmMpXEdDtRdASts75uKXtlYeAZ0t6zGhMo4ZnVw19Ks46ikR8dq99WoeXypE5j0E5KI9iTaArkMjl0']
];

for (const [name, mode, hash] of vectors) {
  test('OpenSSL underscore salt: ' + hash.split('$').slice(1, -1).join('$'), () => {
    const result = identify(hash);
    assert.equal(result.kind, 'prefix');
    assert.deepEqual(result.candidates.map(({ name, hashcat }) => [name, hashcat]), [[name, mode]]);
    assert.equal(result.input, hash);
    assert.deepEqual(identify(' \r\n' + hash + '\t '), result);
  });
}

for (const [prefix, maxSalt, digestLength] of [
  ['$1$', 8, 22], ['$apr1$', 8, 22], ['$5$', 16, 43], ['$6$', 16, 86]
]) {
  test(prefix + ' underscore applies only to the salt; existing boundaries stay enforced', () => {
    const digest = 'a'.repeat(digestLength);
    for (const salt of ['_', '_'.repeat(maxSalt), '_a', 'a_', 'a_a']) {
      assert.equal(identify(prefix + salt + '$' + digest).kind, 'prefix', salt);
    }
    for (const salt of ['', '_'.repeat(maxSalt + 1), 'a!', 'a*', 'a:', 'a;', 'a\\',
      'a$', 'a b', 'a\t', 'a\n', 'a\r', 'a\0', 'a\x7f', 'aあ']) {
      assert.equal(identify(prefix + salt + '$' + digest).kind, 'none', JSON.stringify(salt));
    }
    for (const invalidDigest of [digest.slice(1), digest + 'a', '_' + digest.slice(1),
      digest.slice(0, -1) + '_', '!' + digest.slice(1)]) {
      assert.equal(identify(prefix + 'a_' + '$' + invalidDigest).kind, 'none', invalidDigest);
    }
    if (prefix === '$5$' || prefix === '$6$') {
      assert.equal(identify(prefix + 'rounds=1000$_$' + digest).kind, 'prefix');
      for (const rounds of ['', 'abc', '-1', '1_000']) {
        assert.equal(identify(prefix + 'rounds=' + rounds + '$_$' + digest).kind, 'none', rounds);
      }
    }
  });
}

test('underscore is not added to bcrypt or phpass', () => {
  assert.equal(identify('$2b$12$' + '_' + 'a'.repeat(52)).kind, 'none');
  assert.equal(identify('$P$' + '_' + 'a'.repeat(30)).kind, 'none');
});
