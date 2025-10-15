const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static('public'));

const dataDir = path.join(__dirname, 'data');
const file = (name) => path.join(dataDir, name);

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

    for(const [fname, init] of Object.entries(defaults)){
        try { await fs.access(file(fname));}
        catch { await fs.writeFile(file(fname), JSON.stringify(init, null, 2)); }
    }
}

const read = async (fname) => JSON.parse(await fs.readFile(file(fname)));
const write = async (fname,data) => fs.writeFile(file(fname), JSON.stringify(data, null, 2));
const nextId = (arr,key) => (arr.length ? Math.max(...arr.map(...arr.map(o => Number(o[key])) || 0)) + 1 : 1);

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


