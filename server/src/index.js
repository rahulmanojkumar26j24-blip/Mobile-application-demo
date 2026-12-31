import crypto from 'node:crypto';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import {
  db,
  hashPassword,
  initDatabase,
  resolvedDbPath,
  VALID_STATUSES,
  verifyPassword,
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
    bio: row.bio || '',
    experience: row.experience || '',
    skills: row.skills || '',
    availability: row.availability || '',
    created_at: row.created_at,
  };
}

function createSession(userId, rememberMe = false) {
  const token = crypto.randomBytes(32).toString('hex');
  const durationMs = rememberMe
    ? 30 * 24 * 60 * 60 * 1000 // 30 days
    : 24 * 60 * 60 * 1000; // 24 hours
  const expiresAt = new Date(Date.now() + durationMs).toISOString();

  db.prepare(
    `INSERT INTO sessions (token, user_id, remember_me, expires_at)
     VALUES (?, ?, ?, ?)`
  ).run(token, userId, rememberMe ? 1 : 0, expiresAt);

  return { token, expires_at: expiresAt };
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Please sign in to access this area.' });
  }

  const session = db
    .prepare(
      `SELECT s.token, s.expires_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!session) {
    return res.status(401).json({ error: 'Session is invalid. Please sign in again.' });
  }

  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  if (session.account_status === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(session.id);
    return res.status(403).json({ error: 'This account is suspended. Please contact support.' });
  }

  req.sessionToken = token;
  req.user = getSafeUser(session);
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to view this dashboard.' });
    }
    return next();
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

  if (cleanName.length < 2) errors.full_name = 'Please enter your full name.';
  if (!EMAIL_REGEX.test(cleanEmail)) errors.email = 'Please enter a valid email address.';
  if (!PHONE_REGEX.test(cleanPhone)) errors.phone = 'Please enter a valid phone number.';
  if (rawPassword.length < 8) errors.password = 'Password must be at least 8 characters long.';
  if (cleanNeighbourhood.length < 2) errors.neighbourhood = 'Please enter your neighbourhood.';
  if (!['parent', 'caregiver'].includes(cleanRole)) {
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

    const userId = Number(info.lastInsertRowid);
    const session = createSession(userId, true);

    db.prepare(
      `INSERT INTO notifications (title, message, status, is_read)
       VALUES (?, ?, 'accepted', 0)`
    ).run(
      'New member joined LeafCare',
      `${cleanName} (${cleanRole}) · ${cleanNeighbourhood}`
    );

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

    return res.status(201).json({
      message: 'Account created successfully.',
      token: session.token,
      expires_at: session.expires_at,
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

// Sign in with email and password
app.post('/api/auth/login', (req, res) => {
  const { email, password, rememberMe } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!EMAIL_REGEX.test(cleanEmail) || !rawPassword) {
    return res.status(400).json({ error: 'Please enter both a valid email and password.' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(cleanEmail);

  if (!user || !verifyPassword(rawPassword, user.password_salt, user.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  if (user.account_status === 'suspended') {
    return res.status(403).json({
      error: 'This account has been suspended. Please contact LeafCare support.',
    });
  }

  const session = createSession(user.id, Boolean(rememberMe));
  return res.json({
    token: session.token,
    expires_at: session.expires_at,
    rememberMe: Boolean(rememberMe),
    user: getSafeUser(user),
  });
});

// Restore current session
app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// Get authenticated user's profile
app.get('/api/profile', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// Update authenticated user's profile immediately in SQLite
app.put('/api/profile', requireAuth, (req, res) => {
  const {
    full_name,
    email,
    phone,
    neighbourhood,
    photo_data,
    bio,
    experience,
    skills,
    availability,
    current_password,
    new_password,
  } = req.body ?? {};

  const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!currentRow) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  const errors = {};
  const cleanName = String(full_name ?? currentRow.full_name).trim();
  const cleanEmail = String(email ?? currentRow.email).trim().toLowerCase();
  const cleanPhone = String(phone ?? currentRow.phone).trim();
  const cleanNeighbourhood = String(neighbourhood ?? currentRow.neighbourhood).trim();
  const cleanBio = String(bio ?? currentRow.bio ?? '').trim();
  const cleanExperience = String(experience ?? currentRow.experience ?? '').trim();
  const cleanSkills = String(skills ?? currentRow.skills ?? '').trim();
  const cleanAvailability = String(availability ?? currentRow.availability ?? '').trim();

  if (cleanName.length < 2) errors.full_name = 'Please enter your full name.';
  if (!EMAIL_REGEX.test(cleanEmail)) errors.email = 'Please enter a valid email address.';
  if (!PHONE_REGEX.test(cleanPhone)) errors.phone = 'Please enter a valid phone number.';
  if (cleanNeighbourhood.length < 2) errors.neighbourhood = 'Please enter your neighbourhood.';

  if (cleanEmail !== currentRow.email.toLowerCase()) {
    const duplicate = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?')
      .get(cleanEmail, req.user.id);
    if (duplicate) {
      errors.email = 'Another account is already using this email.';
    }
  }

  let cleanPhoto = currentRow.photo_data || null;
  if (photo_data !== undefined) {
    if (photo_data === null || photo_data === '') {
      cleanPhoto = null;
    } else {
      const photoStr = String(photo_data);
      if (!photoStr.startsWith('data:image/')) {
        errors.photo_data = 'Profile photo must be a valid image file.';
      } else if (photoStr.length > 3 * 1024 * 1024) {
        errors.photo_data = 'Photo must be under 2 MB.';
      } else {
        cleanPhoto = photoStr;
      }
    }
  }

  let nextHash = currentRow.password_hash;
  let nextSalt = currentRow.password_salt;
  const rawNewPass = String(new_password ?? '');
  const rawCurPass = String(current_password ?? '');

  if (rawNewPass.length > 0) {
    if (!rawCurPass) {
      errors.current_password = 'Enter your current password to set a new one.';
    } else if (!verifyPassword(rawCurPass, currentRow.password_salt, currentRow.password_hash)) {
      errors.current_password = 'Current password is incorrect.';
    } else if (rawNewPass.length < 8) {
      errors.new_password = 'New password must be at least 8 characters long.';
    } else {
      const updatedCreds = hashPassword(rawNewPass);
      nextHash = updatedCreds.hash;
      nextSalt = updatedCreds.salt;
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      error: 'Please check the highlighted fields.',
      fieldErrors: errors,
    });
  }

  db.prepare(
    `UPDATE users
     SET full_name = ?, email = ?, phone = ?, neighbourhood = ?, photo_data = ?,
         bio = ?, experience = ?, skills = ?, availability = ?,
         password_hash = ?, password_salt = ?
     WHERE id = ?`
  ).run(
    cleanName,
    cleanEmail,
    cleanPhone,
    cleanNeighbourhood,
    cleanPhoto,
    cleanBio,
    cleanExperience,
    cleanSkills,
    cleanAvailability,
    nextHash,
    nextSalt,
    req.user.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({
    message: 'Profile updated successfully.',
    user: getSafeUser(updated),
  });
});

// Log out (invalidate session)
app.post('/api/auth/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
  return res.json({ message: 'Logged out successfully.' });
});

// Password reset request
app.post('/api/auth/forgot-password', (req, res) => {
  const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const user = db
    .prepare('SELECT id, email FROM users WHERE LOWER(email) = LOWER(?)')
    .get(cleanEmail);

  if (!user) {
    return res.json({
      message: 'If an account matches that email, a reset code has been generated.',
    });
  }

  const resetToken = crypto.randomBytes(6).toString('hex').toUpperCase();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO password_resets (token, user_id, expires_at, used)
     VALUES (?, ?, ?, 0)`
  ).run(resetToken, user.id, expiresAt);

  return res.json({
    message: 'Reset code created. It expires in 30 minutes.',
    demoResetToken: resetToken,
  });
});

// Complete password reset
app.post('/api/auth/reset-password', (req, res) => {
  const token = String(req.body?.token ?? '').trim().toUpperCase();
  const newPassword = String(req.body?.newPassword ?? '');

  if (!token) {
    return res.status(400).json({ error: 'Please enter your reset code.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const record = db
    .prepare('SELECT * FROM password_resets WHERE token = ? AND used = 0')
    .get(token);

  if (!record || new Date(record.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'This reset code is invalid or expired.' });
  }

  const { salt, hash } = hashPassword(newPassword);

  db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
    hash,
    salt,
    record.user_id
  );
  db.prepare('UPDATE password_resets SET used = 1 WHERE token = ?').run(token);
  // Invalidate older sessions after password change
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id);

  return res.json({ message: 'Your password has been updated. Please sign in.' });
});

// Protected Role-Based Dashboards
app.get('/api/dashboard/parent', requireAuth, requireRole('parent'), (req, res) => {
  const requests = db.prepare('SELECT * FROM requests ORDER BY id DESC').all();
  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 6')
    .all();
  const offers = db
    .prepare(
      `SELECT o.*, r.title AS request_title
       FROM caregiver_offers o
       JOIN requests r ON r.id = o.request_id
       ORDER BY CASE WHEN o.status = 'new' THEN 0 ELSE 1 END, o.id DESC`
    )
    .all();

  return res.json({
    role: 'parent',
    user: req.user,
    stats: {
      total: requests.length,
      pending: requests.filter((r) => r.status === 'pending').length,
      accepted: requests.filter((r) => r.status === 'accepted').length,
      active: requests.filter((r) => r.status === 'active' || r.status === 'in_progress').length,
      completed: requests.filter((r) => r.status === 'completed').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
      cancelled: requests.filter((r) => r.status === 'cancelled').length,
    },
    requests,
    offers,
    recentUpdates: notifications.slice(0, 4),
    notifications,
  });
});

// Parent accepts or declines a caregiver offer
app.patch('/api/offers/:id', requireAuth, requireRole('parent'), (req, res) => {
  const id = Number(req.params.id);
  const decision = String(req.body?.status ?? '').toLowerCase();
  if (!['accepted', 'declined'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be accepted or declined.' });
  }

  const offer = db
    .prepare(
      `SELECT o.*, r.title AS request_title
       FROM caregiver_offers o
       JOIN requests r ON r.id = o.request_id
       WHERE o.id = ?`
    )
    .get(id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer not found.' });
  }

  db.prepare('UPDATE caregiver_offers SET status = ? WHERE id = ?').run(decision, id);

  if (decision === 'accepted') {
    db.prepare("UPDATE requests SET status = 'accepted' WHERE id = ?").run(offer.request_id);
  }

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, ?, 0)`
  ).run(
    decision === 'accepted' ? 'Caregiver offer accepted' : 'Caregiver offer declined',
    `${offer.caregiver_name} · ${offer.request_title}`,
    decision === 'accepted' ? 'accepted' : 'cancelled'
  );

  const updated = db.prepare('SELECT * FROM caregiver_offers WHERE id = ?').get(id);
  return res.json(updated);
});

app.get('/api/dashboard/caregiver', requireAuth, requireRole('caregiver'), (req, res) => {
  const requests = db.prepare('SELECT * FROM requests ORDER BY id DESC').all();
  const offers = db.prepare('SELECT * FROM caregiver_offers ORDER BY id DESC').all();
  const calendar = db
    .prepare(
      'SELECT * FROM caregiver_availability WHERE user_id = ? ORDER BY id DESC LIMIT 6'
    )
    .all(req.user.id);
  const recentActivity = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 5')
    .all();

  return res.json({
    role: 'caregiver',
    user: req.user,
    stats: {
      totalOffers: offers.length,
      openRequests: requests.filter((r) => r.status === 'pending').length,
      pendingReplies: offers.filter((o) => o.status === 'new').length,
      active: requests.filter((r) => ['accepted', 'active', 'in_progress'].includes(r.status)).length,
      completed: requests.filter((r) => r.status === 'completed').length,
    },
    openRequests: requests.filter((r) => r.status === 'pending'),
    exchanges: requests.filter((r) =>
      ['accepted', 'active', 'in_progress', 'completed', 'rejected', 'cancelled'].includes(r.status)
    ),
    calendar,
    recentActivity,
  });
});

// ==========================================================================
// Explore Caregivers: Offers of Help API (post, edit, remove, list)
// ==========================================================================
app.get('/api/caregiver-offers', (req, res) => {
  const query = String(req.query.q ?? '').trim().toLowerCase();
  const hood = String(req.query.neighbourhood ?? 'all').trim().toLowerCase();

  const clauses = [];
  const params = [];

  if (hood && hood !== 'all') {
    clauses.push('LOWER(o.neighbourhood) = ?');
    params.push(hood);
  }

  if (query) {
    clauses.push(
      `(LOWER(o.title) LIKE ? OR LOWER(o.skills) LIKE ? OR LOWER(o.experience) LIKE ? OR LOWER(o.preferred_ages) LIKE ? OR LOWER(o.neighbourhood) LIKE ? OR LOWER(o.notes) LIKE ? OR LOWER(u.full_name) LIKE ?)`
    );
    const like = `%${query}%`;
    params.push(like, like, like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const offers = db
    .prepare(
      `SELECT o.*, u.full_name AS caregiver_name, u.photo_data AS caregiver_photo,
              u.verification_status AS verification_status,
              ROUND((SELECT AVG(rv.rating) FROM reviews rv WHERE rv.reviewee_id = o.user_id), 1) AS average_rating,
              (SELECT COUNT(*) FROM reviews rv WHERE rv.reviewee_id = o.user_id) AS review_count
       FROM caregiver_help_offers o
       JOIN users u ON u.id = o.user_id
       ${whereSql}
       ORDER BY o.id DESC`
    )
    .all(...params);

  const neighbourhoods = db
    .prepare('SELECT DISTINCT neighbourhood FROM caregiver_help_offers ORDER BY neighbourhood ASC')
    .all()
    .map((r) => r.neighbourhood)
    .filter(Boolean);

  return res.json({ offers, neighbourhoods });
});

app.post('/api/caregiver-offers', requireAuth, requireRole('caregiver', 'admin'), (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const available_dates = String(req.body?.available_dates ?? '').trim();
  const time_slots = String(req.body?.time_slots ?? '').trim();
  const neighbourhood = String(req.body?.neighbourhood ?? req.user.neighbourhood).trim();
  const experience = String(req.body?.experience ?? '').trim();
  const skills = String(req.body?.skills ?? '').trim();
  const preferred_ages = String(req.body?.preferred_ages ?? '').trim();
  const notes = String(req.body?.notes ?? '').trim();

  if (!title || !available_dates || !time_slots || !neighbourhood || !experience || !skills || !preferred_ages) {
    return res.status(400).json({
      error: 'Please fill in title, dates, time slots, neighbourhood, experience, skills, and preferred ages.',
    });
  }

  const info = db
    .prepare(
      `INSERT INTO caregiver_help_offers (
        user_id, title, available_dates, time_slots, neighbourhood,
        experience, skills, preferred_ages, notes, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    )
    .run(
      req.user.id,
      title,
      available_dates,
      time_slots,
      neighbourhood,
      experience,
      skills,
      preferred_ages,
      notes
    );

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, 'active', 0)`
  ).run('New caregiver offer posted', `${req.user.full_name} · ${title}`);

  const created = db
    .prepare(
      `SELECT o.*, u.full_name AS caregiver_name, u.photo_data AS caregiver_photo
       FROM caregiver_help_offers o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`
    )
    .get(Number(info.lastInsertRowid));

  return res.status(201).json(created);
});

app.put('/api/caregiver-offers/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM caregiver_help_offers WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Caregiver offer not found.' });
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only edit your own offers.' });
  }

  const title = String(req.body?.title ?? existing.title).trim();
  const available_dates = String(req.body?.available_dates ?? existing.available_dates).trim();
  const time_slots = String(req.body?.time_slots ?? existing.time_slots).trim();
  const neighbourhood = String(req.body?.neighbourhood ?? existing.neighbourhood).trim();
  const experience = String(req.body?.experience ?? existing.experience).trim();
  const skills = String(req.body?.skills ?? existing.skills).trim();
  const preferred_ages = String(req.body?.preferred_ages ?? existing.preferred_ages).trim();
  const notes = String(req.body?.notes ?? existing.notes ?? '').trim();

  if (!title || !available_dates || !time_slots || !neighbourhood) {
    return res.status(400).json({
      error: 'Title, dates, time slots, and neighbourhood are required.',
    });
  }

  db.prepare(
    `UPDATE caregiver_help_offers
     SET title = ?, available_dates = ?, time_slots = ?, neighbourhood = ?,
         experience = ?, skills = ?, preferred_ages = ?, notes = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title,
    available_dates,
    time_slots,
    neighbourhood,
    experience,
    skills,
    preferred_ages,
    notes,
    id
  );

  const updated = db
    .prepare(
      `SELECT o.*, u.full_name AS caregiver_name, u.photo_data AS caregiver_photo
       FROM caregiver_help_offers o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`
    )
    .get(id);
  return res.json(updated);
});

app.delete('/api/caregiver-offers/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM caregiver_help_offers WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Caregiver offer not found.' });
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only remove your own offers.' });
  }

  db.prepare('DELETE FROM caregiver_help_offers WHERE id = ?').run(id);
  return res.json({ message: 'Offer removed.' });
});

function hasOverlappingSlot(userId, slotDate, startTime, endTime, excludeId = null) {
  if (!slotDate || !startTime || !endTime) return null;
  const rows = db
    .prepare(
      `SELECT id, start_time, end_time, day_label
       FROM caregiver_availability
       WHERE user_id = ? AND slot_date = ? AND start_time != '' AND end_time != ''
         ${excludeId ? 'AND id != ?' : ''}`
    )
    .all(...(excludeId ? [userId, slotDate, excludeId] : [userId, slotDate]));

  return rows.find((row) => startTime < row.end_time && endTime > row.start_time) || null;
}

function formatDayLabel(isoDate) {
  if (!isoDate) return '';
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

// View a caregiver's availability calendar (owner, admin, or approved connected/exchange parents only)
app.get('/api/calendar/:caregiverId', requireAuth, (req, res) => {
  const caregiverId = Number(req.params.caregiverId);
  const caregiver = db
    .prepare('SELECT id, full_name, role, neighbourhood, photo_data FROM users WHERE id = ?')
    .get(caregiverId);

  if (!caregiver) {
    return res.status(404).json({ error: 'Caregiver not found.' });
  }

  const isOwner = req.user.id === caregiverId;
  const isAdmin = req.user.role === 'admin';
  const isApprovedParent = canMessageUser(req.user.id, caregiverId);

  if (!isOwner && !isAdmin && !isApprovedParent) {
    return res.status(403).json({
      error: 'Only approved parents (connected or sharing an accepted exchange) can view this calendar.',
    });
  }

  const slots = db
    .prepare(
      `SELECT * FROM caregiver_availability
       WHERE user_id = ?
       ORDER BY CASE WHEN slot_date = '' THEN 1 ELSE 0 END ASC, slot_date ASC, start_time ASC, id DESC`
    )
    .all(caregiverId);

  return res.json({ caregiver, slots, canEdit: isOwner || isAdmin });
});

// Caregiver shares a new availability slot (with overlap prevention)
app.post('/api/caregiver/availability', requireAuth, requireRole('caregiver', 'admin'), (req, res) => {
  const slotDate = String(req.body?.slot_date ?? '').trim();
  const startTime = String(req.body?.start_time ?? '').trim();
  const endTime = String(req.body?.end_time ?? '').trim();
  const dayLabel = String(req.body?.day_label ?? '').trim() || formatDayLabel(slotDate);
  const timeSlot =
    String(req.body?.time_slot ?? '').trim() ||
    (startTime && endTime ? `${startTime} – ${endTime}` : '');
  const neighbourhood = String(req.body?.neighbourhood ?? req.user.neighbourhood).trim();
  const note = String(req.body?.note ?? '').trim();

  if (!dayLabel || !timeSlot || !neighbourhood) {
    return res.status(400).json({
      error: 'Please enter a date, time slot, and neighbourhood.',
    });
  }

  if (startTime && endTime) {
    if (endTime <= startTime) {
      return res.status(400).json({ error: 'End time must be after start time.' });
    }
    const conflict = hasOverlappingSlot(req.user.id, slotDate, startTime, endTime);
    if (conflict) {
      return res.status(409).json({
        error: `This time overlaps with an existing slot (${conflict.start_time} – ${conflict.end_time}) on ${dayLabel}.`,
      });
    }
  }

  const info = db
    .prepare(
      `INSERT INTO caregiver_availability (
        user_id, slot_date, start_time, end_time, day_label, time_slot, neighbourhood, note
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      slotDate,
      startTime,
      endTime,
      dayLabel,
      timeSlot,
      neighbourhood,
      note || null
    );

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read, category)
     VALUES (?, ?, 'active', 0, 'offer')`
  ).run('Availability shared', `${req.user.full_name} · ${dayLabel}, ${timeSlot}`);

  const created = db
    .prepare('SELECT * FROM caregiver_availability WHERE id = ?')
    .get(Number(info.lastInsertRowid));

  return res.status(201).json(created);
});

// Edit an existing availability slot (with overlap prevention)
app.put('/api/caregiver/availability/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM caregiver_availability WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Availability slot not found.' });
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only edit your own availability.' });
  }

  const slotDate = String(req.body?.slot_date ?? existing.slot_date ?? '').trim();
  const startTime = String(req.body?.start_time ?? existing.start_time ?? '').trim();
  const endTime = String(req.body?.end_time ?? existing.end_time ?? '').trim();
  const dayLabel = String(req.body?.day_label ?? '').trim() || formatDayLabel(slotDate) || existing.day_label;
  const timeSlot =
    String(req.body?.time_slot ?? '').trim() ||
    (startTime && endTime ? `${startTime} – ${endTime}` : existing.time_slot);
  const neighbourhood = String(req.body?.neighbourhood ?? existing.neighbourhood).trim();
  const note = String(req.body?.note ?? existing.note ?? '').trim();

  if (startTime && endTime) {
    if (endTime <= startTime) {
      return res.status(400).json({ error: 'End time must be after start time.' });
    }
    const conflict = hasOverlappingSlot(existing.user_id, slotDate, startTime, endTime, id);
    if (conflict) {
      return res.status(409).json({
        error: `This time overlaps with another slot (${conflict.start_time} – ${conflict.end_time}) on ${dayLabel}.`,
      });
    }
  }

  db.prepare(
    `UPDATE caregiver_availability
     SET slot_date = ?, start_time = ?, end_time = ?, day_label = ?, time_slot = ?, neighbourhood = ?, note = ?
     WHERE id = ?`
  ).run(slotDate, startTime, endTime, dayLabel, timeSlot, neighbourhood, note || null, id);

  const updated = db.prepare('SELECT * FROM caregiver_availability WHERE id = ?').get(id);
  return res.json(updated);
});

// Delete an availability slot
app.delete('/api/caregiver/availability/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM caregiver_availability WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Availability slot not found.' });
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only remove your own availability.' });
  }
  db.prepare('DELETE FROM caregiver_availability WHERE id = ?').run(id);
  return res.json({ message: 'Availability slot removed.' });
});

app.get('/api/dashboard/admin', requireAuth, requireRole('admin'), (req, res) => {
  const users = db
    .prepare(
      'SELECT id, full_name, email, phone, neighbourhood, role, created_at FROM users ORDER BY id DESC'
    )
    .all();
  const requests = db.prepare('SELECT * FROM requests ORDER BY id DESC').all();
  const offersCount = db.prepare('SELECT COUNT(*) AS count FROM caregiver_offers').get().count;
  const helpOffersCount = db.prepare('SELECT COUNT(*) AS count FROM caregiver_help_offers').get().count;
  const connectionsCount = db.prepare('SELECT COUNT(*) AS count FROM connections').get().count;
  const messagesCount = db.prepare('SELECT COUNT(*) AS count FROM messages').get().count;
  const reviewsCount = db.prepare('SELECT COUNT(*) AS count FROM reviews').get().count;
  const recentNotifications = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 6')
    .all();

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const activeCount = requests.filter((r) =>
    ['accepted', 'active', 'in_progress'].includes(r.status)
  ).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;
  const cancelledCount = requests.filter((r) => r.status === 'cancelled').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;
  const reportedCount = requests.filter((r) => r.status === 'reported').length;

  const parentsCount = users.filter((u) => u.role === 'parent').length;
  const caregiversCount = users.filter((u) => u.role === 'caregiver').length;
  const adminsCount = users.filter((u) => u.role === 'admin').length;

  const categoryCounts = {};
  for (const r of requests) {
    const key = r.category || 'Other';
    categoryCounts[key] = (categoryCounts[key] || 0) + 1;
  }
  const categoryBreakdown = Object.entries(categoryCounts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  return res.json({
    role: 'admin',
    user: req.user,
    stats: {
      totalUsers: users.length,
      parents: parentsCount,
      caregivers: caregiversCount,
      admins: adminsCount,
      totalRequests: requests.length,
      pending: pendingCount,
      active: activeCount,
      completed: completedCount,
      cancelled: cancelledCount,
      rejected: rejectedCount,
      reported: reportedCount,
    },
    charts: {
      statusBreakdown: [
        { key: 'pending', label: 'Pending', count: pendingCount, color: '#d4932a' },
        { key: 'active', label: 'Active', count: activeCount, color: '#5b8a6b' },
        { key: 'completed', label: 'Completed', count: completedCount, color: '#6b7680' },
        { key: 'cancelled', label: 'Cancelled / Rejected', count: cancelledCount + rejectedCount, color: '#b85c5c' },
        { key: 'reported', label: 'Reported', count: reportedCount, color: '#8a3e3e' },
      ],
      roleBreakdown: [
        { key: 'parent', label: 'Parents', count: parentsCount, color: '#5b8a6b' },
        { key: 'caregiver', label: 'Caregivers', count: caregiversCount, color: '#d97a3e' },
        { key: 'admin', label: 'Admins', count: adminsCount, color: '#6b7680' },
      ],
      activitySummary: [
        { key: 'requests', label: 'Requests', count: requests.length, color: '#d4932a' },
        { key: 'offers', label: 'Care offers', count: offersCount + helpOffersCount, color: '#5b8a6b' },
        { key: 'connections', label: 'Connections', count: connectionsCount, color: '#d97a3e' },
        { key: 'messages', label: 'Messages', count: messagesCount, color: '#6b7680' },
        { key: 'reviews', label: 'Reviews', count: reviewsCount, color: '#3f6b4e' },
      ],
      categoryBreakdown,
    },
    recentNotifications,
    members: users,
    reportedRequests: requests.filter((r) => r.status === 'reported'),
  });
});

// ==========================================================================
// Administrator Management API (users, suspend/restore, verification, reports, audit log)
// ==========================================================================
function logAdminAction({ admin, actionType, targetType, targetId, targetLabel, note = '' }) {
  db.prepare(
    `INSERT INTO admin_actions (admin_id, admin_name, action_type, target_type, target_id, target_label, note)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    admin.id,
    admin.full_name,
    actionType,
    targetType,
    targetId ?? null,
    targetLabel,
    String(note ?? '').trim()
  );
}

app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const role = String(req.query.role ?? 'all').trim().toLowerCase();
  const status = String(req.query.status ?? 'all').trim().toLowerCase();
  const verification = String(req.query.verification ?? 'all').trim().toLowerCase();

  const clauses = [];
  const params = [];

  if (['parent', 'caregiver', 'admin'].includes(role)) {
    clauses.push('role = ?');
    params.push(role);
  }
  if (['active', 'suspended'].includes(status)) {
    clauses.push('account_status = ?');
    params.push(status);
  }
  if (['self-reported', 'pending', 'verified'].includes(verification)) {
    clauses.push('verification_status = ?');
    params.push(verification);
  }
  if (q) {
    clauses.push(
      '(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(neighbourhood) LIKE ? OR LOWER(phone) LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const users = db
    .prepare(
      `SELECT id, full_name, email, phone, neighbourhood, role, photo_data,
              bio, experience, skills, availability, account_status, verification_status, created_at
       FROM users ${whereSql}
       ORDER BY id DESC`
    )
    .all(...params);

  return res.json({ users });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const nextStatus = String(req.body?.status ?? '').toLowerCase();
  const note = String(req.body?.note ?? '').trim();

  if (!['active', 'suspended'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Status must be active or suspended.' });
  }
  if (id === req.user.id) {
    return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
  }

  const target = db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  db.prepare('UPDATE users SET account_status = ? WHERE id = ?').run(nextStatus, id);
  if (nextStatus === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }

  logAdminAction({
    admin: req.user,
    actionType: nextStatus === 'suspended' ? 'suspend_account' : 'restore_account',
    targetType: 'user',
    targetId: target.id,
    targetLabel: `${target.full_name} (${target.email})`,
    note: note || (nextStatus === 'suspended' ? 'Account suspended by admin' : 'Account restored by admin'),
  });

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read, category)
     VALUES (?, ?, ?, 0, 'status')`
  ).run(
    nextStatus === 'suspended' ? 'Account suspended' : 'Account restored',
    `${target.full_name} · ${nextStatus}`,
    nextStatus === 'suspended' ? 'cancelled' : 'accepted'
  );

  const updated = db
    .prepare(
      `SELECT id, full_name, email, phone, neighbourhood, role, photo_data,
              bio, experience, skills, availability, account_status, verification_status, created_at
       FROM users WHERE id = ?`
    )
    .get(id);
  return res.json({ user: updated });
});

app.patch('/api/admin/users/:id/verification', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const nextVerify = String(req.body?.verification_status ?? '').toLowerCase();
  const note = String(req.body?.note ?? '').trim();

  if (!['self-reported', 'pending', 'verified'].includes(nextVerify)) {
    return res.status(400).json({ error: 'Invalid verification status.' });
  }

  const target = db.prepare('SELECT id, full_name, email FROM users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  db.prepare('UPDATE users SET verification_status = ? WHERE id = ?').run(nextVerify, id);

  logAdminAction({
    admin: req.user,
    actionType: 'update_verification',
    targetType: 'user',
    targetId: target.id,
    targetLabel: `${target.full_name} (${target.email})`,
    note: note || `Verification set to ${nextVerify}`,
  });

  const updated = db
    .prepare(
      `SELECT id, full_name, email, phone, neighbourhood, role, photo_data,
              bio, experience, skills, availability, account_status, verification_status, created_at
       FROM users WHERE id = ?`
    )
    .get(id);
  return res.json({ user: updated });
});

app.patch('/api/admin/reports/:id/resolve', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const decision = String(req.body?.decision ?? '').toLowerCase(); // 'dismiss' | 'remove'
  const note = String(req.body?.note ?? '').trim();

  if (!['dismiss', 'remove'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be dismiss or remove.' });
  }

  const listing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }

  if (decision === 'remove') {
    db.prepare('DELETE FROM requests WHERE id = ?').run(id);
    logAdminAction({
      admin: req.user,
      actionType: 'remove_listing',
      targetType: 'request',
      targetId: id,
      targetLabel: listing.title,
      note: note || 'Unsafe or reported listing removed by admin',
    });
    return res.json({ message: 'Unsafe listing removed.', removedId: id });
  }

  db.prepare("UPDATE requests SET status = 'pending', updated_at = datetime('now') WHERE id = ?").run(id);
  logAdminAction({
    admin: req.user,
    actionType: 'dismiss_report',
    targetType: 'request',
    targetId: id,
    targetLabel: listing.title,
    note: note || 'Report reviewed and dismissed; listing restored to pending',
  });
  return res.json({ message: 'Report dismissed and listing restored.', id });
});

app.delete('/api/admin/requests/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const note = String(req.body?.note ?? '').trim();
  const listing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found.' });
  }

  db.prepare('DELETE FROM requests WHERE id = ?').run(id);
  logAdminAction({
    admin: req.user,
    actionType: 'remove_listing',
    targetType: 'request',
    targetId: id,
    targetLabel: listing.title,
    note: note || 'Listing removed during admin moderation',
  });

  return res.json({ message: 'Listing removed.', removedId: id });
});

app.get('/api/admin/audit-log', requireAuth, requireRole('admin'), (_req, res) => {
  const actions = db
    .prepare('SELECT * FROM admin_actions ORDER BY id DESC LIMIT 40')
    .all();
  return res.json({ actions });
});

// ==========================================================================
// Member Connections API (send, accept, reject, cancel, remove)
// ==========================================================================
app.get('/api/connections', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.requester_id, c.recipient_id, c.status, c.created_at, c.updated_at,
              u.id AS other_id, u.full_name AS other_name, u.role AS other_role,
              u.neighbourhood AS other_neighbourhood, u.photo_data AS other_photo
       FROM connections c
       JOIN users u
         ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
       WHERE c.requester_id = ? OR c.recipient_id = ?
       ORDER BY c.updated_at DESC, c.id DESC`
    )
    .all(req.user.id, req.user.id, req.user.id)
    .map((row) => ({
      id: row.id,
      status: row.status,
      direction: row.requester_id === req.user.id ? 'outgoing' : 'incoming',
      requester_id: row.requester_id,
      recipient_id: row.recipient_id,
      other_user: {
        id: row.other_id,
        full_name: row.other_name,
        role: row.other_role,
        neighbourhood: row.other_neighbourhood,
        photo_data: row.other_photo || null,
      },
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

  return res.json({ connections: rows });
});

app.post('/api/connections', requireAuth, (req, res) => {
  const recipientId = Number(req.body?.recipient_id);
  if (!Number.isInteger(recipientId) || recipientId <= 0) {
    return res.status(400).json({ error: 'Please select a valid member.' });
  }

  // Prevent connecting with yourself
  if (recipientId === req.user.id) {
    return res.status(400).json({ error: 'You cannot send a connection request to yourself.' });
  }

  const recipient = db
    .prepare('SELECT id, full_name, role, neighbourhood, photo_data FROM users WHERE id = ?')
    .get(recipientId);
  if (!recipient) {
    return res.status(404).json({ error: 'Member not found.' });
  }

  // Block duplicates in either direction when pending or accepted
  const existing = db
    .prepare(
      `SELECT id, status FROM connections
       WHERE ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))
         AND status IN ('pending', 'accepted')`
    )
    .get(req.user.id, recipientId, recipientId, req.user.id);

  if (existing) {
    return res.status(409).json({
      error:
        existing.status === 'accepted'
          ? 'You are already connected with this member.'
          : 'A connection request is already pending with this member.',
    });
  }

  const info = db
    .prepare(
      `INSERT INTO connections (requester_id, recipient_id, status)
       VALUES (?, ?, 'pending')`
    )
    .run(req.user.id, recipientId);

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, 'pending', 0)`
  ).run(
    'New connection request',
    `${req.user.full_name} sent a connection request to ${recipient.full_name}`
  );

  return res.status(201).json({
    id: Number(info.lastInsertRowid),
    status: 'pending',
    direction: 'outgoing',
    requester_id: req.user.id,
    recipient_id: recipientId,
    other_user: recipient,
  });
});

app.patch('/api/connections/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const action = String(req.body?.action ?? '').toLowerCase();
  if (!['accept', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Action must be accept or reject.' });
  }

  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(id);
  if (!conn) {
    return res.status(404).json({ error: 'Connection request not found.' });
  }

  // Only the recipient may accept or reject
  if (conn.recipient_id !== req.user.id) {
    return res.status(403).json({ error: 'Only the recipient can respond to this request.' });
  }

  if (conn.status !== 'pending') {
    return res.status(400).json({ error: 'This request has already been answered.' });
  }

  const nextStatus = action === 'accept' ? 'accepted' : 'rejected';
  db.prepare(
    "UPDATE connections SET status = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextStatus, id);

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, ?, 0)`
  ).run(
    nextStatus === 'accepted' ? 'Connection accepted' : 'Connection declined',
    `${req.user.full_name} ${nextStatus} a connection request.`,
    nextStatus === 'accepted' ? 'accepted' : 'cancelled'
  );

  return res.json({ id, status: nextStatus });
});

app.delete('/api/connections/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(id);
  if (!conn) {
    return res.status(404).json({ error: 'Connection not found.' });
  }

  if (conn.requester_id !== req.user.id && conn.recipient_id !== req.user.id) {
    return res.status(403).json({ error: 'You cannot modify this connection.' });
  }

  db.prepare('DELETE FROM connections WHERE id = ?').run(id);
  return res.json({ message: 'Connection removed.' });
});

// ==========================================================================
// Private Messaging API (connected members or accepted exchange partners only)
// ==========================================================================
function getEligibleChatPartnerIds(userId) {
  const partnerIds = new Set();

  // 1. Accepted member connections
  const conns = db
    .prepare(
      `SELECT requester_id, recipient_id FROM connections
       WHERE (requester_id = ? OR recipient_id = ?) AND status = 'accepted'`
    )
    .all(userId, userId);
  for (const row of conns) {
    partnerIds.add(row.requester_id === userId ? row.recipient_id : row.requester_id);
  }

  // 2. Shared accepted childcare exchanges (via caregiver_offers on owner's requests)
  const me = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(userId);
  if (me) {
    // Requests I own with accepted offers -> find caregiver user by full_name
    const myReqOffers = db
      .prepare(
        `SELECT DISTINCT u.id AS other_id
         FROM caregiver_offers o
         JOIN requests r ON r.id = o.request_id
         JOIN users u ON LOWER(u.full_name) = LOWER(o.caregiver_name)
         WHERE r.owner_id = ? AND o.status = 'accepted' AND u.id != ?`
      )
      .all(userId, userId);
    for (const row of myReqOffers) partnerIds.add(row.other_id);

    // Accepted offers I sent as caregiver -> find request owner
    const mySentOffers = db
      .prepare(
        `SELECT DISTINCT r.owner_id AS other_id
         FROM caregiver_offers o
         JOIN requests r ON r.id = o.request_id
         WHERE LOWER(o.caregiver_name) = LOWER(?) AND o.status = 'accepted'
           AND r.owner_id IS NOT NULL AND r.owner_id != ?`
      )
      .all(me.full_name, userId);
    for (const row of mySentOffers) partnerIds.add(row.other_id);
  }

  return Array.from(partnerIds);
}

function canMessageUser(userAId, userBId) {
  if (!userAId || !userBId || userAId === userBId) return false;
  if (isBlockedBetween(userAId, userBId)) return false;
  return getEligibleChatPartnerIds(userAId).includes(userBId);
}

app.get('/api/messages/conversations', requireAuth, (req, res) => {
  const partnerIds = getEligibleChatPartnerIds(req.user.id);
  const conversations = [];
  let totalUnread = 0;

  for (const partnerId of partnerIds) {
    const partner = db
      .prepare('SELECT id, full_name, role, neighbourhood, photo_data FROM users WHERE id = ?')
      .get(partnerId);
    if (!partner) continue;

    const lastMessage = db
      .prepare(
        `SELECT id, sender_id, recipient_id, body, is_read, created_at
         FROM messages
         WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
         ORDER BY id DESC LIMIT 1`
      )
      .get(req.user.id, partnerId, partnerId, req.user.id);

    const unreadCount = db
      .prepare(
        `SELECT COUNT(*) AS count FROM messages
         WHERE sender_id = ? AND recipient_id = ? AND is_read = 0`
      )
      .get(partnerId, req.user.id).count;

    totalUnread += unreadCount;
    conversations.push({
      partner,
      lastMessage: lastMessage || null,
      unreadCount,
    });
  }

  conversations.sort((a, b) => {
    const tA = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
    const tB = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
    return tB - tA;
  });

  return res.json({ conversations, totalUnread });
});

app.get('/api/messages/:otherUserId', requireAuth, (req, res) => {
  const otherId = Number(req.params.otherUserId);
  if (!canMessageUser(req.user.id, otherId)) {
    return res.status(403).json({
      error: 'Messaging is only available to connected members or accepted childcare exchange partners.',
    });
  }

  // Mark incoming messages as read
  db.prepare(
    'UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0'
  ).run(otherId, req.user.id);

  const messages = db
    .prepare(
      `SELECT id, sender_id, recipient_id, body, is_read, created_at
       FROM messages
       WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
       ORDER BY id ASC`
    )
    .all(req.user.id, otherId, otherId, req.user.id);

  const partner = db
    .prepare('SELECT id, full_name, role, neighbourhood, photo_data FROM users WHERE id = ?')
    .get(otherId);

  return res.json({ partner, messages });
});

app.post('/api/messages/:otherUserId', requireAuth, (req, res) => {
  const otherId = Number(req.params.otherUserId);
  if (!canMessageUser(req.user.id, otherId)) {
    return res.status(403).json({
      error: 'Messaging is only available to connected members or accepted childcare exchange partners.',
    });
  }

  const body = String(req.body?.body ?? '').trim();
  if (!body) {
    return res.status(400).json({ error: 'Please enter a message before sending.' });
  }
  if (body.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 characters).' });
  }

  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO messages (sender_id, recipient_id, body, is_read, created_at)
       VALUES (?, ?, ?, 0, ?)`
    )
    .run(req.user.id, otherId, body, nowIso);

  const created = db
    .prepare('SELECT id, sender_id, recipient_id, body, is_read, created_at FROM messages WHERE id = ?')
    .get(Number(info.lastInsertRowid));

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read, category)
     VALUES (?, ?, 'active', 0, 'message')`
  ).run(
    'New private message',
    `${req.user.full_name}: ${body.slice(0, 60)}${body.length > 60 ? '…' : ''}`
  );

  return res.status(201).json(created);
});

// ==========================================================================
// Safety & Privacy API (settings, contact consent, reporting, user blocking)
// ==========================================================================
function isBlockedBetween(userAId, userBId) {
  if (!userAId || !userBId) return false;
  const row = db
    .prepare(
      `SELECT id FROM blocked_users
       WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`
    )
    .get(userAId, userBId, userBId, userAId);
  return Boolean(row);
}

app.get('/api/privacy', requireAuth, (req, res) => {
  const row = db
    .prepare(
      'SELECT show_in_directory, share_contact_consent, allow_messages_from FROM users WHERE id = ?'
    )
    .get(req.user.id);
  return res.json({
    show_in_directory: Boolean(row?.show_in_directory ?? 1),
    share_contact_consent: Boolean(row?.share_contact_consent ?? 0),
    allow_messages_from: row?.allow_messages_from || 'connected',
  });
});

app.put('/api/privacy', requireAuth, (req, res) => {
  const showInDir = req.body?.show_in_directory ? 1 : 0;
  const shareConsent = req.body?.share_contact_consent ? 1 : 0;
  const allowMsgs = ['connected', 'exchange_only'].includes(req.body?.allow_messages_from)
    ? req.body.allow_messages_from
    : 'connected';

  db.prepare(
    `UPDATE users
     SET show_in_directory = ?, share_contact_consent = ?, allow_messages_from = ?
     WHERE id = ?`
  ).run(showInDir, shareConsent, allowMsgs, req.user.id);

  return res.json({
    message: 'Privacy settings saved.',
    show_in_directory: Boolean(showInDir),
    share_contact_consent: Boolean(shareConsent),
    allow_messages_from: allowMsgs,
  });
});

app.post('/api/reports', requireAuth, (req, res) => {
  const targetType = String(req.body?.target_type ?? '').trim().toLowerCase();
  const targetId = Number(req.body?.target_id);
  const reason = String(req.body?.reason ?? '').trim();
  const details = String(req.body?.details ?? '').trim();

  if (!['profile', 'request'].includes(targetType) || !Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: 'Please specify a valid profile or request to report.' });
  }
  if (!reason) {
    return res.status(400).json({ error: 'Please select a reason for your report.' });
  }

  let targetLabel = '';
  if (targetType === 'profile') {
    const userRow = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(targetId);
    if (!userRow) return res.status(404).json({ error: 'Profile not found.' });
    if (userRow.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot report your own profile.' });
    }
    targetLabel = userRow.full_name;
  } else {
    const reqRow = db.prepare('SELECT id, title FROM requests WHERE id = ?').get(targetId);
    if (!reqRow) return res.status(404).json({ error: 'Request not found.' });
    targetLabel = reqRow.title;
    db.prepare("UPDATE requests SET status = 'reported', updated_at = datetime('now') WHERE id = ?").run(targetId);
  }

  const info = db
    .prepare(
      `INSERT INTO reports (reporter_id, reporter_name, target_type, target_id, target_label, reason, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.user.id, req.user.full_name, targetType, targetId, targetLabel, reason, details);

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read, category)
     VALUES (?, ?, 'reported', 0, 'status')`
  ).run(`New ${targetType} report`, `${targetLabel} · ${reason}`);

  return res.status(201).json({
    id: Number(info.lastInsertRowid),
    message: 'Thank you. Your report has been submitted for administrator review.',
  });
});

app.get('/api/blocks', requireAuth, (req, res) => {
  const blocked = db
    .prepare(
      `SELECT b.id, b.blocked_id, b.created_at, u.full_name, u.role, u.neighbourhood
       FROM blocked_users b
       JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = ?
       ORDER BY b.id DESC`
    )
    .all(req.user.id);
  return res.json({ blocked });
});

app.post('/api/blocks', requireAuth, (req, res) => {
  const blockedId = Number(req.body?.blocked_id);
  if (!Number.isInteger(blockedId) || blockedId <= 0) {
    return res.status(400).json({ error: 'Please specify a valid user to block.' });
  }
  if (blockedId === req.user.id) {
    return res.status(400).json({ error: 'You cannot block yourself.' });
  }
  const target = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(blockedId);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const exists = db
    .prepare('SELECT id FROM blocked_users WHERE blocker_id = ? AND blocked_id = ?')
    .get(req.user.id, blockedId);
  if (exists) {
    return res.status(409).json({ error: 'This user is already blocked.' });
  }

  db.prepare('INSERT INTO blocked_users (blocker_id, blocked_id) VALUES (?, ?)').run(
    req.user.id,
    blockedId
  );
  // Remove any active connection between blocked users
  db.prepare(
    `DELETE FROM connections
     WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)`
  ).run(req.user.id, blockedId, blockedId, req.user.id);

  return res.status(201).json({ message: `${target.full_name} has been blocked.`, blocked_id: blockedId });
});

app.delete('/api/blocks/:blockedId', requireAuth, (req, res) => {
  const blockedId = Number(req.params.blockedId);
  db.prepare('DELETE FROM blocked_users WHERE blocker_id = ? AND blocked_id = ?').run(
    req.user.id,
    blockedId
  );
  return res.json({ message: 'User unblocked.' });
});

// Public Community Directory (hides private email, phone, and password fields)
app.get('/api/directory', (req, res) => {
  const roleFilter = String(req.query.role ?? 'all').trim().toLowerCase();
  const neighbourhoodFilter = String(req.query.neighbourhood ?? '').trim().toLowerCase();
  const query = String(req.query.q ?? '').trim().toLowerCase();

  const clauses = ["role IN ('parent', 'caregiver')"];
  const params = [];

  if (roleFilter === 'parent' || roleFilter === 'caregiver') {
    clauses.push('role = ?');
    params.push(roleFilter);
  }

  if (neighbourhoodFilter && neighbourhoodFilter !== 'all') {
    clauses.push('LOWER(neighbourhood) = ?');
    params.push(neighbourhoodFilter);
  }

  if (query) {
    clauses.push(
      `(LOWER(full_name) LIKE ? OR LOWER(neighbourhood) LIKE ? OR LOWER(bio) LIKE ? OR LOWER(experience) LIKE ? OR LOWER(skills) LIKE ? OR LOWER(availability) LIKE ?)`
    );
    const like = `%${query}%`;
    params.push(like, like, like, like, like, like);
  }

  const viewer = getOptionalUser(req);
  const blockedIds = viewer
    ? db
        .prepare(
          'SELECT blocked_id AS other_id FROM blocked_users WHERE blocker_id = ? UNION SELECT blocker_id AS other_id FROM blocked_users WHERE blocked_id = ?'
        )
        .all(viewer.id, viewer.id)
        .map((r) => r.other_id)
    : [];

  if (blockedIds.length > 0) {
    clauses.push(`id NOT IN (${blockedIds.map(() => '?').join(', ')})`);
    params.push(...blockedIds);
  }
  clauses.push('COALESCE(show_in_directory, 1) = 1');
  clauses.push("COALESCE(account_status, 'active') = 'active'");

  const members = db
    .prepare(
      `SELECT id, full_name, neighbourhood, role, photo_data, bio, experience, skills, availability, created_at,
              COALESCE(verification_status, 'self-reported') AS verification_status,
              ROUND((SELECT AVG(rv.rating) FROM reviews rv WHERE rv.reviewee_id = users.id), 1) AS average_rating,
              (SELECT COUNT(*) FROM reviews rv WHERE rv.reviewee_id = users.id) AS review_count
       FROM users
       WHERE ${clauses.join(' AND ')}
       ORDER BY id DESC`
    )
    .all(...params);

  const neighbourhoods = db
    .prepare(
      "SELECT DISTINCT neighbourhood FROM users WHERE role IN ('parent', 'caregiver') ORDER BY neighbourhood ASC"
    )
    .all()
    .map((r) => r.neighbourhood);

  return res.json({ members, neighbourhoods });
});

// Explore Opportunities: search, sort, filter (date, location, status), and paginate
app.get('/api/opportunities', (req, res) => {
  const query = String(req.query.q ?? '').trim().toLowerCase();
  const statusParam = String(req.query.status ?? 'all').trim().toLowerCase();
  const locationParam = String(req.query.location ?? 'all').trim().toLowerCase();
  const dateParam = String(req.query.date ?? '').trim();
  const sortParam = String(req.query.sort ?? 'newest').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 50);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const clauses = [];
  const params = [];

  if (statusParam && statusParam !== 'all') {
    const requested = statusParam.split(',').map((s) => s.trim()).filter((s) => VALID_STATUSES.includes(s));
    if (requested.length === 0) {
      return res.json({ items: [], total: 0, hasMore: false, locations: [] });
    }
    const placeholders = requested.map(() => '?').join(', ');
    clauses.push(`status IN (${placeholders})`);
    params.push(...requested);
  }

  if (locationParam && locationParam !== 'all') {
    clauses.push('LOWER(location) = ?');
    params.push(locationParam);
  }

  if (dateParam) {
    clauses.push('(request_date = ? OR LOWER(schedule) LIKE ?)');
    params.push(dateParam, `%${dateParam.toLowerCase()}%`);
  }

  if (query) {
    clauses.push(
      `(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(family_name) LIKE ? OR LOWER(location) LIKE ? OR LOWER(category) LIKE ? OR LOWER(age_range) LIKE ? OR LOWER(special_notes) LIKE ?)`
    );
    const like = `%${query}%`;
    params.push(like, like, like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const orderBy =
    sortParam === 'oldest'
      ? 'id ASC'
      : sortParam === 'date_asc'
        ? "CASE WHEN request_date = '' THEN 1 ELSE 0 END ASC, request_date ASC, id DESC"
        : sortParam === 'children_desc'
          ? 'num_children DESC, id DESC'
          : 'id DESC';

  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM requests ${whereSql}`)
    .get(...params).count;

  const items = db
    .prepare(
      `SELECT * FROM requests ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const locations = db
    .prepare('SELECT DISTINCT location FROM requests ORDER BY location ASC')
    .all()
    .map((r) => r.location)
    .filter(Boolean);

  return res.json({
    items,
    total,
    hasMore: offset + items.length < total,
    locations,
  });
});

// Respond to a parent's childcare request (creates a caregiver offer + notification)
app.post('/api/requests/:id/respond', requireAuth, (req, res) => {
  const requestId = Number(req.params.id);
  const requestRow = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
  if (!requestRow) {
    return res.status(404).json({ error: 'Childcare request not found.' });
  }

  if (requestRow.owner_id === req.user.id) {
    return res.status(400).json({ error: 'You cannot respond to your own request.' });
  }

  const message = String(req.body?.message ?? '').trim();
  const availability = String(req.body?.availability ?? '').trim();

  if (message.length < 8) {
    return res.status(400).json({ error: 'Please include a short message (at least 8 characters).' });
  }
  if (!availability) {
    return res.status(400).json({ error: 'Please share when you are available.' });
  }

  const info = db
    .prepare(
      `INSERT INTO caregiver_offers (request_id, caregiver_name, neighbourhood, message, availability, status)
       VALUES (?, ?, ?, ?, ?, 'new')`
    )
    .run(
      requestId,
      req.user.full_name,
      req.user.neighbourhood || 'Local member',
      message,
      availability
    );

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, 'pending', 0)`
  ).run(
    'New offer received',
    `${req.user.full_name} responded to "${requestRow.title}"`
  );

  const created = db
    .prepare('SELECT * FROM caregiver_offers WHERE id = ?')
    .get(Number(info.lastInsertRowid));
  return res.status(201).json(created);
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

// Get single request with privacy-safe parent summary and role-scoped offers
app.get('/api/requests/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Request not found' });
  }

  let parentSummary = {
    id: row.owner_id || null,
    full_name: row.family_name,
    neighbourhood: row.location,
    role: 'parent',
    photo_data: null,
    bio: '',
    experience: '',
    skills: '',
    verification_status: 'self-reported',
  };

  if (row.owner_id) {
    const owner = db
      .prepare(
        'SELECT id, full_name, neighbourhood, role, photo_data, bio, experience, skills FROM users WHERE id = ?'
      )
      .get(row.owner_id);
    if (owner) {
      parentSummary = {
        ...owner,
        verification_status: 'self-reported',
      };
    }
  }

  const optionalUser = getOptionalUser(req);
  const isOwnerOrAdmin =
    optionalUser &&
    (optionalUser.id === row.owner_id || optionalUser.role === 'admin');

  const allOffers = db
    .prepare(
      `SELECT * FROM caregiver_offers
       WHERE request_id = ?
       ORDER BY CASE WHEN status = 'new' THEN 0 ELSE 1 END, id DESC`
    )
    .all(id);

  const events = db
    .prepare('SELECT * FROM exchange_events WHERE request_id = ? ORDER BY id DESC')
    .all(id);

  return res.json({
    ...row,
    request: row,
    parent_summary: parentSummary,
    offers_count: allOffers.length,
    offers: isOwnerOrAdmin ? allOffers : [],
    events,
  });
});

// Helper to read optional auth user without requiring login
function getOptionalUser(req) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = db
    .prepare(
      `SELECT s.expires_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!session || new Date(session.expires_at).getTime() < Date.now()) return null;
  return getSafeUser(session);
}

// Create a new childcare request
app.post('/api/requests', (req, res) => {
  const optionalUser = getOptionalUser(req);
  const {
    title,
    family_name,
    category,
    schedule,
    request_date,
    start_time,
    end_time,
    num_children,
    age_range,
    location,
    summary,
    special_notes,
  } = req.body ?? {};

  const cleanTitle = String(title ?? '').trim();
  const cleanSummary = String(summary ?? '').trim();
  const cleanCategory = String(category ?? 'Childcare').trim();
  const cleanLocation = String(location ?? optionalUser?.neighbourhood ?? '').trim();
  const cleanFamily = String(family_name ?? optionalUser?.full_name ?? 'Community Family').trim();
  const cleanDate = String(request_date ?? '').trim();
  const cleanStart = String(start_time ?? '').trim();
  const cleanEnd = String(end_time ?? '').trim();
  const cleanChildren = Number(num_children) || 1;
  const cleanAgeRange = String(age_range ?? '').trim();
  const cleanNotes = String(special_notes ?? '').trim();
  const cleanSchedule =
    String(schedule ?? '').trim() ||
    [cleanDate, cleanStart && cleanEnd ? `${cleanStart} – ${cleanEnd}` : cleanStart]
      .filter(Boolean)
      .join(' · ') ||
    'Flexible timing';

  if (!cleanTitle || !cleanSummary || !cleanLocation || !cleanCategory) {
    return res.status(400).json({
      error: 'Please fill in title, description, neighbourhood, and type of help needed.',
    });
  }

  if (cleanStart && cleanEnd && cleanEnd <= cleanStart) {
    return res.status(400).json({
      error: 'End time must be after start time.',
    });
  }

  const info = db
    .prepare(
      `INSERT INTO requests (
        owner_id, title, family_name, category, schedule,
        request_date, start_time, end_time, num_children, age_range,
        location, summary, special_notes, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      optionalUser ? optionalUser.id : null,
      cleanTitle,
      cleanFamily,
      cleanCategory,
      cleanSchedule,
      cleanDate,
      cleanStart,
      cleanEnd,
      cleanChildren,
      cleanAgeRange,
      cleanLocation,
      cleanSummary,
      cleanNotes
    );

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, 'pending', 0)`
  ).run('New request posted', `${cleanTitle} · ${cleanFamily}`);

  const created = db
    .prepare('SELECT * FROM requests WHERE id = ?')
    .get(Number(info.lastInsertRowid));
  return res.status(201).json(created);
});

// Edit an existing request (owner or admin only)
app.put('/api/requests/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Request not found.' });
  }

  if (existing.owner_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only edit your own childcare requests.' });
  }

  const {
    title,
    category,
    request_date,
    start_time,
    end_time,
    num_children,
    age_range,
    location,
    summary,
    special_notes,
  } = req.body ?? {};

  const cleanTitle = String(title ?? existing.title).trim();
  const cleanSummary = String(summary ?? existing.summary).trim();
  const cleanCategory = String(category ?? existing.category).trim();
  const cleanLocation = String(location ?? existing.location).trim();
  const cleanDate = String(request_date ?? existing.request_date ?? '').trim();
  const cleanStart = String(start_time ?? existing.start_time ?? '').trim();
  const cleanEnd = String(end_time ?? existing.end_time ?? '').trim();
  const cleanChildren = Number(num_children ?? existing.num_children) || 1;
  const cleanAgeRange = String(age_range ?? existing.age_range ?? '').trim();
  const cleanNotes = String(special_notes ?? existing.special_notes ?? '').trim();

  if (!cleanTitle || !cleanSummary || !cleanLocation) {
    return res.status(400).json({ error: 'Title, description, and neighbourhood are required.' });
  }

  if (cleanStart && cleanEnd && cleanEnd <= cleanStart) {
    return res.status(400).json({ error: 'End time must be after start time.' });
  }

  const cleanSchedule =
    [cleanDate, cleanStart && cleanEnd ? `${cleanStart} – ${cleanEnd}` : cleanStart]
      .filter(Boolean)
      .join(' · ') || existing.schedule;

  db.prepare(
    `UPDATE requests
     SET title = ?, category = ?, schedule = ?, request_date = ?,
         start_time = ?, end_time = ?, num_children = ?, age_range = ?,
         location = ?, summary = ?, special_notes = ?
     WHERE id = ?`
  ).run(
    cleanTitle,
    cleanCategory,
    cleanSchedule,
    cleanDate,
    cleanStart,
    cleanEnd,
    cleanChildren,
    cleanAgeRange,
    cleanLocation,
    cleanSummary,
    cleanNotes,
    id
  );

  const updated = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  return res.json(updated);
});

// Update request status through exchange lifecycle & record timestamp + event log
app.patch('/api/requests/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status, note } = req.body ?? {};

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Expected one of: ${VALID_STATUSES.join(', ')}`,
    });
  }

  const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Request not found' });
  }

  const nowIso = new Date().toISOString();
  const timestampUpdates = {
    accepted: 'accepted_at = ?',
    rejected: 'rejected_at = ?',
    in_progress: 'started_at = ?',
    active: 'started_at = ?',
    completed: 'completed_at = ?',
    cancelled: 'cancelled_at = ?',
  };

  const extraSql = timestampUpdates[status] ? `, ${timestampUpdates[status]}` : '';
  const sqlParams = timestampUpdates[status]
    ? [status, nowIso, nowIso, id]
    : [status, nowIso, id];

  db.prepare(
    `UPDATE requests SET status = ?, updated_at = ?${extraSql} WHERE id = ?`
  ).run(...sqlParams);

  const actor = getOptionalUser(req);
  const actorName = actor?.full_name || 'LeafCare Member';
  const actorRole = actor?.role || 'member';
  const cleanNote = String(note ?? '').trim();

  db.prepare(
    `INSERT INTO exchange_events (request_id, from_status, to_status, actor_name, actor_role, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, existing.status, status, actorName, actorRole, cleanNote, nowIso);

  const friendlyStatus = status.replace('_', ' ');
  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read)
     VALUES (?, ?, ?, 0)`
  ).run(
    `Exchange moved to ${friendlyStatus}`,
    `${existing.title} · updated by ${actorName}`,
    status === 'in_progress' ? 'active' : status === 'rejected' ? 'cancelled' : status
  );

  const updated = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  const events = db
    .prepare('SELECT * FROM exchange_events WHERE request_id = ? ORDER BY id DESC')
    .all(id);

  return res.json({ ...updated, events });
});

// Reviews & Ratings API (1–5 stars, once per completed exchange)
app.get('/api/requests/:id/reviews', (req, res) => {
  const requestId = Number(req.params.id);
  const reviews = db
    .prepare(
      `SELECT rv.id, rv.request_id, rv.reviewer_id, rv.reviewee_id, rv.rating, rv.comment, rv.created_at,
              u.full_name AS reviewer_name, u.role AS reviewer_role,
              e.full_name AS reviewee_name
       FROM reviews rv
       JOIN users u ON u.id = rv.reviewer_id
       JOIN users e ON e.id = rv.reviewee_id
       WHERE rv.request_id = ?
       ORDER BY rv.id DESC`
    )
    .all(requestId);
  return res.json({ reviews });
});

app.post('/api/requests/:id/reviews', requireAuth, (req, res) => {
  const requestId = Number(req.params.id);
  const requestRow = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
  if (!requestRow) {
    return res.status(404).json({ error: 'Exchange not found.' });
  }

  if (requestRow.status !== 'completed') {
    return res.status(400).json({
      error: 'Reviews can only be submitted after the exchange is marked completed.',
    });
  }

  const duplicate = db
    .prepare('SELECT id FROM reviews WHERE request_id = ? AND reviewer_id = ?')
    .get(requestId, req.user.id);
  if (duplicate) {
    return res.status(409).json({
      error: 'You have already left a review for this exchange.',
    });
  }

  const rating = Number(req.body?.rating);
  const comment = String(req.body?.comment ?? '').trim();
  let revieweeId = Number(req.body?.reviewee_id);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Please select a star rating from 1 to 5.' });
  }
  if (comment.length < 5) {
    return res.status(400).json({ error: 'Please share a brief written comment (at least 5 characters).' });
  }

  // Pick a sensible counterpart automatically if not supplied
  if (!Number.isInteger(revieweeId) || revieweeId <= 0) {
    if (req.user.id === requestRow.owner_id) {
      const cg = db.prepare("SELECT id FROM users WHERE role = 'caregiver' ORDER BY id ASC LIMIT 1").get();
      revieweeId = cg?.id || 0;
    } else if (requestRow.owner_id) {
      revieweeId = requestRow.owner_id;
    }
  }

  if (!revieweeId || revieweeId === req.user.id) {
    return res.status(400).json({ error: 'Please choose another participant to review.' });
  }

  const info = db
    .prepare(
      `INSERT INTO reviews (request_id, reviewer_id, reviewee_id, rating, comment)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(requestId, req.user.id, revieweeId, rating, comment);

  const created = db
    .prepare(
      `SELECT rv.id, rv.request_id, rv.reviewer_id, rv.reviewee_id, rv.rating, rv.comment, rv.created_at,
              u.full_name AS reviewer_name, u.role AS reviewer_role,
              e.full_name AS reviewee_name
       FROM reviews rv
       JOIN users u ON u.id = rv.reviewer_id
       JOIN users e ON e.id = rv.reviewee_id
       WHERE rv.id = ?`
    )
    .get(Number(info.lastInsertRowid));

  db.prepare(
    `INSERT INTO notifications (title, message, status, is_read, category)
     VALUES (?, ?, 'completed', 0, 'completed')`
  ).run('New exchange review', `${req.user.full_name} left a ${rating}-star review.`);

  return res.status(201).json(created);
});

// Delete request (owner or admin when signed in)
app.delete('/api/requests/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Request not found' });
  }

  const optionalUser = getOptionalUser(req);
  if (optionalUser && existing.owner_id && existing.owner_id !== optionalUser.id && optionalUser.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own childcare requests.' });
  }

  db.prepare('DELETE FROM requests WHERE id = ?').run(id);
  return res.status(204).send();
});

// Notifications endpoints (history, category filter, mark single/all as read)
function inferNotifCategory(row) {
  if (row.category && row.category !== 'general') return row.category;
  const t = String(row.title || '').toLowerCase();
  if (t.includes('connection')) return 'connection';
  if (t.includes('message')) return 'message';
  if (t.includes('completed')) return 'completed';
  if (t.includes('offer') || t.includes('reply') || t.includes('responded')) return 'offer';
  if (t.includes('moved to') || t.includes('status') || t.includes('accepted') || t.includes('declined')) return 'status';
  if (t.includes('request')) return 'request';
  return 'general';
}

app.get('/api/notifications', (req, res) => {
  const categoryFilter = String(req.query.category ?? 'all').trim().toLowerCase();
  const rows = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 30')
    .all()
    .map((r) => ({ ...r, category: inferNotifCategory(r) }));

  if (categoryFilter && categoryFilter !== 'all') {
    return res.json(rows.filter((r) => r.category === categoryFilter));
  }
  return res.json(rows);
});

app.patch('/api/notifications/:id/read', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM notifications WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  const updated = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  return res.json({ ...updated, category: inferNotifCategory(updated) });
});

app.post('/api/notifications/read', (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
  return res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`LeafCare server running at http://localhost:${PORT}`);
  console.log(`SQLite database ready at ${resolvedDbPath}`);
});
