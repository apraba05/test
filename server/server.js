const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();

// ==================================================================
// SERVER CONFIGURATION
// ==================================================================
// This server handles all API requests for the Lab 3 Course Management System.
// It provides endpoints for authentication, course management, signup sheets,
// slots, and grading. It uses JSON files for persistence.

// -------------------- PATHS / FILE HELPERS --------------------
const dataDir = path.join(__dirname, '..', 'server', 'data');
const file = (name) => path.join(dataDir, name);

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_key';
const JWT_EXPIRES_IN = '8h';

app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, '..', 'client')));

// -------------------- UTILS --------------------

/**
 * Checks if two time slots overlap.
 * @param {string} startA - Start time of first slot (ISO string)
 * @param {number} durAmin - Duration of first slot in minutes
 * @param {string} startB - Start time of second slot (ISO string)
 * @param {number} durBmin - Duration of second slot in minutes
 * @returns {boolean} True if they overlap, false otherwise.
 */
function slotsOverlap(startA, durAmin, startB, durBmin) {
  const aStart = new Date(startA).getTime();
  const aEnd = aStart + durAmin * 60000;
  const bStart = new Date(startB).getTime();
  const bEnd = bStart + durBmin * 60000;
  return aStart < bEnd && bStart < aEnd;
}

function normalizeMember(u) {
  return {
    ...u,
    termCode: u.termCode == null ? null : Number(u.termCode),
    section: u.section == null ? null : Number(u.section),
  };
}

function normalizeSheet(s) {
  return {
    ...s,
    termCode: Number(s.termCode),
    section: Number(s.section),
  };
}

function normalizeSlot(slot) {
  return {
    ...slot,
    slotID: Number(slot.slotID),
    signupSheetID: Number(slot.signupSheetID),
    slotDuration: Number(slot.slotDuration),
    maxMembers: Number(slot.maxMembers),
    start: String(slot.start || ''),
  };
}

function normalizeSignup(su) {
  return {
    ...su,
    id: su.id == null ? undefined : Number(su.id),
    slotID: Number(su.slotID),
    signupSheetID:
      su.signupSheetID == null ? undefined : Number(su.signupSheetID),
    memberID: String(su.memberID),
  };
}

// -------------------- FILE HELPERS --------------------
async function ensureFiles() {
  await fs.mkdir(dataDir, { recursive: true });
  const defaultInfo = {
    'courses.json': [],
    'members.json': [],
    'signup_sheets.json': [],
    'slots.json': [],
    'signups.json': [],
    'grades.json': [],
    'ta_courses.json': [],
  };

  for (const [fname, init] of Object.entries(defaultInfo)) {
    try {
      await fs.access(file(fname));
    } catch {
      await fs.writeFile(file(fname), JSON.stringify(init, null, 2));
    }
  }
}

const read = async (fname) =>
  JSON.parse(await fs.readFile(file(fname), 'utf8'));
const write = async (fname, data) =>
  fs.writeFile(file(fname), JSON.stringify(data, null, 2));
const nextId = (arr, key) =>
  arr.length ? Math.max(...arr.map((o) => Number(o[key]) || 0)) + 1 : 1;

const inRange = (n, low, high) =>
  Number.isInteger(n) && n >= low && n <= high;
const lenLe = (s, len) => typeof s === 'string' && [...s].length <= len;

// Typed loaders using normalizers
async function loadMembers() {
  const raw = await read('members.json');
  return (Array.isArray(raw) ? raw : []).map(normalizeMember);
}

async function saveMembers(members) {
  await write('members.json', members);
}

async function loadTaCourses() {
  const raw = await read('ta_courses.json');
  return Array.isArray(raw) ? raw : [];
}

async function saveTaCourses(rows) {
  await write('ta_courses.json', rows);
}

async function loadSheets() {
  const raw = await read('signup_sheets.json');
  return (Array.isArray(raw) ? raw : []).map(normalizeSheet);
}

async function saveSheets(sheets) {
  await write('signup_sheets.json', sheets);
}

async function loadSlots() {
  const raw = await read('slots.json');
  return (Array.isArray(raw) ? raw : []).map(normalizeSlot);
}

async function saveSlots(slots) {
  await write('slots.json', slots);
}

async function loadSignups() {
  const raw = await read('signups.json');
  return (Array.isArray(raw) ? raw : []).map(normalizeSignup);
}

async function saveSignups(signups) {
  await write('signups.json', signups);
}

// -------------------- COMMON RESP HELPERS --------------------
function badReq(res, msg) {
  res.status(400).json({ ok: false, error: msg });
}
const ok = (res, data) => res.json({ ok: true, data });

// -------------------- AUTH HELPERS --------------------
async function findMemberByUsername(username) {
  const members = await loadMembers();
  const uname = String(username || '').toLowerCase();
  return members.find(
    (m) => String(m.username || '').toLowerCase() === uname
  );
}

function makeTokenPayload(member) {
  return {
    memberID: member.memberID,
    firstName: member.firstName,
    lastName: member.lastName,
    role: member.role,
    termCode: member.termCode,
    section: member.section,
    mustChangePassword: !!member.mustChangePassword,
  };
}

/**
 * Generates a JWT token for a user.
 * @param {object} member - The user object
 * @returns {string} Signed JWT token
 */
function signToken(member) {
  const payload = makeTokenPayload(member);
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function authRequired(req, res, next) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ ok: false, error: 'Missing or invalid Authorization header' });
  }
  const token = auth.slice('Bearer '.length);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.member = payload;
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ ok: false, error: 'Invalid or expired token' });
  }
}

/**
 * Middleware to enforce role-based access control.
 * @param {...string} roles - List of allowed roles (e.g., 'admin', 'ta')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.member || !roles.includes(req.member.role)) {
      return res
        .status(403)
        .json({ ok: false, error: 'Forbidden: insufficient privileges' });
    }
    next();
  };
}

// ======================================================
//  AUTH ROUTES
// ======================================================

app.post('/api/login', async (req, res) => {
  // 1. Validate input
  const { username, password } = req.body || {};
  if (!username || !password) {
    return badReq(res, 'username and password are required');
  }

  try {
    // 2. Find user
    const user = await findMemberByUsername(username);
    if (!user || !user.passwordHash) {
      return badReq(res, 'Invalid username or password');
    }

    // 3. Verify password
    const okPw = await bcrypt.compare(password, user.passwordHash);
    if (!okPw) {
      return badReq(res, 'Invalid username or password');
    }

    // 4. Issue token
    const token = signToken(user);
    return ok(res, { token, user: makeTokenPayload(user) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ ok: false, error: 'Login failed' });
  }
});

app.get('/api/me', authRequired, (req, res) => {
  return ok(res, { user: req.member });
});

app.post('/api/change-password', authRequired, async (req, res) => {
  const { newPassword, oldPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return badReq(res, 'New password must be at least 6 characters');
  }

  try {
    const members = await loadMembers();
    const idx = members.findIndex(
      (m) => String(m.memberID) === String(req.member.memberID)
    );
    if (idx === -1) return badReq(res, 'User not found');

    const user = members[idx];

    if (!user.mustChangePassword && user.passwordHash) {
      const okPw = await bcrypt.compare(
        String(oldPassword || ''),
        user.passwordHash
      );
      if (!okPw) return badReq(res, 'Old password is incorrect');
    }

    const hash = await bcrypt.hash(String(newPassword), 10);
    user.passwordHash = hash;
    user.mustChangePassword = false;

    members[idx] = user;
    await saveMembers(members);

    const token = signToken(user);
    return ok(res, { token, user: makeTokenPayload(user) });
  } catch (err) {
    console.error('Change-password error:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Could not change password' });
  }
});

// ======================================================
//  COURSES + MEMBERS (Admin / TA)
// ======================================================

// basic course list
app.get('/api/courses', async (req, res) => {
  const courses = await read('courses.json');
  return ok(res, Array.isArray(courses) ? courses : []);
});

// create course
// create course
// Allows creating a new course. Unique by termCode + section.
app.post('/api/courses', async (req, res) => {
  try {
    const { termCode, courseName, section } = req.body || {};
    const t = Number(termCode);
    const s = Number(section);

    if (!inRange(t, 1, 999999) || !inRange(s, 1, 999)) {
      return badReq(res, 'Invalid term code or section');
    }
    if (!lenLe(courseName || '', 100)) {
      return badReq(res, 'Course Name is too long');
    }

    const courses = (await read('courses.json')) || [];
    if (courses.some((c) => c.termCode === t && c.section === s)) {
      return badReq(res, 'Course already exists');
    }

    courses.push({ termCode: t, section: s, courseName });
    await write('courses.json', courses);
    return ok(res, { created: 1 });
  } catch (err) {
    console.error('Create course error:', err);
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// Update course (PATCH)
// Handles renaming and moving (changing term/section)
app.patch('/api/courses/:termCode/:section', async (req, res) => {
  try {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);

    const { courseName, newTermCode, newSection } = req.body || {};

    let courses = await read('courses.json');
    const idx = courses.findIndex(
      (c) => c.termCode === termCode && c.section === section
    );
    if (idx === -1) return badReq(res, 'Course not found');

    const course = courses[idx];
    let changed = false;

    // 1. Rename
    if (courseName && courseName !== course.courseName) {
      if (!lenLe(courseName, 100)) return badReq(res, 'Course Name too long');
      course.courseName = courseName;
      changed = true;
    }

    // 2. Move (Change Term/Section)
    if (
      (newTermCode && Number(newTermCode) !== termCode) ||
      (newSection && Number(newSection) !== section)
    ) {
      const nextTerm = newTermCode ? Number(newTermCode) : termCode;
      const nextSection = newSection ? Number(newSection) : section;

      if (!inRange(nextTerm, 1, 999999) || !inRange(nextSection, 1, 999)) {
        return badReq(res, 'Invalid new term code or section');
      }

      // Check if target already exists
      if (
        courses.some(
          (c) => c.termCode === nextTerm && c.section === nextSection
        )
      ) {
        return badReq(res, 'Target course (term/section) already exists');
      }

      // Check for signup sheets (BLOCKER)
      const sheets = await loadSheets();
      const hasSheets = sheets.some(
        (s) => s.termCode === termCode && s.section === section
      );
      if (hasSheets) {
        return badReq(
          res,
          'Cannot change term/section: course has signup sheets. Delete them first or only rename the course.'
        );
      }

      // Update Course
      course.termCode = nextTerm;
      course.section = nextSection;
      changed = true;

      // CASCADE UPDATE: Members
      const members = await loadMembers();
      let membersChanged = false;
      members.forEach((m) => {
        if (m.termCode === termCode && m.section === section) {
          m.termCode = nextTerm;
          m.section = nextSection;
          membersChanged = true;
        }
      });
      if (membersChanged) await saveMembers(members);

      // CASCADE UPDATE: TA Courses
      const taCourses = await loadTaCourses();
      let taChanged = false;
      taCourses.forEach((tc) => {
        if (tc.termCode === termCode && tc.section === section) {
          tc.termCode = nextTerm;
          tc.section = nextSection;
          taChanged = true;
        }
      });
      if (taChanged) await saveTaCourses(taCourses);
    }

    if (changed) {
      courses[idx] = course;
      await write('courses.json', courses);
    }

    return ok(res, course);
  } catch (err) {
    console.error('Update course error:', err);
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// delete course
// REQUIREMENT: If any signup sheet exists for this course, delete must fail.
app.delete('/api/courses/:termCode/:section', async (req, res) => {
  try {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);

    const sheets = await loadSheets();
    const hasSheets = sheets.some(
      (s) => s.termCode === termCode && s.section === section
    );
    if (hasSheets) {
      return badReq(res, 'Cannot delete course: it has signup sheets');
    }

    let courses = (await read('courses.json')) || [];
    const before = courses.length;
    courses = courses.filter(
      (c) => !(c.termCode === termCode && c.section === section)
    );
    await write('courses.json', courses);
    return ok(res, { deleted: before - courses.length });
  } catch (err) {
    console.error('Delete course error:', err);
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// get members for a course (used by Admin + TA panels)
app.get('/api/courses/:termCode/:section', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  const members = await loadMembers();
  const filtered = members.filter(
    (m) => m.termCode === termCode && m.section === section
  );
  return ok(res, filtered);
});

// add members to a course (JSON form) — TA-safe: always student role
app.post('/api/courses/:termCode/:section/members', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  const { members = [] } = req.body || {};
  if (!Array.isArray(members)) {
    return badReq(res, 'members must be an array');
  }

  const all = await loadMembers();
  let added = 0;
  const ignored = [];

  for (const m of members) {
    const { memberID, firstName, lastName } = m || {};
    if (
      !lenLe(String(memberID || ''), 20) ||
      !lenLe(firstName || '', 200) ||
      !lenLe(lastName || '', 200)
    ) {
      ignored.push({ memberID, reason: 'Invalid fields' });
      continue;
    }

    // REQUIREMENT: If username/member already exists in this course → fail for that row.
    // REQUIREMENT: If username/member already exists in this course → ignore
    const duplicate = all.find(
      (x) =>
        x.termCode === termCode &&
        x.section === section &&
        x.memberID === String(memberID)
    );
    if (duplicate) {
      ignored.push({ memberID, reason: 'Already exists in course' });
      continue;
    }

    // NEVER allow TA/Admin to be added as STUDENTS
    const isTAorAdmin = all.find(
      (x) =>
        x.memberID === String(memberID) &&
        (x.role === 'ta' || x.role === 'admin')
    );
    if (isTAorAdmin) {
      ignored.push({
        memberID,
        reason: 'Cannot add TA/Admin to course as a student',
      });
      continue;
    }


    const safeRole = 'student'; // TA cannot create TA/Admin via this endpoint

    all.push(
      normalizeMember({
        termCode,
        section,
        memberID: String(memberID),
        username: String(memberID), // convenient default
        firstName,
        lastName,
        role: safeRole,
      })
    );
    added++;
  }

  await saveMembers(all);
  return ok(res, { added, ignored });
});

// bulk delete members from course
// REQUIREMENT: If member has signups, deletion must fail (handled in /api/members/:id).
app.post('/api/courses/:termCode/:section/members/delete', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  const { memberIDs = [] } = req.body || {};
  if (!Array.isArray(memberIDs)) {
    return badReq(res, 'memberIDs must be an array');
  }

  let members = await loadMembers();

  // REQUIREMENT: If member has signups, deletion must fail.
  const sheets = await loadSheets();
  const courseSheetIDs = sheets
    .filter((s) => s.termCode === termCode && s.section === section)
    .map((s) => s.signupSheetID);

  if (courseSheetIDs.length > 0) {
    const slots = await loadSlots();
    const courseSlotIDs = slots
      .filter((s) => courseSheetIDs.includes(s.signupSheetID))
      .map((s) => s.slotID);

    if (courseSlotIDs.length > 0) {
      const signups = await loadSignups();
      const conflict = signups.find(
        (su) =>
          courseSlotIDs.includes(su.slotID) && memberIDs.includes(su.memberID)
      );

      if (conflict) {
        return badReq(
          res,
          `Cannot delete member ${conflict.memberID} because they have active signups.`
        );
      }
    }
  }
  const before = members.length;
  members = members.filter(
    (m) =>
      !(
        m.termCode === termCode &&
        m.section === section &&
        memberIDs.includes(m.memberID)
      )
  );
  await saveMembers(members);
  return ok(res, { deleted: before - members.length });
});

// ======================================================
//  ADMIN MEMBER MANAGEMENT
// ======================================================

app.get('/api/members', async (req, res) => {
  const members = await loadMembers();
  return ok(res, members);
});

// Admin create member (can create TA/Admin)
app.post('/api/members', async (req, res) => {
  const { username, password, firstName, lastName, role, termCode, section } =
    req.body || {};

  if (!username || !password || !firstName || !lastName || !role) {
    return badReq(res, 'Missing required fields');
  }

  const members = await loadMembers();

  // REQUIREMENT: username globally unique for login
  if (members.some((m) => m.username === username)) {
    return badReq(res, 'Username already exists');
  }

  // ALSO: prevent same user being re-added to same course
  const t = termCode == null ? null : Number(termCode);
  const s = section == null ? null : Number(section);
  if (
    t != null &&
    s != null &&
    members.some(
      (m) => m.username === username && m.termCode === t && m.section === s
    )
  ) {
    return badReq(res, 'User already exists in this course');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const newMember = normalizeMember({
    memberID: req.body.memberID || String(Date.now()),
    username,
    passwordHash,
    firstName,
    lastName,
    role,
    termCode: role === 'admin' ? null : termCode,
    section: role === 'admin' ? null : section,
    mustChangePassword: true,
  });

  members.push(newMember);
  await saveMembers(members);

  // ➕ If a TA is created with a term/section, add their first course mapping
  if (role === 'ta' && t != null && s != null) {
    const taCourses = await loadTaCourses();
    const exists = taCourses.some(
      (c) =>
        String(c.memberID) === String(newMember.memberID) &&
        Number(c.termCode) === Number(t) &&
        Number(c.section) === Number(s)
    );
    if (!exists) {
      taCourses.push({ memberID: newMember.memberID, termCode: Number(t), section: Number(s) });
      await saveTaCourses(taCourses);
    }
  }

  return ok(res, newMember);
});

// REQUIREMENT: if a signup exists for this member, deletion must fail.
app.delete('/api/members/:id', async (req, res) => {
  const id = String(req.params.id);

  const signups = await loadSignups();
  const hasSignups = signups.some((su) => String(su.memberID) === id);
  if (hasSignups) {
    return badReq(res, 'Cannot delete member: existing sign-ups present');
  }

  let members = await loadMembers();
  const before = members.length;
  members = members.filter((m) => String(m.memberID) !== id);
  await saveMembers(members);

  return ok(res, { deleted: before - members.length });
});

app.post('/api/members/:id/reset-password', async (req, res) => {
  const id = req.params.id;
  const { password } = req.body || {};
  if (!password) return badReq(res, 'password required');

  const members = await loadMembers();
  const member = members.find((m) => m.memberID === id);
  if (!member) return badReq(res, 'User not found');

  member.passwordHash = await bcrypt.hash(password, 10);
  member.mustChangePassword = true;

  await saveMembers(members);
  return ok(res, {});
});

// Change a user's role (admin only) — used to add/remove TAs
app.patch(
  '/api/members/:id/role',
  authRequired,
  requireRole('admin'),
  async (req, res) => {
    const id = String(req.params.id);
    const { role } = req.body || {};

    const allowedRoles = ['student', 'ta', 'admin'];
    if (!allowedRoles.includes(role)) {
      return badReq(res, 'Invalid role');
    }

    const members = await loadMembers();
    const idx = members.findIndex((m) => String(m.memberID) === id);
    if (idx === -1) return badReq(res, 'User not found');

    const currentRole = members[idx].role;

    // Safety: don't accidentally remove the last admin
    if (
      currentRole === 'admin' &&
      role !== 'admin' &&
      members.filter((m) => m.role === 'admin').length === 1
    ) {
      return badReq(res, 'Cannot remove the last administrator');
    }

    members[idx].role = role;

    // If they become an admin, wipe course binding
    if (role === 'admin') {
      members[idx].termCode = null;
      members[idx].section = null;
    }

    // If they are no longer a TA, clean up TA course mappings
    if (role !== 'ta') {
      let taCourses = await loadTaCourses();
      taCourses = taCourses.filter((c) => String(c.memberID) !== id);
      await saveTaCourses(taCourses);
    }

    await saveMembers(members);
    return ok(res, normalizeMember(members[idx]));
  }
);

// ======================================================
//  SIGNUP SHEETS (Assignments)
// ======================================================

app.post('/api/signup-sheets', async (req, res) => {
  const { termCode, section, assignmentName, notBefore, notAfter } =
    req.body || {};

  const t = Number(termCode);
  const s = Number(section);

  if (!Number.isFinite(t) || !Number.isFinite(s)) {
    return badReq(res, 'Invalid termCode or section');
  }
  if (!assignmentName || !lenLe(assignmentName, 100)) {
    return badReq(res, 'Invalid assignmentName');
  }
  if (!notBefore || !notAfter) {
    return badReq(res, 'notBefore and notAfter are required');
  }

  const start = new Date(notBefore);
  const end = new Date(notAfter);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return badReq(res, 'Invalid date/time');
  }
  if (start >= end) {
    return badReq(res, 'notBefore must be earlier than notAfter');
  }

  const sheets = await loadSheets();

  // REQUIREMENT: Prevent duplicate assignment names for the same course
  const duplicate = sheets.find(
    (sheet) =>
      sheet.termCode === t &&
      sheet.section === s &&
      sheet.assignmentName.toLowerCase() === assignmentName.toLowerCase()
  );
  if (duplicate) {
    return badReq(res, 'A signup sheet with this name already exists for this course');
  }

  const signupSheetID = nextId(sheets, 'signupSheetID');

  const newSheet = normalizeSheet({
    signupSheetID,
    termCode: t,
    section: s,
    assignmentName,
    notBefore,
    notAfter,
  });

  sheets.push(newSheet);
  await saveSheets(sheets);
  return ok(res, newSheet);
});

// list slots for a sheet
app.get('/api/signup-sheets/:signupSheetID/slots', async (req, res) => {
  const signupSheetID = Number(req.params.signupSheetID);
  if (!Number.isFinite(signupSheetID)) {
    return res.status(400).json({ error: 'Invalid signupSheetID' });
  }

  const slots = await read('slots.json');

  const rows = slots
    .filter((s) => s.signupSheetID === signupSheetID)
    .map((s) => ({
      slotID: s.slotID,
      signupSheetID: s.signupSheetID,
      slotDuration: s.slotDuration,
      maxMembers: s.maxMembers,
      start: s.start.replace(" ", "T"),
    }));

  return res.json({ ok: true, data: rows });
});

// DELETE SIGNUP SHEET
// REQUIREMENTS:
// - Cannot delete if sheet has any slots
// - Cannot delete if sheet has any signups
app.delete('/api/signup-sheets/:signupSheetID', async (req, res) => {
  const signupSheetID = Number(req.params.signupSheetID);

  if (!Number.isFinite(signupSheetID)) {
    return badReq(res, "Invalid signupSheetID");
  }

  const sheets = await loadSheets();
  const slots = await loadSlots();
  const signups = await loadSignups();

  const sheet = sheets.find(s => s.signupSheetID === signupSheetID);
  if (!sheet) {
    return badReq(res, "Signup sheet not found");
  }

  // Check for existing slots
  const hasSlots = slots.some(sl => sl.signupSheetID === signupSheetID);
  if (hasSlots) {
    return badReq(res, "Cannot delete sheet: it has slots");
  }

  // Check for signups belonging to this sheet
  const hasSignups = signups.some(su => su.signupSheetID === signupSheetID);
  if (hasSignups) {
    return badReq(res, "Cannot delete sheet: students have signups");
  }

  // Safe to delete
  const newSheets = sheets.filter(s => s.signupSheetID !== signupSheetID);
  await saveSheets(newSheets);

  return ok(res, { deleted: true });
});

// list sheets for a course
app.get('/api/signup-sheets/:termCode/:section', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  const sheets = await loadSheets();
  const filtered = sheets.filter(
    (s) => s.termCode === termCode && s.section === section
  );
  return ok(res, filtered);
});

// alias used by some UIs
app.get(
  '/api/courses/:termCode/:section/signup-sheets',
  async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const sheets = await loadSheets();
    const filtered = sheets.filter(
      (s) => s.termCode === termCode && s.section === section
    );
    return ok(res, filtered);
  }
);

// delete all sheets for a course (only used if course delete is allowed)
// (Note: course DELETE already blocks if any sheet exists.)
app.delete('/api/signup-sheets/:termCode/:section', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  let sheets = await loadSheets();
  const before = sheets.length;
  sheets = sheets.filter(
    (s) => !(s.termCode === termCode && s.section === section)
  );
  await saveSheets(sheets);
  return ok(res, { deleted: before - sheets.length });
});

// Helper: convert Date → "YYYY-MM-DDTHH:mm"
function toLocalDateTimeString(date) {
  return new Date(date).toISOString().slice(0, 16);
}

// TA: Add slots to a signup sheet
// REQUIREMENT: reject if new slots overlap existing ones for that sheet
app.post('/api/signup-sheets/:signupSheetID/slots', async (req, res) => {
  const signupSheetID = Number(req.params.signupSheetID);
  const { start, slotDuration, numSlots, maxMembers } = req.body || {};

  // Basic validation
  if (!start || !slotDuration || !numSlots || !maxMembers) {
    return badReq(res, 'Missing slot fields');
  }

  // Load sheet
  const sheets = await read('signup_sheets.json');
  const sheet = sheets.find((s) => Number(s.signupSheetID) === signupSheetID);
  if (!sheet) return badReq(res, 'Signup sheet not found');

  const sheetStart = new Date(sheet.notBefore);
  const sheetEnd = new Date(sheet.notAfter);

  const firstStart = new Date(start);
  if (isNaN(firstStart.getTime())) {
    return badReq(res, 'Invalid start date');
  }

  // Validate first slot is in range
  if (firstStart < sheetStart || firstStart > sheetEnd) {
    return badReq(res, 'Slot start must be within sheet date range.');
  }

  // Load existing slots file
  let slots = await read('slots.json');
  const createdIDs = [];
  const durationMin = Number(slotDuration);
  const nSlots = Number(numSlots);

  // Existing slots for this sheet
  const existingForSheet = slots.filter(
    (s) => Number(s.signupSheetID) === signupSheetID
  );

  // Pre-compute all new slot intervals and check for overlap
  const newSlots = [];
  for (let i = 0; i < nSlots; i++) {
    const current = new Date(firstStart.getTime() + i * durationMin * 60000);
    if (current > sheetEnd) break;

    const currentISO = current.toISOString();

    // REQUIREMENT: if slot times overlap any existing slot, addition fails
    const conflict = existingForSheet.some((s) =>
      slotsOverlap(currentISO, durationMin, s.start, Number(s.slotDuration))
    );
    if (conflict) {
      return badReq(res, 'New slots would overlap existing slots');
    }

    newSlots.push(start);
  }

  // If here, no overlap. Actually create & append.
  for (const startISO of newSlots) {
    const slotID = nextId(slots, 'slotID');
    const newSlot = {
      slotID,
      signupSheetID,
      start: startISO,
      slotDuration: durationMin,
      maxMembers: Number(maxMembers),
    };
    slots.push(newSlot);
    createdIDs.push(slotID);
  }

  await write('slots.json', slots);
  return ok(res, { created: createdIDs });
});

// TA: modify a slot
// REQUIREMENTS:
// - reject if new time overlaps other slots in same sheet
// - reject if new maxMembers < existing signup count
app.patch('/api/slots/:slotID', async (req, res) => {
  const slotID = Number(req.params.slotID);
  const { start, slotDuration, maxMembers } = req.body || {};

  let slots = await loadSlots();
  const idx = slots.findIndex((s) => s.slotID === slotID);
  if (idx === -1) return badReq(res, `Slot ${slotID} not found`);

  const original = slots[idx];

  // We'll compute prospective new values first
  let newStart = original.start;
  let newDur = original.slotDuration;
  let newMax = original.maxMembers;

  if (start) {
    const d = new Date(start);
    if (isNaN(d.getTime())) return badReq(res, 'Invalid start');
    newStart = start;
  }

  if (slotDuration != null) {
    const dur = Number(slotDuration);
    if (!inRange(dur, 1, 240)) return badReq(res, 'Invalid slotDuration');
    newDur = dur;
  }

  if (maxMembers != null) {
    const maxM = Number(maxMembers);
    if (!inRange(maxM, 1, 99)) return badReq(res, 'Invalid maxMembers');

    // REQUIREMENT: new max must be >= existing signups
    const signups = await loadSignups();
    const count = signups.filter((su) => su.slotID === slotID).length;
    if (maxM < count) {
      return badReq(
        res,
        `maxMembers (${maxM}) cannot be less than existing signups (${count})`
      );
    }
    newMax = maxM;
  }

  // Check for overlap against other slots in same sheet
  const sameSheet = slots.filter(
    (s) => s.signupSheetID === original.signupSheetID && s.slotID !== slotID
  );
  const conflict = sameSheet.some((s) =>
    slotsOverlap(newStart, newDur, s.start, s.slotDuration)
  );
  if (conflict) {
    return badReq(res, 'New slot time overlaps an existing slot');
  }

  slots[idx].start = newStart;
  slots[idx].slotDuration = newDur;
  slots[idx].maxMembers = newMax;

  await saveSlots(slots);
  return ok(res, slots[idx]);
});

// who is in this slot?
app.get('/api/slots/:slotID/members', async (req, res) => {
  const slotID = Number(req.params.slotID);
  if (!Number.isFinite(slotID)) return badReq(res, 'Invalid slotID');

  const [signups, members] = await Promise.all([
    loadSignups(),
    loadMembers(),
  ]);

  const inSlot = signups.filter((su) => su.slotID === slotID);
  const result = inSlot.map((su) => {
    const m = members.find((mm) => mm.memberID === su.memberID) || {};
    return {
      memberID: su.memberID,
      firstName: m.firstName || '',
      lastName: m.lastName || '',
    };
  });

  return ok(res, result);
});

// list all slots (debug)
app.get('/api/slots', async (req, res) => {
  const slots = await loadSlots();

  slots.forEach((s) => {
    s.start = toLocalDateTimeString(s.start); // Always consistent
  });

  return ok(res, slots);
});

// REQUIREMENT: If there are existing signups for that slot, deletion must fail.
app.delete('/api/slots/:slotID', async (req, res) => {
  const slotID = Number(req.params.slotID);

  const signups = await loadSignups();
  if (signups.some((s) => s.slotID === slotID)) {
    return badReq(res, 'Cannot delete slot: existing signups present');
  }

  let slots = await loadSlots();
  const before = slots.length;
  slots = slots.filter((s) => s.slotID !== slotID);
  await saveSlots(slots);

  return ok(res, { deleted: before - slots.length });
});

// ======================================================
//  SIGNUPS (Student side)
// ======================================================

app.post('/api/signup', async (req, res) => {
  const { slotID, memberID } = req.body || {};
  if (!slotID || !memberID) {
    return badReq(res, 'slotID and memberID are required');
  }

  try {
    const [slots, members, signups, sheets] = await Promise.all([
      loadSlots(),
      loadMembers(),
      loadSignups(),
      loadSheets(),
    ]);

    const slot = slots.find((s) => s.slotID === Number(slotID));
    if (!slot) return badReq(res, 'Slot not found');

    const member = members.find(
      (m) => String(m.memberID) === String(memberID)
    );
    if (!member) return badReq(res, 'Member not found');

    const sheet = sheets.find(
      (sh) => sh.signupSheetID === slot.signupSheetID
    );
    if (!sheet) return badReq(res, 'Associated signup sheet not found');

    const memberTerm = Number(member.termCode);
    const memberSection = Number(member.section);
    const sheetTerm = Number(sheet.termCode);
    const sheetSection = Number(sheet.section);

    if (memberTerm !== sheetTerm || memberSection !== sheetSection) {
      return badReq(res, 'You are not enrolled in this course');
    }

    // REQUIREMENT: 1-hour lookahead
    // Students cannot sign up if the slot starts in less than 1 hour.
    const now = Date.now();
    const slotStart = new Date(slot.start).getTime();
    const oneHour = 60 * 60 * 1000;
    if (slotStart - now < oneHour) {
      return badReq(res, 'Cannot sign up for a slot starting in less than 1 hour');
    }

    // REQUIREMENT: One signup per sheet
    // Students can only sign up for one slot per assignment.
    const existingInSheet = signups.find(
      (su) =>
        String(su.memberID) === String(memberID) &&
        Number(su.signupSheetID) === Number(slot.signupSheetID)
    );
    if (existingInSheet) {
      return badReq(res, 'You have already signed up for a slot in this assignment');
    }

    // Slot capacity check
    const inThisSlot = signups.filter(
      (su) => su.slotID === Number(slotID)
    );
    if (inThisSlot.length >= Number(slot.maxMembers)) {
      return badReq(res, 'Slot is full');
    }

    // REQUIREMENT: Prevent overlapping slots for this member
    // A student cannot sign up for two slots that overlap in time.
    const mySignups = signups.filter(
      (su) => String(su.memberID) === String(memberID)
    );

    const hasOverlap = mySignups.some((su) => {
      const otherSlot = slots.find((sl) => sl.slotID === su.slotID);
      if (!otherSlot) return false;
      return slotsOverlap(
        slot.start,
        Number(slot.slotDuration),
        otherSlot.start,
        Number(otherSlot.slotDuration)
      );
    });

    if (hasOverlap) {
      return badReq(
        res,
        'You already have another slot that overlaps with this time'
      );
    }

    const newSignup = normalizeSignup({
      id: nextId(signups, 'id'),
      slotID: Number(slotID),
      signupSheetID: Number(slot.signupSheetID),
      memberID: String(memberID),
    });

    const updated = signups.concat(newSignup);
    await saveSignups(updated);

    return ok(res, newSignup);
  } catch (err) {
    console.error('Signup error:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Internal server error' });
  }
});

app.delete('/api/signup', async (req, res) => {
  const signupSheetID = req.body?.signupSheetID || req.query?.signupSheetID;
  const memberID = req.body?.memberID || req.query?.memberID;
  if (!signupSheetID || !memberID) {
    return badReq(res, 'signupSheetID and memberID required');
  }

  let signups = await loadSignups();
  const slots = await loadSlots();

  const sheetId = Number(signupSheetID);
  const mID = String(memberID);

  // Find all signups this member has in this sheet
  const targets = signups.filter(
    (su) => su.memberID === mID && Number(su.signupSheetID) === sheetId
  );

  const now = Date.now();
  for (const su of targets) {
    const slot = slots.find((s) => s.slotID === su.slotID);
    if (slot) {
      // REQUIREMENT: 2-hour lookahead for cancellation
      const slotStart = new Date(slot.start).getTime();
      const twoHours = 2 * 60 * 60 * 1000;
      if (slotStart - now < twoHours) {
        return badReq(res, 'Cannot cancel a slot starting in less than 2 hours');
      }
    }

  }


  const before = signups.length;
  signups = signups.filter(
    (su) =>
      !(
        su.memberID === mID &&
        Number(su.signupSheetID) === sheetId
      )
  );

  await saveSignups(signups);
  return ok(res, { deleted: before - signups.length });
});

// self-cancel specific slot
app.delete('/api/slots/:slotID/signups/:memberID', async (req, res) => {
  const slotID = Number(req.params.slotID);
  const memberID = String(req.params.memberID || '').trim();

  if (!Number.isFinite(slotID) || !memberID) {
    return badReq(res, 'Invalid slotID/memberID');
  }

  const [signups, slots] = await Promise.all([
    loadSignups(),
    loadSlots(),
  ]);

  const slot = slots.find((s) => s.slotID === slotID);
  if (slot) {
    const now = Date.now();
    const startMs = new Date(slot.start).getTime();
    if (!isNaN(startMs) && startMs - now < 2 * 60 * 60 * 1000) {
      return badReq(
        res,
        'Cannot leave slot less than 2 hours before it starts'
      );
    }
  }

  const before = signups.length;
  const filtered = signups.filter(
    (su) => !(su.slotID === slotID && su.memberID === memberID)
  );

  await saveSignups(filtered);
  return ok(res, { deleted: before - filtered.length });
});


// student "my slots"
app.get('/api/members/:memberID/slots', async (req, res) => {
  const memberID = String(req.params.memberID || '').trim();
  if (!memberID) return badReq(res, 'Invalid memberID');

  const [signups, slots, sheets] = await Promise.all([
    loadSignups(),
    loadSlots(),
    loadSheets(),
  ]);

  const mySignups = signups.filter((su) => su.memberID === memberID);
  const rows = mySignups.map((su) => {
    const slot = slots.find((sl) => sl.slotID === su.slotID) || {};
    const sheet =
      sheets.find((sh) => sh.signupSheetID === slot.signupSheetID) || {};

    return {
      slotID: slot.slotID,
      name: sheet.assignmentName || `Slot ${slot.slotID}`,
      date: slot.start || '',
      sheetName: sheet.assignmentName || '',
    };
  });

  return ok(res, rows);
});

// ======================================================
//  GRADES + AUDIT
// ======================================================

app.get('/api/grades', async (req, res) => {
  const { memberID, signupSheetID } = req.query || {};
  const grades = (await read('grades.json')) || [];
  let filtered = Array.isArray(grades) ? grades : [];

  if (memberID) {
    filtered = filtered.filter((g) => g.memberID === String(memberID));
  }
  if (signupSheetID) {
    filtered = filtered.filter(
      (g) => g.signupSheetID === Number(signupSheetID)
    );
  }
  return ok(res, filtered);
});

// REQUIREMENTS:
// - When modifying an existing mark, comment is required.
// - Comment is appended to previous comments (audit trail).
// - Any successful change logs time + user (lastUpdatedAt / lastUpdatedBy).
// REQUIREMENTS:
// - When modifying an existing mark, comment is required.
// - Comment is appended to previous comments (audit trail).
// - Any successful change logs time + user (lastUpdatedAt / lastUpdatedBy).
app.post(
  '/api/grades',
  authRequired,
  requireRole('ta', 'admin'),
  async (req, res) => {
    const {
      memberID,
      signupSheetID,
      baseMark,
      bonus,
      penalty,
    } = req.body || {};

    const grade = Number(req.body.grade); // final mark after bonus/penalty
    const comment = String(req.body.comment || '').trim();

    if (!memberID || signupSheetID == null) {
      return badReq(res, 'memberID and signupSheetID are required');
    }

    if (!Number.isFinite(grade) || grade < 0 || grade > 999) {
      return badReq(res, 'Invalid grade');
    }

    // Optional fields: base mark, bonus, penalty
    const base =
      baseMark === null || baseMark === undefined
        ? null
        : Number(baseMark);
    const bon =
      bonus === null || bonus === undefined ? null : Number(bonus);
    const pen =
      penalty === null || penalty === undefined
        ? null
        : Number(penalty);

    if ([...comment].length > 500) {
      return badReq(res, 'Comment is too long');
    }

    const grades = (await read('grades.json')) || [];
    const ts = new Date().toISOString();

    let rec = grades.find(
      (g) =>
        g.memberID === String(memberID) &&
        g.signupSheetID === Number(signupSheetID)
    );
    let originalGrade = null;
    const isNew = !rec;

    // Construct comment object if provided
    const newCommentObj = comment
      ? {
        text: comment,
        at: ts,
        by: req.member ? req.member.memberID : null,
      }
      : null;

    if (!rec) {
      // New grade
      rec = {
        memberID: String(memberID),
        signupSheetID: Number(signupSheetID),
        baseMark: base,
        bonus: bon,
        penalty: pen,
        grade, // final mark after bonus/penalty
        comments: newCommentObj ? [newCommentObj] : [],
        lastUpdatedAt: ts,
        lastUpdatedBy: req.member ? req.member.memberID : null,
      };
      grades.push(rec);
    } else {
      // Modification: REQUIREMENT — must have a comment
      if (!comment) {
        return badReq(
          res,
          'Comment is required when modifying an existing grade'
        );
      }
      originalGrade = rec.grade;

      rec.baseMark = base;
      rec.bonus = bon;
      rec.penalty = pen;
      rec.grade = grade;

      if (!Array.isArray(rec.comments)) rec.comments = [];
      if (newCommentObj) rec.comments.push(newCommentObj);

      rec.lastUpdatedAt = ts;
      rec.lastUpdatedBy = req.member ? req.member.memberID : null;
    }



    await write('grades.json', grades);
    return ok(res, { recorded: true, originalGrade, current: rec, isNew });
  }
);
// ======================================================
//  CSV IMPORT (CourseManager / TA-safe)
// ======================================================

// REQUIREMENT:
// - CSV upload can only create STUDENT records (no TA/Admin via CSV).
// - If same memberID exists, we update their termCode/section (1 course at a time).
app.post('/api/courses/:termCode/:section/upload', async (req, res) => {
  const termCode = Number(req.params.termCode);
  const section = Number(req.params.section);
  const { csv } = req.body || {};

  if (!termCode || !section) {
    return badReq(res, 'Invalid termCode/section');
  }
  if (!csv || typeof csv !== 'string') {
    return badReq(res, 'csv string is required');
  }

  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return badReq(
      res,
      'CSV must include a header and at least one data row'
    );
  }

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxMemberID = header.indexOf('memberid');
  const idxUsername = header.indexOf('username');
  const idxPassword = header.indexOf('password');
  const idxFirstName = header.indexOf('firstname');
  const idxLastName = header.indexOf('lastname');

  // We need at least memberID OR username to identify the user
  if (idxMemberID === -1 && idxUsername === -1) {
    return badReq(res, 'CSV must include memberID or username column');
  }

  let members = await loadMembers();
  let imported = 0;

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    const cols = row.split(',').map((c) => c.trim());

    // Get identifiers
    const memberID = idxMemberID !== -1 ? String(cols[idxMemberID] || '') : '';
    const username = idxUsername !== -1 ? String(cols[idxUsername] || '') : '';

    if (!memberID && !username) continue;

    // Check if exists
    let exists = false;
    if (memberID) {
      exists = members.some(m => String(m.memberID) === memberID);
    }
    if (!exists && username) {
      exists = members.some(m => String(m.username).toLowerCase() === username.toLowerCase());
    }

    // REQUIREMENT: Only add NEW members. Skip existing.
    if (exists) {
      continue;
    }

    // Prepare new member
    const firstName = idxFirstName !== -1 ? cols[idxFirstName] || 'Unknown' : 'Unknown';
    const lastName = idxLastName !== -1 ? cols[idxLastName] || 'Unknown' : 'Unknown';
    const rawPassword = idxPassword !== -1 ? cols[idxPassword] : null;

    // Hash password if provided, else empty (or could set default)
    let passwordHash = null;
    if (rawPassword) {
      passwordHash = await bcrypt.hash(rawPassword, 10);
    }

    // If memberID missing, generate one or use username? 
    // Let's use username as fallback for memberID if numeric, else timestamp
    const finalMemberID = memberID || String(Date.now() + Math.floor(Math.random() * 1000));
    const finalUsername = username || finalMemberID;

    const newMember = normalizeMember({
      memberID: finalMemberID,
      username: finalUsername,
      firstName,
      lastName,
      role: 'student',
      passwordHash,
      termCode,
      section,
      mustChangePassword: !!rawPassword, // if we set a password, maybe force change? or not. Let's say yes.
    });

    members.push(newMember);
    imported++;
  }

  await saveMembers(members);
  return ok(res, { imported });
});

// ======================================================
//  TA COURSE MEMBERSHIP (multi-course TAs)
// ======================================================

// List all courses where the logged-in TA teaches
app.get('/api/my-courses', authRequired, requireRole('ta'), async (req, res) => {
  const me = req.member;
  const taCourses = await loadTaCourses();
  const courses = await read('courses.json');

  // Attach full course metadata including courseName
  const enriched = taCourses
    .filter((c) => c.memberID === me.memberID)
    .map((c) => {
      const base = courses.find(
        (co) => co.termCode === c.termCode && co.section === c.section
      );
      return {
        termCode: c.termCode,
        section: c.section,
        courseName: base?.courseName || "(Unnamed Course)",
      };
    });

  return ok(res, enriched);
});


// Attach current TA to an existing course (they didn't create it themselves)
app.post('/api/my-courses', authRequired, requireRole('ta'), async (req, res) => {
  const me = req.member;
  const { termCode, section } = req.body || {};

  const t = Number(termCode);
  const s = Number(section);

  if (!inRange(t, 1, 999999) || !inRange(s, 1, 999)) {
    return badReq(res, 'Invalid termCode or section');
  }

  const courses = await read('courses.json');
  const course = courses.find((c) => c.termCode === t && c.section === s);
  if (!course) {
    return badReq(res, 'Course does not exist');
  }

  let taCourses = await loadTaCourses();

  // IMPORTANT FIX: ensure consistent types
  const exists = taCourses.some(
    (c) =>
      String(c.memberID) === String(me.memberID) &&
      Number(c.termCode) === t &&
      Number(c.section) === s
  );

  if (exists) {
    return ok(res, { added: false, message: "Already TA for this course" });
  }

  taCourses.push({
    memberID: String(me.memberID),
    termCode: t,
    section: s,
  });

  await saveTaCourses(taCourses);

  return ok(res, { added: true });
});

ensureFiles().then(() => {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
});
