/* node tests/logins.test.cjs -- the page must read logs the same way logins.py does */
const assert = require('node:assert/strict');
const logins = require('../docs/logins.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

const SAMPLE = [
  'Dec 16 21:04:11 server sshd[2201]: Accepted password for majeda from 192.168.1.5 port 51234 ssh2',
  'Dec 17 03:12:01 server sshd[3311]: Invalid user admin from 45.155.205.233 port 44122',
  'Dec 17 03:12:01 server sshd[3311]: Failed password for invalid user admin from 45.155.205.233 port 44122 ssh2',
  'Dec 17 03:14:22 server sshd[3320]: Failed password for root from 45.155.205.233 port 44210 ssh2',
  'Dec 17 05:01:44 server sshd[3401]: Failed password for oracle from 103.75.190.4 port 2211 ssh2',
  'Dec 17 08:01:12 server sshd[3520]: Accepted publickey for majeda from 192.168.1.5 port 55100 ssh2',
  'not an sshd line at all'
].join('\n');

test('counts lines, failures, successes and unknown users', () => {
  const parsed = logins.parseLines(SAMPLE);
  assert.equal(parsed.lines, 7);
  assert.equal(parsed.failures.length, 3);
  assert.equal(parsed.successes.length, 2);
  assert.equal(parsed.invalid.length, 1);
});

test('a failure keeps its user, address, port and time', () => {
  const first = logins.parseLines(SAMPLE).failures[0];
  assert.deepEqual(first, { user: 'admin', address: '45.155.205.233', port: 44122, stamp: '17 Dec 03:12:01' });
});

test('the invalid user line is not counted as a second attempt', () => {
  const parsed = logins.parseLines(SAMPLE);
  const admins = parsed.failures.filter(attempt => attempt.user === 'admin');
  assert.equal(admins.length, 1);
});

test('successful logins keep their method', () => {
  const methods = logins.parseLines(SAMPLE).successes.map(entry => entry.method);
  assert.deepEqual(methods, ['password', 'publickey']);
});

test('lines that are not sshd are ignored', () => {
  assert.deepEqual(logins.parseLines('hello world').failures, []);
});

test('the worst address comes first with its user names', () => {
  const summary = logins.summarise(logins.parseLines(SAMPLE));
  assert.equal(summary.failed, 3);
  assert.equal(summary.addresses, 2);
  assert.equal(summary.top[0].address, '45.155.205.233');
  assert.equal(summary.top[0].attempts, 2);
  assert.deepEqual(summary.top[0].users, ['admin', 'root']);
  assert.equal(summary.top[0].last, '17 Dec 03:14:22');
});

test('the top limit is respected', () => {
  const summary = logins.summarise(logins.parseLines(SAMPLE), 1);
  assert.equal(summary.top.length, 1);
});

test('no failures is a valid answer', () => {
  const summary = logins.summarise(logins.parseLines('Dec 16 21:04:11 server sshd[1]: Accepted password for majeda from 1.2.3.4 port 22 ssh2'));
  assert.equal(summary.failed, 0);
  assert.deepEqual(summary.top, []);
});

test('blank input is handled', () => {
  const summary = logins.summarise(logins.parseLines(''));
  assert.equal(summary.lines, 0);
  assert.equal(summary.failed, 0);
});

console.log('\n' + passed + ' tests passed');
