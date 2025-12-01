const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, 'data');
const membersFile = path.join(dataDir, 'members.json');

async function seedAdmin() {
    try {
        // Ensure data directory exists
        if (!fs.existsSync(dataDir)) {
            console.log('Data directory not found. Creating...');
            fs.mkdirSync(dataDir, { recursive: true });
        }

        // Load existing members
        let members = [];
        if (fs.existsSync(membersFile)) {
            const data = fs.readFileSync(membersFile, 'utf8');
            try {
                members = JSON.parse(data);
                if (!Array.isArray(members)) members = [];
            } catch (e) {
                console.error('Error parsing members.json, starting fresh.');
                members = [];
            }
        }

        // Check if admin exists
        const adminExists = members.some(m => m.username === 'admin' || m.role === 'admin');
        if (adminExists) {
            console.log('Admin user already exists. No changes made.');
            return;
        }

        console.log('Creating default admin user...');
        const passwordHash = await bcrypt.hash('admin123', 10);

        const newAdmin = {
            memberID: "admin-" + Date.now(),
            username: "admin",
            passwordHash: passwordHash,
            firstName: "System",
            lastName: "Admin",
            role: "admin",
            termCode: null,
            section: null,
            mustChangePassword: false
        };

        members.push(newAdmin);

        fs.writeFileSync(membersFile, JSON.stringify(members, null, 2));
        console.log('Success! Admin user created.');
        console.log('Username: admin');
        console.log('Password: admin123');

    } catch (err) {
        console.error('Failed to seed admin:', err);
    }
}

seedAdmin();
