const apiBase = "/api";

function sanitizeInput(input) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(input));
    return div.textContent;
}

function parseIDs(rawInput) {
    return (rawInput || "").split(/[^A-Za-z0-9_-]+/g).map(s => s.trim()).filter(Boolean);
}

function toISOLocal(datetimeLocalValue) {
    // "2025-10-25T13:45" -> "2025-10-25T13:45:00"
    if (!datetimeLocalValue) return "";
    return datetimeLocalValue.length === 16 ? (datetimeLocalValue + ":00") : datetimeLocalValue;
  }
  
  async function slotsWithCounts(signupSheetId) {
    const resp = await callAPI(`/signup-sheets/${signupSheetId}/slots`);
    const slots = resp?.data ?? resp ?? [];
    // fetch members per slot (reuses your GET /api/slots/:slotID/members)
    const withCounts = await Promise.all(slots.map(async s => {
      const m = await callAPI(`/slots/${s.slotID}/members`);
      const members = m?.data ?? m ?? [];
      return { ...s, _members: members, _count: members.length };
    }));
    return withCounts;
  }
  
  function renderSlotsGrid(hostId, slots, signupSheetId) {
    const host = document.getElementById(hostId);
    if (!host) return;
  
    let out = host.querySelector(".output");
    if (!out) {
      out = document.createElement("div");
      out.className = "output";
      host.appendChild(out);
    }
    out.textContent = ""; // clear
  
    const grid = document.createElement("div");
    grid.className = "slots-grid";
    out.appendChild(grid);
  
    slots.forEach(slot => {
      const count = Number(slot._count || 0);
      const cap = Number(slot.maxMembers || 0);
      const hasRoom = count < cap;
  
      const card = document.createElement("div");
      card.className = "slot-card";
  
      // === HEAD ===
      const head = document.createElement("div");
      head.className = "slot-head";
  
      const headLeft = document.createElement("div");
  
      const timeDiv = document.createElement("div");
      timeDiv.className = "slot-time";
      timeDiv.textContent = new Date(slot.start).toLocaleString();
  
      const capDiv = document.createElement("div");
      capDiv.className = "slot-cap";
      const capText = document.createTextNode(`Duration: ${slot.slotDuration} min • ${count}/${cap} signed`);
      capDiv.appendChild(capText);
  
      const badge = document.createElement("span");
      badge.className = "slot-badge " + (hasRoom ? "ok" : "full");
      capDiv.appendChild(badge);
  
      headLeft.appendChild(timeDiv);
      headLeft.appendChild(capDiv);
  
      const chevron = document.createElement("div");
      chevron.textContent = "▼";
  
      head.appendChild(headLeft);
      head.appendChild(chevron);
  
      // === BODY ===
      const body = document.createElement("div");
      body.className = "slot-body";
  
      const idRow = document.createElement("div");
      const idStrong = document.createElement("strong");
      idStrong.textContent = "Slot ID:";
      const idText = document.createTextNode(" " + String(slot.slotID));
      idRow.appendChild(idStrong);
      idRow.appendChild(idText);
  
      const actions = document.createElement("div");
      actions.className = "slot-actions";
  
      const btnSignup = document.createElement("button");
      btnSignup.type = "button";
      btnSignup.dataset.act = "signup";
      btnSignup.textContent = "Sign Up";
  
      const btnMembers = document.createElement("button");
      btnMembers.type = "button";
      btnMembers.dataset.act = "members";
      btnMembers.textContent = "List Members";
  
      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.dataset.act = "delete";
      btnDelete.textContent = "Delete Slot";
  
      const btnRemoveSelf = document.createElement("button");
      btnRemoveSelf.type = "button";
      btnRemoveSelf.dataset.act = "remove-self";
      btnRemoveSelf.textContent = "Remove Myself";
  
      actions.appendChild(btnSignup);
      actions.appendChild(btnMembers);
      actions.appendChild(btnDelete);
      actions.appendChild(btnRemoveSelf);
  
      body.appendChild(idRow);
      body.appendChild(actions);
  
      // === TOGGLE ===
      head.addEventListener("click", () => {
        body.classList.toggle("open");
        chevron.textContent = body.classList.contains("open") ? "▲" : "▼";
      });
  
      // === ACTIONS ===
      body.addEventListener("click", async (e) => {
        const act = e.target && e.target.dataset && e.target.dataset.act;
        if (!act) return;
  
        try {
          if (act === "signup") {
            const memberId = prompt("Enter your Member ID to sign up for this slot:");
            if (!memberId) return;
            // rubric: minimal validation before request
            if (memberId.length !== 8) { alert("Member ID must be 8 characters."); return; }
  
            await callAPI("/signup", "POST", {
              signupSheetID: signupSheetId,
              slotID: slot.slotID,
              memberID: memberId.trim()
            });
            alert("Signed up!");
            const refresh = await slotsWithCounts(signupSheetId);
            renderSlotsGrid(hostId, refresh, signupSheetId);
  
          } else if (act === "members") {
            const m = await callAPI(`/slots/${slot.slotID}/members`);
            const members = m?.data ?? m ?? [];
            if (!members.length) { alert("No one signed up yet."); return; }
            alert(
              members
                .map(x => `${x.memberID} — ${x.firstName || ''} ${x.lastName || ''}`.trim())
                .join("\n")
            );
  
          } else if (act === "delete") {
            if (!confirm("Delete this slot?")) return;
            await callAPI(`/slots/${slot.slotID}`, "DELETE");
            alert("Slot deleted.");
            const refresh = await slotsWithCounts(signupSheetId);
            renderSlotsGrid(hostId, refresh, signupSheetId);
  
          } else if (act === "remove-self") {
            const memberId = prompt("Enter your Member ID to remove yourself from this slot:");
            if (!memberId) return;
            if (memberId.length !== 8) { alert("Member ID must be 8 characters."); return; }
  
            await callAPI(`/slots/${slot.slotID}/signups/${encodeURIComponent(memberId.trim())}`, "DELETE");
            alert("You have been removed from this slot.");
            const refresh = await slotsWithCounts(signupSheetId);
            renderSlotsGrid(hostId, refresh, signupSheetId);
          }
        } catch (err) {
          alert(err?.message || "Request failed");
        }
      });
  
      card.appendChild(head);
      card.appendChild(body);
      grid.appendChild(card);
    });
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
    const rawIDs = document.querySelector("#deleteMembers #memberIDs").value;
    const memberIDs = parseIDs(rawIDs);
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
    const root = document.getElementById("addSlotsSection");
    const signupSheetId = Number(root.querySelector("#signupSheetId").value);
    const startRaw = root.querySelector("#slotTime").value || "";
    const slotDuration = Number(root.querySelector("#slot-duration")?.value || 0);
    const numSlots = Number(root.querySelector("#num-slots")?.value || 0);
    const maxMembers = Number(root.querySelector("#max-members")?.value || 0);

    if (!signupSheetId || !startRaw || !slotDuration || !numSlots || !maxMembers) {
        alert('Please fill all slot creation fields.');
        return;
    }

    const payload = {
        start: toISOLocal(startRaw), slotDuration, numSlots, maxMembers 
    };

    const resp = await callAPI(`/signup-sheets/${signupSheetId}/slots`, "POST", payload);
    show("addSlotsResult", resp);
    const slots = await slotsWithCounts(signupSheetId);
    renderSlotsGrid("slotsList", slots, signupSheetId);
});

// List Slots
document.getElementById("listSlotsButton").addEventListener("click", async () => {
    const input = document.querySelector("#listSlotsSection #signupSheetId");
    const signupSheetId = Number(input?.value || 0);
    if (!signupSheetId) {
        alert("Please enter a valid Signup Sheet ID");
        return;
    }
    const slots = await slotsWithCounts(signupSheetId);
    if (!Array.isArray(slots) || slots.length === 0) {
        alert("No slots found for this Signup Sheet ID.");
        renderSlotsGrid("slotsList", [], signupSheetId);
        return;
    }
    renderSlotsGrid("slotsList", slots, signupSheetId);
});

// Delete Slot
document.getElementById("deleteSlotButton").addEventListener("click", async () => {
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
