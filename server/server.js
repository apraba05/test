const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const app = express();
const dataDir = path.join(__dirname, '..','server','data');
const file = (name) => path.join(dataDir, name);

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'client')));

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
    const sheets = await read('signup_sheets.json');
    const signupSheetID = nextId(sheets, 'signupSheetID');

    if (!inRange(termCode, 1, 999999) || !inRange(section ?? 1,1,999)) return badReq(res, 'Invalid term code or section');
    if (!lenLe(assignmentName || '', 100)) return badReq(res, 'Assignment Name is too long');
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

// 1) SPECIFIC – must come first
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
  
      const su = Array.isArray(signups) ? signups : [];
      const mem = Array.isArray(members) ? members : [];
  
      // collect memberIDs for this slot
      const ids = su
        .filter(su => Number(su.slotID) === slotID)
        .map(su => String(su.memberID));
  
      // return full member objects in the same shape your UI expects
      const out = mem.filter(m => ids.includes(String(m.memberID)));
  
      return ok(res, out); // { ok:true, data:[...] }
    } catch (err) {
      console.error('GET /api/slots/:slotID/members failed:', err);
      return ok(res, []);
    }
  });  
  
app.get('/api/signup-sheets/:termCode/:section', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const sheets = await read('signup_sheets.json');
    return ok(res, sheets.filter(s => s.termCode === termCode && s.section === section));
});

app.get('/api/courses/:termCode/:section/signup-sheets', async (req, res) => {
    const termCode = Number(req.params.termCode);
    const section = Number(req.params.section);
    const sheets = await read('signup_sheets.json');
    return ok (res, sheets.filter(s => s.termCode === termCode && s.section === section));
});

app.post('/api/signup-sheets/:signupSheetID/slots', async (req, res) => {
    const signupSheetID = Number(req.params.signupSheetID);
    const {start, slotDuration, numSlots, maxMembers} = req.body || {};
    const slots = await read('slots.json');
    const created = [];
    let startTs = start;
    if (!inRange(Number(slotDuration),1,240) || !inRange(Number(numSlots),1,99) || !inRange(maxMembers, 1, 99)) {
        return badReq(res, 'Invalid slot parameters');
    }
    
    for (let i =0; i < Number(numSlots); i++) {
        const slotID = nextId(slots, 'slotID');
        slots.push({ slotID, signupSheetID, start: startTs, slotDuration, maxMembers });
        created.push(slotID);
    }
    await write('slots.json', slots);
    return ok(res, { created });
});
  
app.patch('/api/slots/:slotID', async (req, res) => {
    const slotID = Number(req.params.slotID);
    const { start, slotDuration, maxMembers } = req.body || {};
    const slots = await read('slots.json');
    const slot = slots.find(s => s.slotID === slotID);
    if (!slot) return badReq(res, 'Slot not found');

    if (slotDuration !== undefined && !inRange(Number(slotDuration), 1, 240)) {
        return badReq(res, 'Invalid slot duration');
    }

    if (maxMembers !== undefined && !inRange(Number(maxMembers), 1, 99)) {
        return badReq(res, 'Invalid max members');
    }

    if (start !== undefined) slot.start = start;
    if (slotDuration !== undefined) slot.slotDuration = slotDuration;
    if (maxMembers !== undefined) slot.maxMembers = maxMembers;

    await write('slots.json', slots);

    const signups = await read('signups.json');
    const signedMemberIDs = signups.filter(s => s.slotID === slotID).map(s => s.memberID);
    return ok(res, { updated: 1, signedMemberIDs });
});

app.delete('/api/slots/:slotID', async (req, res) => {
    const slotID = Number(req.params.slotID);
    let slots = await read('slots.json');
    const before = slots.length;
    slots = slots.filter(s => s.slotID !== slotID);
    await write('slots.json', slots);
    return ok(res, { deleted: before - slots.length});
});

app.post('/api/signup', async (req, res) => {
    const {signupSheetID, slotID, memberID} = req.body || {};
    const slots = await read('slots.json');
    const slot = slots.find(s => s.slotID === Number(slotID) && s.signupSheetID === signupSheetID);
    const signups = await read('signups.json');
    const already = signups.find(s => s.signupSheetID === Number(signupSheetID) && s.memberID === String(memberID));
    const inThisSlot = signups.filter(s => s.slotID === Number(slotID)).length;
    if (!slot) return badReq(res, 'Slot not found');
    if (already) return badReq(res, 'Member already signed up for this sheet');
    if (inThisSlot >= slot.maxMembers) return badReq(res, 'Slot is full');
    signups.push({ signupSheetID: Number(signupSheetID), slotID: Number(slotID), memberID: String(memberID) });
    await write('signups.json', signups);
    return ok(res, { signed: true });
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


  
app.get('/api/slots/:slotID/members', async (req, res) => {
    const slotID = Number(req.params.slotID);
    const signups = await read('signups.json');
    const members = await read('members.json');
    const inSlot = signups.filter(s => s.slotID === slotID).map(s => members.find(m => m.memberID === s.memberID)).filter(Boolean);
    return ok(res,inSlot);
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

app.get('/api/slots', async (req, res) => {
    const slots = await read('slots.json');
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
  
    const signups = await read('signups.json');
    const before  = signups.length;
    const kept    = signups.filter(su => !(Number(su.slotID) === slotID && String(su.memberID) === memberID));
  
    if (kept.length === before) {
      return res.status(404).json({ ok:false, error:'No matching signup' });
    }
    await write('signups.json', kept);
    return ok(res, { deleted: true, removed: before - kept.length });
  });
  