# logins — who tried to log in to your server

Read a Linux auth log: the addresses that tried to log in, the usernames they tried, and how often.

Live page: **https://shakra000.github.io/shakra-linux-logins/**

> **بالعربية:** أداة لينكس تقرأ سجل الدخول (auth.log) وتُظهر من حاول الدخول إلى الخادم ومن أي عنوان، وأسماء المستخدمين التي جرّبها، ومن نجح في الدخول — ومعها صفحة تجرّبها في المتصفح.

**Try it in your browser:** https://shakra000.github.io/shakra-linux-logins/

See who is knocking on your server's SSH door: failed attempts grouped by address, the user names they tried, and the logins that actually succeeded.

## Why

`/var/log/auth.log` is a wall of text. Somewhere in it is the answer to two questions that matter: is someone hammering my server, and did they get in?

`logins` reads the sshd lines and puts those answers at the top, worst address first, with the names each one tried.

## Use it

One line, no install step:

```bash
curl -fsSL -o ~/.local/bin/logins https://raw.githubusercontent.com/shakra000/shakra-linux-logins/main/logins.py && chmod +x ~/.local/bin/logins && sudo logins
```

The log is usually readable by root only, which is why the example uses `sudo`. You can also pipe it:

```bash
sudo cat /var/log/auth.log | logins -
```

Or clone and run it in place:

```bash
git clone https://github.com/shakra000/shakra-linux-logins.git
cd shakra-linux-logins
python3 logins.py /var/log/auth.log
```

## What it prints

```
logins: /var/log/auth.log
  lines read          10
  failed attempts     6 from 2 addresses
  successful logins   2
  unknown users tried 2 (these lines are counted inside the failures above)

FAILED ATTEMPTS, WORST FIRST
  ATTEMPTS LAST SEEN         ADDRESS
  4        17 Dec 07:58:03   45.155.205.233
           tried: admin, root
  2        17 Dec 05:02:10   103.75.190.4
           tried: oracle

SUCCESSFUL LOGINS
  majeda       from 192.168.1.5      password  16 Dec 21:04:11
  majeda       from 192.168.1.5      publickey 17 Dec 08:01:12
```

## What it reads

The lines sshd writes on Debian, Ubuntu and most Linux servers:

- `Failed password for root from 1.2.3.4 port 22 ssh2`
- `Failed password for invalid user admin from 1.2.3.4 port 22 ssh2`
- `Invalid user admin from 1.2.3.4 port 22`
- `Accepted password for majeda from 1.2.3.4 port 22 ssh2`
- `Accepted publickey for majeda from 1.2.3.4 port 22 ssh2`

An invalid-user attempt writes two lines, one `Invalid user` and one `Failed password`. It is counted once, as one attempt, so the numbers are not doubled.

## Options

| Option | What it does |
| --- | --- |
| `path` | The log file. Default: `/var/log/auth.log`. Use `-` to read standard input. |
| `--top N` | How many addresses and logins to show. Default 10. |
| `--json` | Machine readable output for scripts. |

## In the browser

The same reading, without sudo and without uploading anything: https://shakra000.github.io/shakra-linux-logins/

Paste lines from the log, and the page shows the same summary, the same table and the same list of successful logins. Useful when you only have a screenshot of a log, a paste from a support ticket, or a server you cannot install anything on.

## Files

```
logins.py         the command line tool
tests/            python tests for it
docs/index.html   the browser page
docs/logins.js    the same rules in the browser
docs/app.js       wiring the page
docs/styles.css   the dark circuit look
tests/logins.test.cjs  node tests for the browser version
```

## Tests

```bash
python3 tests/test_logins.py     # 14 checks
node tests/logins.test.cjs       # 9 checks, same rules in the browser
```

They cover the four line shapes, the timestamp, the invalid-user double line, grouping and ranking by address, the top limit, a log with no failures, empty input, the JSON report, reading standard input, and a missing file.

## One honest limit

It reads the sshd format above. Fedora, RHEL and CentOS keep their SSH log in `/var/log/secure` with a slightly different prefix, which still matches these lines, but other services (nginx, sudo, the desktop) write their own formats and are ignored on purpose rather than guessed at.

## Ideas or something missing?

Email majidayehyashakra@gmail.com, or open an issue here.

## License

MIT. See [LICENSE](LICENSE).
