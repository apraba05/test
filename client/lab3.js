const apiBase = "/api";

function sanitizeInput(input) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(input));
    return div.textContent;
}

function show(_, data) {
    alert(JSON.stringify(data, null, 2));
}

async function callAPI(url, method = "GET", body = null) {
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (body) opts.body = JSON.stringify(body);
    try {
        const respone = await fetch(apiBase + url, opts);
        return await respone.json();
    }
    catch (err) {
        return { error: err.message };
    }
}

// Create Course
document.getElementById("courseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const termCode = Number(document.querySelector("#courseForm #termCode").value);
    const section = Number(document.querySelector("#courseForm #section").value || 1);
    const courseName = sanitizeInput(document.querySelector("#courseForm #courseName").value);
    const data = await callAPI("/courses", "POST", { termCode, section, courseName });
    show("courseList", data);
});

// List Courses
document.getElementById("listCoursesBtn").addEventListener("click", async () => {
    const data = await callAPI("/courses");
    show("courseList", data.courses || data.data || data);
});

// Add Members
document.getElementById("memberForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const termCode = Number(document.querySelector("#memberForm #termCode").value);
    const section = Number(document.querySelector("#memberForm #section").value || 1);
    const memberID = sanitizeInput(document.querySelector("#memberID").value);
    const firstName = sanitizeInput(document.querySelector("#firstName").value);
    const lastName = sanitizeInput(document.querySelector("#lastName").value);
    const role = sanitizeInput(document.querySelector("#role").value);
    const members = [{ memberID, firstName, lastName, role }];
    const data = await callAPI(`/courses/${termCode}/${section}/members`, "POST", { members });
    show("member-section", data);
});

// Find Members
document.getElementById("findMemberButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#findMembers #termCode").value);
    const section = Number(document.querySelector("#findMembers #section").value);
    const data = await callAPI(`/courses/${termCode}/${section}`);
    show("findMembers", data);
});

// Delete Members
document.getElementById("deleteMembersButton").addEventListener("click", async (e) => {
    e.preventDefault();
    const termCode = Number(document.querySelector("#deleteMembers #termCode").value);
    const section = Number(document.querySelector("#deleteMembers #section").value);
    const memberIDs = sanitizeInput(document.querySelector("#deleteMembers #memberIDs").value).split(",").map((s) => s.trim());
    console.log('Deleting members:', { termCode, section, memberIDs });
    const data = await callAPI(`/courses/${termCode}/${section}/members/delete`, "POST", { memberIDs });
    show("deleteMemberDiv", data);
});

// Generate SignUpSheet
document.getElementById("generateSignUpButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#signUpSection #termCode").value);
    const section = Number(document.querySelector("#signUpSection #section").value);
    const assignmentName = sanitizeInput(document.querySelector("#assignmentName").value);
    const notBefore = document.querySelector("#not-before").value;
    const notAfter = document.querySelector("#not-after").value;
    if (!termCode || !section || !assignmentName) {
        alert('Please fill required fields!');
        return;
    }
    const data = await callAPI("/signup-sheets", "POST", { termCode, section, assignmentName, notBefore, notAfter });
    show("signUpSheet", data);
});

// List SignUpSheets
document.getElementById("listSignUpButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#listSignUpSheets #termCode").value);
    const section = Number(document.querySelector("#listSignUpSheets #section").value);
    const data = await callAPI(`/signup-sheets/${termCode}/${section}`);
    show("allSignUpSheets", data);
});

// Delete SignUpSheet
document.getElementById("deleteSignUpButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#deleteSignUpSheet #termCode").value);
    const section = Number(document.querySelector("#deleteSignUpSheet #section").value);
    const data = await callAPI(`/signup-sheets/${termCode}/${section}`, "DELETE");
    show("deleteSheet", data);
});

// Add Slots
document.getElementById("addSlotsButton").addEventListener("click", async () => {
    const input = document.querySelector("#addSlotsSection #signupSheetId");
    if (!input) {
        alert("Signup Sheet ID input not found");
        return;
    }
    const signupSheetId = Number(input.value);
    if (!signupSheetId) {
        alert("Please enter a valid Signup Sheet ID");
        return;
    }
    const start = document.querySelector("#addSlotsSection #start").value;
    const slotDuration = Number(document.querySelector("#addSlotsSection #slot-duration").value);
    const numSlots = Number(document.querySelector("#addSlotsSection #num-slots").value);
    const maxMembers = Number(document.querySelector("#addSlotsSection #max-members").value);
    if (!start || !slotDuration || !numSlots || !maxMembers) {
        alert('Please fill in all slots details.');
        return;
    }
    const data = await callAPI(`/signup-sheets/${signupSheetId}/slots`, "POST", { start, slotDuration, numSlots, maxMembers });
    if (data.created && data.created.length > 0) {
        alert("Created slot IDs: " + data.created.join(", "));
    } else {
        alert(JSON.stringify(data, null, 2));
    }
});

// List Slots
document.getElementById("listSlotsButton").addEventListener("click", async () => {
    const input = document.querySelector("#listSlotsSection #signupSheetId");
    if (!input) {
        alert("Signup Sheet ID input not found");
        return;
    }
    const signupSheetId = Number(input.value);
    if (!signupSheetId) {
        alert("Please enter a valid Signup Sheet ID");
        return;
    }
    const data = await callAPI(`/signup-sheets/${signupSheetId}/slots`);
    if (!data || data.length === 0) {
        alert("No slots found for this Signup Sheet ID.");
        return;
    }
    let formatted = data.map((slot) =>
        `Slot ID: ${slot.slotID}\nStart: ${slot.start}\nDuration: ${slot.slotDuration} mins\nMax members: ${slot.maxMembers}`
    ).join("\n\n");
    alert(`Slots for Signup Sheet ${signupSheetId}:\n\n${formatted}`);
    show("slotsList", data);
});

// Delete Slot
document.getElementById("deleteSlotsButton").addEventListener("click", async () => {
    const slotId = Number(document.querySelector("#deleteSlotSection #slotId").value);
    if (!slotId) {
        alert("Please enter a valid Slot ID");
        return;
    }
    const data = await callAPI(`/slots/${slotId}`, "DELETE");
    show("deleteSlotResult", data);
});

// Modify Slot
document.getElementById("modifySlotButton").addEventListener("click", async () => {
    const slotId = Number(document.querySelector("#modifySlotSection #slotId").value);
    const start = document.querySelector("#modifySlotSection #start").value;
    const slotDuration = Number(document.querySelector("#modifySlotSection #slot-duration").value);
    const maxMembers = Number(document.querySelector("#modifySlotSection #max-members").value);
    if (!slotId || !start || !slotDuration || !maxMembers) {
        alert('Please fill all slot modification fields.');
        return;
    }
    const data = await callAPI(`/slots/${slotId}`, "PATCH", { start, slotDuration, maxMembers });
    show("modifySlotResult", data);
});

// Sign Up For Slot
document.getElementById("signUpButton").addEventListener("click", async () => {
    const signupSheetId = Number(document.querySelector("#signUpForSlotSection #signupSheetId").value);
    const slotId = Number(document.querySelector("#signUpForSlotSection #slotId").value);
    const memberId = sanitizeInput(document.querySelector("#signUpForSlotSection #memberId").value);
    if (!signupSheetId || !slotId || !memberId) {
        alert('Please fill all signup fields.');
        return;
    }
    const data = await callAPI("/signup", "POST", { signupSheetID: signupSheetId, slotID: slotId, memberID: memberId });
    show("signupResult", data);
});

// Delete Signup for Slot
document.getElementById("deleteSignUpButton2").addEventListener("click", async () => {
    const signupSheetId = Number(document.querySelector("#deleteSignUpSection #signupSheetID").value);
    const memberId = sanitizeInput(document.querySelector("#deleteSignUpSection #memberID").value);
    if (!signupSheetId || !memberId) {
        alert('Please fill all fields.');
        return;
    }
    const data = await callAPI("/signup", "DELETE", { signupSheetID: signupSheetId, memberID: memberId });
    show("deleteSignupResult", data);
});

// List Members for Slot
document.getElementById("listMembersForSlotButton").addEventListener("click", async () => {
    const slotId = Number(document.querySelector("#listMembersForSlotSection #slotId").value);
    if (!slotId) {
        alert("Please enter a valid Slot ID");
        return;
    }
    const data = await callAPI(`/slots/${slotId}/members`);
    show("membersForSlot", data);
});

// Submit Grade
document.getElementById("submitGradeButton").addEventListener("click", async () => {
    const memberId = sanitizeInput(document.querySelector("#gradeMemberSection #memberId").value);
    const signupSheetId = Number(document.querySelector("#gradeMemberSection #signupSheetId").value);
    const grade = Number(document.querySelector("#gradeMemberSection #grade").value);
    const comment = sanitizeInput(document.querySelector("#gradeMemberSection #comment").value);
    if (!memberId || !signupSheetId) {
        alert('Please fill required fields.');
        return;
    }
    const data = await callAPI("/grades", "POST", { memberID: memberId, signupSheetID: signupSheetId, grade, comment });
    show("gradeResult", data);
});
