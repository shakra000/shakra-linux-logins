/*!
 * Shakra logins core
 * Read sshd lines and say who tried, from where, and who got in.
 * Same rules as logins.py. No dependencies.
 */
(function (root) {
  'use strict';

  var STAMP = /^([A-Z][a-z]{2})\s+(\d{1,2}) (\d{2}:\d{2}:\d{2})/;
  var FAILED = /Failed password for (?:invalid user )?(\S+) from ([\w.:]+) port (\d+)/;
  var INVALID = /Invalid user (\S+) from ([\w.:]+)/;
  var ACCEPTED = /Accepted (password|publickey) for (\S+) from ([\w.:]+) port (\d+)/;

  function parseLines(text) {
    var failures = [];
    var successes = [];
    var invalid = [];
    var lines = String(text == null ? '' : text).split('\n');
    var read = 0;

    lines.forEach(function (line) {
      if (line.trim() === '') return;
      read += 1;

      var stampMatch = line.match(STAMP);
      var stamp = stampMatch ? (Number(stampMatch[2]) + ' ' + stampMatch[1] + ' ' + stampMatch[3]) : '';

      var failed = line.match(FAILED);
      if (failed) {
        failures.push({ user: failed[1], address: failed[2], port: Number(failed[3]), stamp: stamp });
        return;
      }
      var bad = line.match(INVALID);
      if (bad) {
        invalid.push({ user: bad[1], address: bad[2], stamp: stamp });
        return;
      }
      var accepted = line.match(ACCEPTED);
      if (accepted) {
        successes.push({ user: accepted[2], address: accepted[3], method: accepted[1], port: Number(accepted[4]), stamp: stamp });
      }
    });

    return { failures: failures, successes: successes, invalid: invalid, lines: read };
  }

  function summarise(parsed, top) {
    var limit = top || 10;
    var byAddress = {};
    var order = [];

    parsed.failures.forEach(function (attempt) {
      if (!byAddress[attempt.address]) {
        byAddress[attempt.address] = { address: attempt.address, attempts: 0, users: [], last: '' };
        order.push(attempt.address);
      }
      var entry = byAddress[attempt.address];
      entry.attempts += 1;
      if (entry.users.indexOf(attempt.user) === -1) entry.users.push(attempt.user);
      if (attempt.stamp) entry.last = attempt.stamp;
    });

    var ranked = order.map(function (address) { return byAddress[address]; });
    ranked.sort(function (a, b) { return b.attempts - a.attempts; });

    var userCounts = {};
    parsed.failures.forEach(function (attempt) {
      userCounts[attempt.user] = (userCounts[attempt.user] || 0) + 1;
    });
    var users = Object.keys(userCounts).map(function (name) {
      return { user: name, attempts: userCounts[name] };
    }).sort(function (a, b) { return b.attempts - a.attempts; });

    return {
      lines: parsed.lines,
      failed: parsed.failures.length,
      addresses: ranked.length,
      successful: parsed.successes.length,
      invalidUserLines: parsed.invalid.length,
      top: ranked.slice(0, limit),
      users: users.slice(0, limit),
      successes: parsed.successes
    };
  }

  var api = { parseLines: parseLines, summarise: summarise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ShakraLogins = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
