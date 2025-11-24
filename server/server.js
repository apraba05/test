const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = express();
const dataDir = path.join(__dirname, '..','server','data');
const file = (name) => path.join(dataDir, name);

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_key';
const JWT_EXPIRES_IN = '8h';

app.use(express.json());
const cors = require('cors');
app.use(cors());
app.use(express.static(path.join(__dirname, '..', 'client')));

// --- GLOBAL NORMALIZATION HELPERS ---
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
    start: String(slot.start || ""),
  };
}

function normalizeSignup(su) {
  return {
    ...su,
    id: Number(su.id),
    slotID: Number(su.slotID),
    memberID: String(su.memberID),
  };
}

async function ensureFiles() {
    await fs.mkdir(dataDir, { recursive: true });
    const defaultInfo = {
        'courses.json': [],
        'members.json': [],
        'signup_sheets.json': [],
        'slots.json': [],
        'signups.json': [],
        'grades.json': []
    };

    for(const [fname, init] of Object.entries(defaultInfo)){
        try { await fs.access(file(fname));}
        catch { await fs.writeFile(file(fname), JSON.stringify(init, null, 2)); }
    }
}

const read = async (fname) => JSON.parse(await fs.readFile(file(fname),'utf8'));
const write = async (fname,data) => fs.writeFile(file(fname), JSON.stringify(data, null, 2));
const nextId = (arr,key) => (arr.length ? Math.max(...arr.map(o => Number(o[key])) || 0) + 1 : 1);

const inRange = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
const lenLe = (s, len) => typeof s === 'string' && [...s].length <= len;

function badReq(res, msg) {
    res.status(400).json({ ok: false, error: msg });
}

const ok = (res,data) => res.json({ ok: true, data });

async function loadMembers(){
  const members = await read('members.json');
  return Array.isArray(members) ? members : [];
}

async function saveMembers(members){
  await write('members.json', members);
}

async function findMemberByUsername(username) {
  const members = await loadMembers();
  const uname = String(username || '').toLowerCase();
  return members.find(m => String(m.username || '').toLowerCase() === uname);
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

function signToken(member){
  const payload = makeTokenPayload(member);
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function authRequired(req,res,next) {
  const auth = req.headers.authorization || '';
  if(!auth.startsWith('Bearer ')){
      return res.status(401).json({ ok:false, error:'Missing or invalid Authorization header' });
  }
  const token = auth.slice('Bearer '.length);
  try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.member = payload;
      next();
  } catch(err) {
      return res.status(401).json({ ok:false, error:'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
      if (!req.member || !roles.includes(req.member.role)) {
          return res.status(403).json({ ok: false, error: 'Forbidden: insufficient privileges' });
      }
      next();
  };
}






app.post('/api/slots/:slotID', async (req, res) => {
    const slotID = Number(req.params.slotID);
    const { start, slotDuration, maxMembers } = req.body || {};
  
    try {
      const slots = await read('slots.json');
      if (!Array.isArray(slots)) return res.status(500).json({ ok:false, error:'Invalid slots file' });
  
      const slot = slots.find(s => Number(s.slotID) === slotID);
      if (!slot) return res.status(404).json({ ok:false, error:'Slot not found' });
  
      if (start !== undefined)        slot.start = start; // expect full ISO or HH:MM (your choice)
      if (slotDuration !== undefined) slot.slotDuration = Number(slotDuration);
      if (maxMembers !== undefined)   slot.maxMembers   = Number(maxMembers);
  
      await write('slots.json', slots);
      return res.json({ ok:true, message:'Slot updated successfully', data: slot });
    } catch (err) {
      console.error('Error modifying slot:', err);
      return res.status(500).json({ ok:false, error:'Internal server error' });
    }
  });
  
// POST/api/courses
app.post('/api/courses', async (req, res) => {
    const {termCode, courseName, section } = req.body || {};
    if (!inRange(termCode, 1, 999999) || !inRange(section ?? 1,1,999)) return badReq(res, 'Invalid term code or section');
    if (!lenLe(courseName || '', 100)) return badReq(res, 'Course Name is too long');
    const courses = await read('courses.json');
    if ((courses.some(c => c.termCode === termCode && c.section === section))) {
        return badReq(res, 'Course already exists');
    }
    courses.push({termCode, courseName, section});
    await write('courses.json', courses);
    return ok(res, {created: 1});
});

app.get('/api/courses', async (req, res) => {
    const courses = await read('courses.json');
    return ok(res, courses);
});

app.delete('/api/courses/:termCode/:section', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    let courses = await read('courses.json');
    const before = courses.length;  
    courses = courses.filter(c => !(c.termCode === termCode && c.section === section));
    if (courses.length === before) return badReq(res, 'Course not found');
    await write('courses.json', courses);
    return ok(res, { deleted: 1 });
});

// /api/courses/:termCode/:section/members
app.post('/api/courses/:termCode/:section/members', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const { members = [] } = req.body || {};
    if (!Array.isArray(members)) {
        return badReq(res, 'MemberIDs must be an array');
    }
    const membersRead = await read('members.json');
    let added = 0;
    const ignored = [];

    for (const m of members) {
        const {memberID, firstName, lastName, role} = m || {};
        if (!lenLe(String(memberID || ''), 9) || !lenLe(firstName || '', 200) || !lenLe(lastName || '', 200)) {
            ignored.push(m);
            continue;
        }
        const duplicate = membersRead.find(x => x.termCode === termCode && x.section === section && x.memberID === String(memberID));
        if (duplicate) {
            ignored.push(m);
            continue;
        }
        membersRead.push({termCode, section, memberID: String(memberID), firstName, lastName, role});
        added++;
    }
    await write('members.json', membersRead);
    return ok(res, { added, ignored });
});

app.post('/api/courses/:termCode/:section/members/delete', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const { memberIDs = [] } = req.body || {};
    if (!Array.isArray(memberIDs)) {
        return badReq(res, 'memberIDs must be an array');
    }
    let members = await read('members.json');
    const before = members.length;
    members = members.filter(m => !(m.termCode === termCode && m.section === section && memberIDs.includes(m.memberID)));
    await write('members.json', members);
    return ok(res, { deleted: before - members.length });
});

app.get('/api/courses/:termCode/:section', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const role = (req.query.role || '').toString().trim();
    const members = await read('members.json');
    const filtered = members.filter(m => m.termCode === termCode && m.section === section);
    return ok(res, filtered);
});


app.delete('/api/courses/:termCode/:section/members', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const {memberIDs = []} = req.body || {};
    if (!Array.isArray(memberIDs)) return badReq(res, 'memberIDs must be an array');
    let members = await read('members.json');
    const before = members.length;  
    members = members.filter(m => !(m.termCode === termCode && m.section === section && memberIDs.includes(m.memberID)));
    await write('members.json', members);
    return ok(res, { deleted: before - members.length });
});


  
  
// /api/signup-sheets
app.post('/api/signup-sheets', async (req, res) => {
  const { termCode, section, assignmentName, notBefore, notAfter} = req.body || {};

  if (new Date(notBefore) >= new Date(notAfter)) {
      return badReq(res, "notBefore must be earlier than notAfter");
  }

  const sheets = (await read('signup_sheets.json')).map(normalizeSheet);
  const signupSheetID = nextId(sheets, 'signupSheetID');

  sheets.push({ signupSheetID, termCode, section, assignmentName, notBefore, notAfter });
  await write('signup_sheets.json', sheets);
  return ok(res, { signupSheetID });
});

app.delete('/api/signup-sheets/:termCode/:section', async (req, res) => {
    const termCode = Number (req.params.termCode);
    const section = Number (req.params.section);
    let sheets = await read('signup_sheets.json');
    const before = sheets.length;
    sheets = sheets.filter(s => !(s.termCode === termCode && s.section === section));
    await write('signup_sheets.json', sheets);
    return ok(res, { deleted: before - sheets.length });
});

app.get('/api/signup-sheets/:signupSheetID/slots', async (req, res) => {
    const signupSheetID = Number(req.params.signupSheetID);
    if (!Number.isFinite(signupSheetID)) return badReq(res, 'Invalid signupSheetID');
  
    let slots = [];
    try { slots = await read('slots.json'); } 
    catch (err) { console.error('read slots.json failed:', err); return ok(res, []); }
  
    const rows = Array.isArray(slots)
      ? slots.filter(s => Number(s.signupSheetID ?? s.signupSheetId) === signupSheetID)
      : [];
  
    return ok(res, rows);
  });

// List the members who signed up for a specific slot
app.get('/api/slots/:slotID/members', async (req, res) => {
    const slotID = Number(req.params.slotID);
    if (!Number.isFinite(slotID)) return badReq(res, 'Invalid slotID');
  
    try {
      const [signups, members] = await Promise.all([
        read('signups.json'),
        read('members.json')
      ]);
  
      const su  = Array.isArray(signups) ? signups : [];
      const mem = Array.isArray(members) ? members : [];
  
      // collect memberIDs for this slot (coerce to comparable types)
      const idsForSlot = su
        .filter(x => Number(x.slotID) === slotID)
        .map(x => String(x.memberID));
  
      // join to full member records
      const out = mem.filter(m => idsForSlot.includes(String(m.memberID)));
  
      return ok(res, out); // { ok:true, data:[...] }
    } catch (err) {
      console.error('GET /api/slots/:slotID/members failed:', err);
      return ok(res, []); // keep UI stable
    }
  });
  
 app.get('/api/signup-sheets/:termCode/:section', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const sheets = await read('signup_sheets.json').map(normalizeSheet);
    return ok(res, sheets.filter(s => s.termCode === termCode && s.section === section));
});

app.get('/api/courses/:termCode/:section/signup-sheets', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const sheets = await read('signup_sheets.json').map(normalizeSheet);
    return ok (res, sheets.filter(s => s.termCode === termCode && s.section === section));
});

app.post('/api/signup-sheets/:signupSheetID/slots', async (req, res) => {
    const signupSheetID = Number(req.params.signupSheetID);
    const { start, slotDuration, numSlots, maxMembers } = req.body || {};
    const slots = await read('slots.json').map(normalizeSlot);
    const created = [];
  
    // Validate input
    if (!start || !inRange(Number(slotDuration), 1, 240) || !inRange(Number(numSlots), 1, 99) || !inRange(maxMembers, 1, 99)) {
      return badReq(res, 'Invalid slot parameters');
    }
  
    // Optionally, derive a date from current day if needed
    const today = new Date().toISOString().split('T')[0];
    let startTs = `${today}T${start}`;
  
    // Create slots
    for (let i = 0; i < Number(numSlots); i++) {
      const slotID = nextId(slots, 'slotID');
      slots.push({
        slotID,
        signupSheetID,
        start: startTs,
        slotDuration,
        maxMembers,
      });
    }
  
    await write('slots.json', slots);
    return ok(res, { created: slots.slice(-numSlots).map(s => s.slotID) });
  });
  
  
  app.patch('/api/slots/:slotId', async (req, res) => {
    try {
      const slotId = Number(req.params.slotId);
      const { start, slotDuration, maxMembers } = req.body || {};
  
      const slots = await read('slots.json').map(normalizeSlot);
      const slotIndex = slots.findIndex(s => s.slotID === slotId);
      if (slotIndex === -1) {
        return badReq(res, `Slot with ID ${slotId} not found`);
      }
  
      // Validate and update fields individually
      if (start) {
        const isValidDate = !isNaN(new Date(start).getTime());
        if (!isValidDate) return badReq(res, 'Invalid start date/time format');
        slots[slotIndex].start = start;
      }
  
      if (slotDuration) {
        if (!inRange(Number(slotDuration), 1, 240))
          return badReq(res, 'Invalid slot duration');
        slots[slotIndex].slotDuration = Number(slotDuration);
      }
  
      if (maxMembers) {
        if (!inRange(Number(maxMembers), 1, 99))
          return badReq(res, 'Invalid max members');
        slots[slotIndex].maxMembers = Number(maxMembers);
      }
  
      await write('slots.json', slots);
      return ok(res, { message: 'Slot updated successfully', updated: slots[slotIndex] });
    } catch (err) {
      console.error('Error modifying slot:', err);
      return badReq(res, 'Server error while modifying slot');
    }
  });
  

app.delete('/api/slots/:slotID', async (req, res) => {
    const slotID = Number(req.params.slotID);
    let slots = await read('slots.json');
    const before = slots.length;
    slots = slots.filter(s => s.slotID !== slotID);
    await write('slots.json', slots);
    return ok(res, { deleted: before - slots.length});
});

app.post("/api/signup", async (req, res) => {
    const { slotID, memberID } = req.body;
    if (!slotID || !memberID) {
      return res.status(400).json({ ok: false, error: "slotID and memberID are required" });
    }
  
    try {
      const [slots, members, signups] = await Promise.all([
        read("slots.json"),
        read("members.json"),
        read("signups.json")
      ]);
  
      const allSlots   = Array.isArray(slots)   ? slots   : [];
      const allMembers = Array.isArray(members) ? members : [];
      const allSignups = Array.isArray(signups) ? signups : [];
  
      const slot = allSlots.find(s => Number(s.slotID) === Number(slotID));
      if (!slot) return res.status(400).json({ ok: false, error: "Slot not found" });
  
      const member = allMembers.find(m => String(m.memberID) === String(memberID));
      if (!member) return res.status(400).json({ ok: false, error: "Member not found" });
      
      // get the sheet to know which course it belongs to
      const sheets = await read("signup_sheets.json").map(normalizeSheet);
      const sheet = sheets.find(s => Number(s.signupSheetID) === Number(slot.signupSheetID));

      if (!sheet) return badReq(res, "Associated signup sheet not found");

      if (member.termCode !== sheet.termCode || member.section !== sheet.section) {
          return badReq(res, "You are not enrolled in this course");
      }
      const duplicate = allSignups.find(
        s => String(s.memberID) === String(memberID) && Number(s.slotID) === Number(slotID)
      );
      if (duplicate) {
        return res.status(400).json({ ok: false, error: "Member already signed up for this slot" });
      }
  
      const slotSignups = allSignups.filter(s => Number(s.slotID) === Number(slotID));
      if (slotSignups.length >= Number(slot.maxMembers)) {
        return res.status(400).json({ ok: false, error: "Slot is full" });
      }
  
      const nextId = (allSignups.length ? Math.max(...allSignups.map(s => Number(s.id) || 0)) : 0) + 1;
      const newSignup = { id: nextId, memberID, slotID: Number(slotID) };
      allSignups.push(newSignup);
      await write("signups.json", allSignups);
  
      res.json({ ok: true, message: "Signup successful", signup: newSignup });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({ ok: false, error: "Internal server error" });
    }
  });
  
app.delete('/api/signup', async (req, res) => {
    const { signupSheetID, memberID } = req.body || {};
    let signups = await read('signups.json');
    const before = signups.length;
    const removed = signups.find(s => s.signupSheetID === Number(signupSheetID) && s.memberID === String(memberID));
    signups = signups.filter(s => !(s.signupSheetID === Number(signupSheetID) && s.memberID === String(memberID)));
    await write('signups.json', signups);
    if (!removed) return badReq(res, 'Signup not found');
    return ok(res, { deleted: before - signups.length });
});

app.get('/api/grades', async (req, res) => {
  const { memberID, signupSheetID } = req.query || {};
  const grades = await read('grades.json');
  let filtered = Array.isArray(grades) ? grades : [];

  if (memberID) {
    filtered = filtered.filter(g => g.memberID === String(memberID));
  }
  if (signupSheetID) {
    filtered = filtered.filter(g => g.signupSheetID === Number(signupSheetID));
  }

  return ok(res, filtered);
});

app.post('/api/grades', async (req, res) => {
    const {memberID,signupSheetID} = req.body || {};
    const grade = Number(req.body.grade);
    const comment = String (req.body.comment || '');
    const grades = await read('grades.json');
    const ts = new Date().toISOString();
    if (!Number.isFinite(grade) || grade < 0 || grade > 999) {
        return badReq(res, 'Invalid grade');
    }

    if ([...comment].length > 500) {
        return badReq(res, 'Comment is too long');
    }

    let rec = grades.find(g => g.memberID === String(memberID) && g.signupSheetID === Number(signupSheetID));
    let originalGrade = null;

    if (!rec) {
        rec = { memberID: String(memberID), signupSheetID: Number(signupSheetID), grade, comments: [] };
        grades.push(rec);
    } else {
        originalGrade = rec.grade;
        rec.grade = grade;
        if (!Array.isArray(rec.comments)) rec.comments = [];
    }
    if (comment) {
        rec.comments.push({ts, text: comment});
    }
    await write ('grades.json', grades);
    return ok(res, { recorded: true, originalGrade , current: rec});
});

ensureFiles().then(() => {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
    });
});

// POST /api/login  { username, password }
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return badReq(res, 'username and password are required');
  }

  try {
    const user = await findMemberByUsername(username);
if (!user || !user.passwordHash) {
  return badReq(res, 'Invalid username or password');
}

const okPw = await bcrypt.compare(password, user.passwordHash);
if (!okPw) {
  return badReq(res, 'Invalid username or password');
}

    const token = signToken(user);
    return ok(res, {
      token,
      user: makeTokenPayload(user),
    });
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
      m => String(m.memberID) === String(req.member.memberID)
    );
    if (idx === -1) return badReq(res, 'User not found');

    const user = members[idx];

    // If not first-time change and we have a hash, verify old password
    if (!user.mustChangePassword && user.passwordHash) {
      const okPw = await bcrypt.compare(String(oldPassword || ''), user.passwordHash);
      if (!okPw) return badReq(res, 'Old password is incorrect');
    }

    const hash = await bcrypt.hash(String(newPassword), 10);
    user.passwordHash = hash;
    user.mustChangePassword = false;

    members[idx] = user;
    await saveMembers(members);

    const token = signToken(user); // issue fresh token with updated flag
    return ok(res, { token, user: makeTokenPayload(user) });
  } catch (err) {
    console.error('Change-password error:', err);
    return res.status(500).json({ ok: false, error: 'Could not change password' });
  }
});

app.get('/api/slots', async (req, res) => {
    const slots = await read('slots.json').map(normalizeSlot);
    return ok(res, slots);
  });

// Remove a specific member from a specific slot (self-cancel)
app.delete('/api/slots/:slotID/signups/:memberID', async (req, res) => {
    const slotID   = Number(req.params.slotID);
    const memberID = String(req.params.memberID || '').trim();
  
    if (!Number.isFinite(slotID) || !memberID) {
      return badReq(res, 'Invalid slotID/memberID');
    }
    // basic format check (8 chars per rubric; tighten/loosen if yours differs)
    if (memberID.length !== 8) {
      return badReq(res, 'memberID must be 8 characters.');
    }
  
    const signups = await read('signups.json').map(normalizeSignup);
    const before  = signups.length;
    const kept    = signups.filter(su => !(Number(su.slotID) === slotID && String(su.memberID) === memberID));
  
    if (kept.length === before) {
      return res.status(404).json({ ok:false, error:'No matching signup' });
    }
    await write('signups.json', kept);
    return ok(res, { deleted: true, removed: before - kept.length });
  });

  // View grades for a member (optionally filtered by signupSheetID)
app.get('/api/grades', async (req, res) => {
  const { memberID, signupSheetID } = req.query || {};
  const grades = await read('grades.json');

  let filtered = grades;

  if (memberID) {
      filtered = filtered.filter(g => g.memberID === String(memberID));
  }
  if (signupSheetID) {
      filtered = filtered.filter(g => g.signupSheetID === Number(signupSheetID));
  }

  return ok(res, filtered);
});

app.get('/api/members/:memberID/slots', async (req, res) => {
  const memberID = String(req.params.memberID || '').trim();
  if (!memberID) return badReq(res, 'Invalid memberID');

  const [signups, slots, sheets] = await Promise.all([
    read('signups.json'),
    read('slots.json'),
    read('signup_sheets.json')
  ]);

  const allSignups = Array.isArray(signups) ? signups : [];
  const allSlots   = Array.isArray(slots)   ? slots   : [];
  const allSheets  = Array.isArray(sheets)  ? sheets  : [];

  const mySignups = allSignups.filter(
    su => String(su.memberID) === memberID
  );

  const rows = mySignups.map(su => {
    const slot  = allSlots.find(sl => Number(sl.slotID) === Number(su.slotID)) || {};
    const sheet = allSheets.find(sh => Number(sh.signupSheetID) === Number(slot.signupSheetID)) || {};

    return {
      slotID: slot.slotID,
      name: sheet.assignmentName || `Slot ${slot.slotID}`,
      date: slot.start || '',
      sheetName: sheet.assignmentName || ''
    };
  });

  return ok(res, rows);
});

app.get("/api/members", async (req, res) => {
  const members = await loadMembers();
  return ok(res, members);
});

app.post("/api/members", async (req, res) => {
  const { username, password, firstName, lastName, role, termCode, section } = req.body;

  if (!username || !password || !firstName || !lastName || !role) {
    return badReq(res, "Missing required fields");
  }

  const members = await loadMembers();

  if (members.some(m => m.username === username)) {
    return badReq(res, "Username already exists");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const newMember = {
    memberID: String(Date.now()),
    username,
    passwordHash,
    firstName,
    lastName,
    role,
    termCode: role === "admin" ? null : termCode,
    section: role === "admin" ? null : section,
    mustChangePassword: true
  };

  members.push(newMember);
  await saveMembers(members);

  return ok(res, newMember);
});

app.delete("/api/members/:id", async (req, res) => {
  const id = req.params.id;
  let members = await loadMembers();

  members = members.filter(m => m.memberID !== id);
  await saveMembers(members);

  return ok(res, {});
});

app.post("/api/members/:id/reset-password", async (req, res) => {
  const id = req.params.id;
  const { password } = req.body;

  const members = await loadMembers();
  const member = members.find(m => m.memberID === id);

  if (!member) return badReq(res, "User not found");

  member.passwordHash = await bcrypt.hash(password, 10);
  member.mustChangePassword = true;

  await saveMembers(members);

  return ok(res, {});
});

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

  // Basic CSV parsing: expect header line + lines like:
  // memberID,firstName,lastName,role
  const lines = csv.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length <= 1) {
    return badReq(res, 'CSV must include a header and at least one data row');
  }

  const header = lines[0].split(',').map(h => h.trim().toLowerCase());
  const idxMemberID  = header.indexOf('memberid');
  const idxFirstName = header.indexOf('firstname');
  const idxLastName  = header.indexOf('lastname');
  const idxRole      = header.indexOf('role');

  if (idxMemberID === -1) {
    return badReq(res, 'CSV must include memberID column');
  }

  let members = await read('members.json');
  members = Array.isArray(members) ? members : [];

  let imported = 0;

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    const cols = row.split(',').map(c => c.trim());
    if (!cols[idxMemberID]) continue;

    const memberID = String(cols[idxMemberID]);
    const firstName = idxFirstName !== -1 ? cols[idxFirstName] || 'Unknown' : 'Unknown';
    const lastName  = idxLastName  !== -1 ? cols[idxLastName]  || 'Unknown' : 'Unknown';
    const roleRaw   = idxRole      !== -1 ? cols[idxRole]      || 'student' : 'student';
    const role      = ['student','ta','admin'].includes(roleRaw) ? roleRaw : 'student';

    let m = members.find(m => String(m.memberID) === memberID);
    if (!m) {
      m = {
        memberID,
        username: memberID,
        firstName,
        lastName,
        role,
        passwordHash: null,
        termCode,
        section,
        mustChangePassword: false,
      };
      members.push(m);
      imported++;
    } else {
      // Update their course association
      m.termCode = termCode;
      m.section = section;
      imported++;
    }
  }

  await write('members.json', members);
  return ok(res, { imported });
});

  