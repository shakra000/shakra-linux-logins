/* Wires the page to the parser in logins.js. */
(function () {
  'use strict';

  var logins = window.ShakraLogins;

  var input = document.getElementById('log');
  var statusEl = document.getElementById('status');
  var resultsEl = document.getElementById('results');
  var reportEl = document.getElementById('report');
  var attemptsEl = document.getElementById('attempts');
  var tableHead = document.getElementById('table-head');
  var successBlock = document.getElementById('success-block');
  var successesEl = document.getElementById('successes');

  var SAMPLE = [
    'Dec 16 21:04:11 server sshd[2201]: Accepted password for majeda from 192.168.1.5 port 51234 ssh2',
    'Dec 17 03:12:01 server sshd[3311]: Invalid user admin from 45.155.205.233 port 44122',
    'Dec 17 03:12:01 server sshd[3311]: Failed password for invalid user admin from 45.155.205.233 port 44122 ssh2',
    'Dec 17 03:12:09 server sshd[3313]: Invalid user root from 45.155.205.233 port 44188',
    'Dec 17 03:12:09 server sshd[3313]: Failed password for invalid user root from 45.155.205.233 port 44188 ssh2',
    'Dec 17 03:14:22 server sshd[3320]: Failed password for root from 45.155.205.233 port 44210 ssh2',
    'Dec 17 05:01:44 server sshd[3401]: Failed password for oracle from 103.75.190.4 port 2211 ssh2',
    'Dec 17 05:02:10 server sshd[3402]: Failed password for oracle from 103.75.190.4 port 2213 ssh2',
    'Dec 17 07:58:03 server sshd[3510]: Failed password for admin from 45.155.205.233 port 55010 ssh2',
    'Dec 17 08:01:12 server sshd[3520]: Accepted publickey for majeda from 192.168.1.5 port 55100 ssh2'
  ].join('\n');

  var timer = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function plural(count, word, pluralWord) {
    return count + ' ' + (count === 1 ? word : (pluralWord || word + 's'));
  }

  function setStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.className = 'status' + (isError ? ' error' : '');
  }

  function render() {
    var text = input.value;

    if (!text.trim()) {
      resultsEl.hidden = true;
      setStatus('Paste some lines to start.');
      return;
    }

    var parsed = logins.parseLines(text);
    var summary = logins.summarise(parsed, 10);

    if (!summary.failed && !summary.successful) {
      resultsEl.hidden = true;
      setStatus('No sshd lines found in that text. It is looking for lines with "Failed password" or "Accepted password".', true);
      return;
    }

    resultsEl.hidden = false;

    var items = [];
    items.push({ html: 'Read <strong>' + plural(summary.lines, 'line') + '</strong>.' });
    items.push({
      kind: summary.failed ? 'warn' : 'good',
      html: summary.failed
        ? '<strong>' + plural(summary.failed, 'failed attempt') + '</strong> from <strong>' + plural(summary.addresses, 'address', 'addresses') + '</strong>.'
        : 'No failed attempts in these lines.'
    });
    items.push({
      kind: summary.successful ? 'good' : '',
      html: summary.successful
        ? '<strong>' + plural(summary.successful, 'login') + '</strong> succeeded.'
        : 'No successful logins in these lines.'
    });
    if (summary.invalidUserLines) {
      items.push({ html: plural(summary.invalidUserLines, 'line') + ' about a user name that does not exist (counted inside the failures above).' });
    }

    reportEl.innerHTML = items.map(function (item) {
      return '<li class="' + (item.kind || '') + '">' + item.html + '</li>';
    }).join('');

    if (summary.top.length) {
      tableHead.hidden = false;
      attemptsEl.innerHTML =
        '<thead><tr><th scope="col">Attempts</th><th scope="col">Address</th><th scope="col">User names tried</th><th scope="col">Last seen</th></tr></thead>' +
        '<tbody>' + summary.top.map(function (entry) {
          return '<tr><td class="count">' + entry.attempts + '</td>' +
            '<td>' + escapeHtml(entry.address) + '</td>' +
            '<td class="tried">' + entry.users.map(escapeHtml).join(', ') + '</td>' +
            '<td>' + escapeHtml(entry.last) + '</td></tr>';
        }).join('') + '</tbody>';
    } else {
      tableHead.hidden = true;
      attemptsEl.innerHTML = '';
    }

    if (summary.successes.length) {
      successBlock.hidden = false;
      successesEl.innerHTML = summary.successes.map(function (entry) {
        return '<li><b>' + escapeHtml(entry.user) + '</b> from ' + escapeHtml(entry.address) +
          ' · ' + escapeHtml(entry.method) + ' · ' + escapeHtml(entry.stamp) + '</li>';
      }).join('');
    } else {
      successBlock.hidden = true;
    }

    setStatus('Done. Nothing was sent anywhere: the lines stayed in this tab.');
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(render, 200);
  }

  input.addEventListener('input', schedule);

  document.getElementById('sample').addEventListener('click', function () {
    input.value = SAMPLE;
    render();
  });

  document.getElementById('clear').addEventListener('click', function () {
    input.value = '';
    input.focus();
    render();
  });

  render();
})();
