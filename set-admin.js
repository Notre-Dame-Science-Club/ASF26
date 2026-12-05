'use strict';
// Usage: node set-admin.js
const readline = require('readline');
const { saveAdmin } = require('./lib');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
async function ask(q) { process.stdout.write(q); const r = await lines.next(); return r.done ? '' : r.value; }

(async () => {
  const username = (await ask('New admin username: ')).trim();
  const password = await ask('New admin password (at least 8 characters, it will be visible while typing): ');
  rl.close();
  if (username.length < 3 || password.length < 8) {
    console.error('\nNot saved. Username needs 3+ characters and password needs 8+.');
    process.exit(1);
  }
  saveAdmin(username, password);
  console.log('\nSaved. Restart the server, then log in at /admin');
})();
