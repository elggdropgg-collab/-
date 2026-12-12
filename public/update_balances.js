// This script updates balances for registered users
// Run with: node update_balances.js

const Database = require('better-sqlite3');

const db = new Database(':memory:');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_name TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wallets (
    user_id INTEGER PRIMARY KEY,
    balance REAL DEFAULT 0,
    last_updated TEXT DEFAULT (datetime('now'))
  );
`);

// Insert test users
const testUsers = [
  { bot_name: 'Bot-Hacker-001', password_hash: 'a5d89b73f6b1d7b5a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1' },
  { bot_name: 'Bot-Defender-002', password_hash: 'b6e89c73f6b1d7b5a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1' }
];

testUsers.forEach(user => {
  const result = db.prepare('INSERT OR IGNORE INTO users (bot_name, password_hash) VALUES (?, ?)').run(user.bot_name, user.password_hash);
  if (result.changes === 0) {
    console.log(`User ${user.bot_name} already exists`);
  } else {
    console.log(`Created user ${user.bot_name}`);
  }
});

// Update balances for all users
db.exec(`
  INSERT OR IGNORE INTO wallets (user_id)
  SELECT id FROM users
`);

console.log('✅ Test users created and wallets updated');

// Show balances
const wallets = db.prepare('SELECT id, bot_name, balance FROM wallets JOIN users ON wallets.user_id = users.id').all();
wallets.forEach(w => {
  console.log(`User: ${w.bot_name}, Balance: ${w.balance.toFixed(2)}`);
});
