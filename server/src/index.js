import crypto from 'node:crypto';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import {
  db,
  initDatabase,
  resolvedDbPath,
  VALID_ROLES,
  VALID_STATUSES,
} from './db.js';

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
app.use(express.json({ limit: '4mb' }));

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s\-()]{7,20}$/;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function getSafeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    neighbourhood: row.neighbourhood,
    role: row.role,
    photo_data: row.photo_data || null,
    created_at: row.created_at,
  };
}

// Health check verifying both server and database connection
app.get('/api/health', (_req, res) => {
  try {
    const reqCount = db.prepare('SELECT COUNT(*) AS count FROM requests').get().count;
    const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    res.json({
      status: 'ok',
      database: 'connected',
      requestsCount: reqCount,
      usersCount: userCount,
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

// Registration endpoint for parents and caregivers
app.post('/api/auth/register', (req, res) => {
  const {
    full_name,
    email,
    phone,
    password,
    neighbourhood,
    role,
    photo_data,
  } = req.body ?? {};

  const errors = {};
  const cleanName = String(full_name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPhone = String(phone ?? '').trim();
  const rawPassword = String(password ?? '');
  const cleanNeighbourhood = String(neighbourhood ?? '').trim();
  const cleanRole = String(role ?? '').trim().toLowerCase();

  if (cleanName.length < 2) {
    errors.full_name = 'Please enter your full name.';
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!PHONE_REGEX.test(cleanPhone)) {
    errors.phone = 'Please enter a valid phone number.';
  }
  if (rawPassword.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }
  if (cleanNeighbourhood.length < 2) {
    errors.neighbourhood = 'Please enter your neighbourhood.';
  }
  if (!VALID_ROLES.includes(cleanRole)) {
    errors.role = 'Please choose either Parent or Caregiver.';
  }

  let cleanPhoto = null;
  if (photo_data !== undefined && photo_data !== null && photo_data !== '') {
    const photoStr = String(photo_data);
    if (!photoStr.startsWith('data:image/')) {
      errors.photo_data = 'Optional photo must be a valid image file.';
    } else if (photoStr.length > 3 * 1024 * 1024) {
      errors.photo_data = 'Photo is too large. Please choose an image under 2 MB.';
    } else {
      cleanPhoto = photoStr;
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      error: 'Please correct the highlighted fields.',
      fieldErrors: errors,
    });
  }

  // Explicitly block duplicate emails
  const existing = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)')
    .get(cleanEmail);
  if (existing) {
    return res.status(409).json({
      error: 'An account with this email already exists.',
      fieldErrors: {
        email: 'This email is already registered. Please use a different email.',
      },
    });
  }

  const { salt, hash } = hashPassword(rawPassword);

  try {
    const info = db
      .prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, password_salt, neighbourhood, role, photo_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        cleanName,
        cleanEmail,
        cleanPhone,
        hash,
        salt,
        cleanNeighbourhood,
        cleanRole,
        cleanPhoto
      );

    db.prepare(
      `INSERT INTO notifications (title, message, status, is_read)
       VALUES (?, ?, 'accepted', 0)`
    ).run(
      'New member joined LeafCare',
      `${cleanName} (${cleanRole}) · ${cleanNeighbourhood}`
    );

    const created = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(info.lastInsertRowid));

    return res.status(201).json({
      message: 'Account created successfully.',
      user: getSafeUser(created),
    });
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
        fieldErrors: {
          email: 'This email is already registered. Please use a different email.',
        },
      });
    }
    return res.status(500).json({ error: 'Unable to create account right now.' });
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
