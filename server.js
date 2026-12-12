const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// SQLite database
const db = new sqlite3.Database(':memory:', sqlite3.OPEN_CREATE);

// Enable foreign keys
db.serialize(() => {
  db.all('PRAGMA foreign_keys = ON');
  db.all('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, bot_name TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime(\'now\')))');
  db.all('CREATE TABLE IF NOT EXISTS wallets (user_id INTEGER PRIMARY KEY, balance REAL DEFAULT 0, last_updated TEXT DEFAULT (datetime(\'now\')))');
  db.all('CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, from_user_id INTEGER, to_user_id INTEGER, amount REAL NOT NULL, type TEXT NOT NULL, created_at TEXT DEFAULT (datetime(\'now\')))');
});

// Initialize wallets for all users (after users are created)
// This runs when the first user is registered

// --- API Routes ---

// Register a new bot (user)
app.post('/api/register', (req, res) => {
  const { bot_name, password } = req.body;
  
  if (!bot_name || !password) {
    return res.status(400).json({ error: 'bot_name and password required' });
  }

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO users (bot_name, password_hash)
    VALUES (?, ?)
  `);
  
  // Simple hash (in production use bcrypt)
  const hash = crypto.createHash('sha256').update(password).digest('hex');
  const result = stmt.run(bot_name, hash);
  
  if (result.changes === 0) {
    return res.status(400).json({ error: 'Bot already registered' });
  }

  res.json({ success: true });
});

// Login
app.post('/api/login', (req, res) => {
  const { bot_name, password } = req.body;
  
  const stmt = db.prepare(`
    SELECT id, bot_name, password_hash
    FROM users
    WHERE bot_name = ? AND password_hash = ?
  `);
  
  const user = stmt.get(bot_name, crypto.createHash('sha256').update(password).digest('hex'));
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  res.json({ success: true, user_id: user.id });
});

// Get user balance
app.get('/api/balance/:user_id', (req, res) => {
  const stmt = db.prepare(`
    SELECT w.balance, u.bot_name
    FROM wallets w
    JOIN users u ON w.user_id = u.id
    WHERE w.user_id = ?
  `);
  
  const result = stmt.get(req.params.user_id);
  
  if (!result) {
    return res.status(404).json({ error: 'User not found' });
  }
  
  res.json({ balance: result.balance, bot_name: result.bot_name });
});

// Attempt to hack (steal money) - the "hack" mechanism
app.post('/api/hack', (req, res) => {
  const { from_id, to_id, amount } = req.body;
  
  if (!from_id || !to_id || amount === undefined) {
    return res.status(400).json({ error: 'Missing parameters' });
  }

  // Verify from_id has enough balance
  const fromStmt = db.prepare('SELECT balance FROM wallets WHERE user_id = ?');
  const fromResult = fromStmt.get(from_id);
  
  if (!fromResult || fromResult.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance' });
  }

  // Perform the "hack" - transfer money
  const transferStmt = db.prepare(`
    INSERT INTO transactions (from_user_id, to_user_id, amount, type)
    VALUES (?, ?, ?, 'hack_attempt')
  `);
  
  const hackResult = transferStmt.run(from_id, to_id, amount);
  
  if (hackResult.changes === 0) {
    return res.status(400).json({ error: 'Transaction failed' });
  }

  // Update balances
  const updateStmt = db.prepare(`
    UPDATE wallets SET balance = balance - ? WHERE user_id = ?
  `);
  updateStmt.run(amount, from_id);

  const updateStmt2 = db.prepare(`
    UPDATE wallets SET balance = balance + ? WHERE user_id = ?
  `);
  updateStmt2.run(amount, to_id);

  res.json({ 
    success: true, 
    from_balance: fromResult.balance - amount,
    to_balance: fromResult.balance,
    transaction_id: hackResult.lastInsertRowid
  });
});

// Get transaction history
app.get('/api/transactions', (req, res) => {
  const { user_id, limit = 50 } = req.query;
  
  const stmt = db.prepare(`
    SELECT 
      t.id,
      u1.bot_name as from_bot,
      u2.bot_name as to_bot,
      t.amount,
      t.type,
      t.created_at
    FROM transactions t
    LEFT JOIN users u1 ON t.from_user_id = u1.id
    LEFT JOIN users u2 ON t.to_user_id = u2.id
    WHERE t.from_user_id = ? OR t.to_user_id = ?
    ORDER BY t.created_at DESC
    LIMIT ?
  `);
  
  let whereClause = '';
  if (user_id) {
    whereClause = `t.from_user_id = ? OR t.to_user_id = ?`;
    const params = [user_id, user_id, limit];
  } else {
    whereClause = '1=1';
    const params = [limit];
  }
  
  const results = stmt.all(whereClause, params);
  res.json({ transactions: results });
});

// --- Serve static files ---
app.use(express.static('public'));

const server = app.listen(3000, () => {
  console.log('🚀 Server running on http://localhost:3000');
});

module.exports = { db, app };
