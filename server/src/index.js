import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { db, initDatabase, resolvedDbPath, VALID_STATUSES } from './db.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());

// Health check verifying both server and database connection
app.get('/api/health', (_req, res) => {
  try {
    const row = db.prepare('SELECT COUNT(*) AS requests FROM requests').get();
    res.json({
      status: 'ok',
      database: 'connected',
      requestsCount: row.requests,
      databasePath: resolvedDbPath,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: error.message,
    });
  }
});

// List requests (with optional ?status= filter)
app.get('/api/requests', (req, res) => {
  const { status } = req.query;

  if (status && status !== 'all') {
    const requested = String(status).split(',').map((s) => s.trim().toLowerCase());
    const valid = requested.filter((s) => VALID_STATUSES.includes(s));

    if (valid.length === 0) {
      return res.json([]);
    }

    const placeholders = valid.map(() => '?').join(', ');
    const rows = db
      .prepare(`SELECT * FROM requests WHERE status IN (${placeholders}) ORDER BY id DESC`)
      .all(...valid);
    return res.json(rows);
  }

  const rows = db.prepare('SELECT * FROM requests ORDER BY id DESC').all();
  return res.json(rows);
});

// Get single request
app.get('/api/requests/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Request not found' });
  }
  return res.json(row);
});

// Create a new request
app.post('/api/requests', (req, res) => {
  const { title, family_name, category, schedule, location, summary } = req.body ?? {};

  if (!title || !family_name || !category || !schedule || !location || !summary) {
    return res.status(400).json({
      error: 'All fields (title, family_name, category, schedule, location, summary) are required.',
    });
  }

  const info = db
    .prepare(
      `INSERT INTO requests (title, family_name, category, schedule, location, summary, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      String(title).trim(),
      String(family_name).trim(),
      String(category).trim(),
      String(schedule).trim(),
      String(location).trim(),
      String(summary).trim()
    );

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, 'pending', 0)`
  ).run('New request posted', `${String(title).trim()} · ${String(family_name).trim()}`);

  const created = db
    .prepare('SELECT * FROM requests WHERE id = ?')
    .get(Number(info.lastInsertRowid));
  return res.status(201).json(created);
});

// Update request status
app.patch('/api/requests/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body ?? {};

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Expected one of: ${VALID_STATUSES.join(', ')}`,
    });
  }

  const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Request not found' });
  }

  db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  return res.json(updated);
});

// Delete request
app.delete('/api/requests/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM requests WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Request not found' });
  }
  return res.status(204).send();
});

// Notifications endpoints
app.get('/api/notifications', (_req, res) => {
  const rows = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 12').all();
  return res.json(rows);
});

app.post('/api/notifications/read', (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
  return res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`LeafCare server running at http://localhost:${PORT}`);
  console.log(`SQLite database ready at ${resolvedDbPath}`);
});
