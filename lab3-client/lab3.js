const apiBase = "/api";

function sanitizeInput(input) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(input));
    return div.textContent;
}

// Tolerant extractor: supports Array, {items:[...]}, {courses:[...]}, {0:{},1:{},...}
function __extractList(server, key, predicate) {
    if (!server) return [];
    if (Array.isArray(server)) return server;
    if (Array.isArray(server[key])) return server[key];
    if (Array.isArray(server.items)) return server.items;
    if (Array.isArray(server.data)) return server.data;   // ← add this
    if (server && typeof server === "object") {
      const vals = Object.values(server);
      if (vals.length && vals.every(v => typeof v === "object")) {
        return predicate ? vals.filter(predicate) : vals;
      }
    }
    return [];
  }
  
  
// -------- Friendly Alerts --------
function buildFriendlyMessage(action, inputs = {}, server = {}) {
    // Normalize/pretty print a few common fields if present
    const prettyDate = (d) => {
      try { return new Date(d).toLocaleString(); } catch { return d; }
    };
    const grab = (arrOrObj, key) =>
        Array.isArray(server) ? server : (server[key] || server.items || []);
  
    switch (action) { 
        // ---------- LIST COURSES ----------
        case "course:list": {
            let list = [];
          
            // 1️⃣ Accept array, or object with .courses
            if (Array.isArray(server)) list = server;
            else if (Array.isArray(server.courses)) list = server.courses;
          
            // 2️⃣ If API wraps under { data: [...] }, handle it BEFORE generic object fallback
            else if (Array.isArray(server.data)) list = server.data;
          
            // 3️⃣ Fallback for "spread array" objects like {0:{},1:{},...}
            else if (server && typeof server === "object") {
              const vals = Object.values(server);
              if (vals.length && vals.every(v => v && typeof v === "object")) {
                list = vals.filter(v => v.courseName || v.termCode || v.section);
              }
            }
          
            if (!list.length) return "📚 No courses found.";
            const lines = list.map(
              (c) => `• Term Code: ${c.termCode ?? "—"} | Course Name: ${c.courseName ?? "—"} | Section: ${c.section ?? "—"}`
            );
            return `📚 Courses (${list.length})\n${lines.join("\n")}`;
          }
          
          
      // ---------- LIST SIGN-UP SHEETS ----------
      case "sheet:list": {
        let list = __extractList(server, "signupSheets", v =>
          ("assignmentName" in (v || {})) || ("signupSheetID" in (v || {})) || ("id" in (v || {}))
        );
        if (!list.length) {
          // fallback if API uses "sheets" instead of "signupSheets"
          list = __extractList(server, "sheets", v =>
            ("assignmentName" in (v || {})) || ("signupSheetID" in (v || {})) || ("id" in (v || {}))
          );
        }
      
        if (!list.length) return "🗓️ No sign-up sheets found.";
      
        const pretty = (d) => {
          if (!d) return "—";
          const dt = new Date(d);
          return isNaN(dt) ? String(d) : dt.toLocaleString();
        };
      
        const lines = list.map(s =>
          `• Term Code: ${s.termCode ?? "—"} | Section: ${s.section ?? "—"} | Assignment: ${s.assignmentName ?? "—"} | Sheet ID: ${s.id ?? s.signupSheetID ?? "—"}${(s.notBefore || s.notAfter) ? ` | Window: ${pretty(s.notBefore)} → ${pretty(s.notAfter)}` : ""}`
        );
      
        return `🗓️ Sign-Up Sheets (${list.length})\n` + lines.join("\n");
      }
      
  
      // ---------- LIST MEMBERS ----------
      case "member:list": {
        let list = [];
      
        // 1️⃣ Direct array or nested under "members"
        if (Array.isArray(server)) list = server;
        else if (Array.isArray(server.members)) list = server.members;
        // 2️⃣ Handle { data: [...] } structure
        else if (Array.isArray(server.data)) list = server.data;
        // 3️⃣ Fallback for spread-object shape {0:{},1:{},...}
        else if (server && typeof server === "object") {
          const vals = Object.values(server);
          if (vals.length && vals.every(v => v && typeof v === "object")) {
            list = vals.filter(v => v.memberID || v.firstName || v.lastName);
          }
        }
      
        if (!list.length)
          return `👥 No members found${
            inputs.section ? ` for ${inputs.termCode}/${inputs.section}` : ""
          }.`;
      
        const lines = list.map(
          (m) =>
            `• ID: ${m.memberID ?? "—"} | Name: ${m.firstName ?? ""} ${m.lastName ?? ""} | Role: ${
              m.role ?? "—"
            } | Section: ${m.section ?? inputs.section ?? "—"}`
        );
      
        return `👥 Members (${list.length})\n${lines.join("\n")}`;
      }
      
  
        
      // COURSES
      case "course:create":
        return `📚 Course created!
  • Term: ${inputs.termCode}
  • Course: ${inputs.courseName}
  • Section: ${inputs.section ?? "—"}`;
  
      // MEMBERS
      case "member:create":
        return `👤 Member added!
  • ID: ${inputs.memberID}
  • Name: ${inputs.firstName} ${inputs.lastName}
  • Role: ${inputs.role}
  • Term/Section: ${inputs.termCode}/${inputs.section}`;
  
      case "member:delete":
        return `🧹 Members removed:
  • Term/Section: ${inputs.termCode}/${inputs.section}
  • IDs: ${inputs.memberIDs}`;
  
      // SIGN-UP SHEETS
      case "sheet:create":
        return `🗓️ Sign-up sheet created!
  • Assignment: ${inputs.assignmentName}
  • Term/Section: ${inputs.termCode}/${inputs.section}
  • Window: ${prettyDate(inputs.notBefore)} → ${prettyDate(inputs.notAfter)}`;

    case "sheet:list": {
    let list = [];
  
    // 1) direct array or named array
    if (Array.isArray(server)) list = server;
    else if (Array.isArray(server.signupSheets)) list = server.signupSheets;
    // 2) common wrapper { data: [...] }
    else if (Array.isArray(server.data)) list = server.data;
    // 3) fallback for spread-object {0:{},1:{},...}
    else if (server && typeof server === "object") {
      const vals = Object.values(server);
      if (vals.length && vals.every(v => v && typeof v === "object")) {
        // accept rows that look like sign-up sheets (by key presence)
        list = vals.filter(v => ("assignmentName" in v) || ("signupSheetID" in v) || ("id" in v));
      }
    }
  
    if (!list.length) return "🗓️ No sign-up sheets found.";
  
    const pretty = (d) => {
      if (!d) return "—";
      const dt = new Date(d);
      return isNaN(dt) ? String(d) : dt.toLocaleString();
    };
  
    const lines = list.map(s => {
      const id = s.id ?? s.signupSheetID ?? "—";
      const windowStr = (s.notBefore || s.notAfter)
        ? ` | Window: ${pretty(s.notBefore)} → ${pretty(s.notAfter)}`
        : "";
      return `• Term Code: ${s.termCode ?? "—"} | Section: ${s.section ?? "—"} | Assignment: ${s.assignmentName ?? "—"} | Sheet ID: ${id}${windowStr}`;
    });
  
    return `🗓️ Sign-Up Sheets (${list.length})\n${lines.join("\n")}`;
  }
  
  
      case "sheet:delete":
        return `🗑️ Sign-up sheet deleted for Term ${inputs.termCode}, Section ${inputs.section}.`;
  
      // SLOTS
      case "slot:add":
        return `⏰ Slots added!
  • Sheet ID: ${inputs.signupSheetId}
  • Start: ${inputs.slotTime}
  • Duration: ${inputs.slotDuration} min
  • Count: ${inputs.numSlots}
  • Max/Members/Slot: ${inputs.maxMembers}`;
  
      case "slot:modify":
        return `✏️ Slot updated!
  • Slot ID: ${inputs.slotId}
  • New Start: ${inputs.start ? prettyDate(inputs.start) : "—"}
  • New Duration: ${inputs.slotDuration ?? "—"} min
  • New Max Members: ${inputs.maxMembers ?? "—"}`;
  
      // GRADES
      case "grade:upsert": {
        const prior = server?.originalGrade;
        const changed = typeof prior === "number" && prior !== inputs.grade;
        return `🎓 Grade ${changed ? "updated" : "recorded"}!
  • Member ID: ${inputs.memberID}
  • Sheet ID: ${inputs.signupSheetID}
  • Grade: ${inputs.grade}${changed ? ` (was ${prior})` : ""}
  • Comment: ${inputs.comment ? `"${inputs.comment}"` : "—"}`;
      }

      case "grade:view": {
        const list = server?.data ?? server ?? [];
        if (!Array.isArray(list) || list.length === 0) {
            return `📄 No grades found.`;
        }
    
        let out = `🎓 Grades\n`;
        list.forEach(g => {
            out += `• Sheet ID: ${g.signupSheetID}\n  Grade: ${g.grade}\n`;
            if (Array.isArray(g.comments) && g.comments.length > 0) {
                out += `  Comments:\n`;
                g.comments.forEach(c => {
                    out += `    - ${c.text} (${c.ts})\n`;
                });
            }
            out += `\n`;
        });
    
        return out;
    }
      default:
        return `✅ Done!`;
    }
  }
  
  function friendlyAlertFromResponse(action, inputs, res) {
    if (!res) { alert("⚠️ No response from server. Please try again."); return; }
    if (res.error) { alert(`❌ ${res.error}`); return; }
    alert(buildFriendlyMessage(action, inputs, res));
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
  
    // ensure a stable container that doesn't replace buttons
    let out = host.querySelector(".output");
    if (!out) {
      out = document.createElement("div");
      out.className = "output";
      host.appendChild(out);
    }
    out.textContent = ""; // clear safely
  
    const grid = document.createElement("div");
    grid.className = "slots-grid";
  
    slots.forEach((slot) => {
      const capStr = `${slot._count || 0}/${slot.maxMembers}`;
      const hasRoom = (slot._count || 0) < Number(slot.maxMembers || 0);
  
      const card = document.createElement("div");
      card.className = "slot-card";
  
      // --- Head section ---
      const head = document.createElement("div");
      head.className = "slot-head";
  
      const headLeft = document.createElement("div");
  
      const timeDiv = document.createElement("div");
      timeDiv.className = "slot-time";
      timeDiv.appendChild(
        document.createTextNode(new Date(slot.start).toLocaleString())
      );
  
      const capDiv = document.createElement("div");
      capDiv.className = "slot-cap";
      capDiv.appendChild(
        document.createTextNode(
          `Duration: ${Number(slot.slotDuration)} min • ${capStr} signed `
        )
      );
      const badge = document.createElement("span");
      badge.className = `slot-badge ${hasRoom ? "ok" : "full"}`;
      capDiv.appendChild(badge);
  
      headLeft.appendChild(timeDiv);
      headLeft.appendChild(capDiv);
  
      const headRight = document.createElement("div");
      headRight.textContent = "▼";
  
      head.appendChild(headLeft);
      head.appendChild(headRight);
  
      // --- Body section ---
      const body = document.createElement("div");
      body.className = "slot-body";
  
      const idRow = document.createElement("div");
      const idStrong = document.createElement("strong");
      idStrong.textContent = "Slot ID:";
      idRow.appendChild(idStrong);
      idRow.appendChild(document.createTextNode(" " + String(slot.slotID)));
      body.appendChild(idRow);
  
      const actions = document.createElement("div");
      actions.className = "slot-actions";
      const actionsList = [
        ["Sign Up", "signup"],
        ["List Members", "members"],
        ["Delete Slot", "delete"],
        ["Remove Member", "remove-self"],
      ];
  
      actionsList.forEach(([label, act]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.act = act;
        btn.textContent = label;
        actions.appendChild(btn);
      });
  
      body.appendChild(actions);
  
      // --- Toggle and click handling ---
      head.addEventListener("click", () => {
        body.classList.toggle("open");
        headRight.textContent = body.classList.contains("open") ? "▲" : "▼";
      });
  
      body.addEventListener("click", async (e) => {
        const act = e.target?.dataset?.act;
        if (!act) return;
  
        if (act === "signup") {
          const memberId = prompt("Enter your Member ID to sign up for this slot:");
          if (!memberId) return;
          const resp = await callAPI("/signup", "POST", {
            signupSheetID: signupSheetId,
            slotID: slot.slotID,
            memberID: memberId,
          });
          alert(resp.ok ? "Signed up!" : resp.error || "Signup failed");
          const refresh = await slotsWithCounts(signupSheetId);
          renderSlotsGrid(hostId, refresh, signupSheetId);
        } else if (act === "members") {
          const m = await callAPI(`/slots/${slot.slotID}/members`);
          const members = m?.data ?? m ?? [];
          if (!members.length) {
            alert("No one signed up yet.");
            return;
          }
          alert(
            members
              .map(
                (x) =>
                  `${x.memberID} — ${x.firstName || ""} ${x.lastName || ""}`.trim()
              )
              .join("\n")
          );
        } else if (act === "delete") {
          if (!confirm("Delete this slot?")) return;
          const d = await callAPI(`/slots/${slot.slotID}`, "DELETE");
          alert(d.ok ? "Slot deleted." : d.error || "Delete failed");
          const refresh = await slotsWithCounts(signupSheetId);
          renderSlotsGrid(hostId, refresh, signupSheetId);
        } else if (act === "remove-self") {
          const memberId = prompt("Enter your Member ID to remove:");
          if (!memberId) return;
          await callAPI(
            `/slots/${slot.slotID}/signups/${encodeURIComponent(memberId)}`,
            "DELETE"
          );
          alert("Member has been removed!");
          const refresh = await slotsWithCounts(signupSheetId);
          renderSlotsGrid(hostId, refresh, signupSheetId);
        }
      });
  
      // --- Append ---
      card.appendChild(head);
      card.appendChild(body);
      grid.appendChild(card);
    });
  
    out.appendChild(grid);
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
    friendlyAlertFromResponse("course:create", { termCode, section, courseName }, data);
});

// List Courses
document.getElementById("listCoursesBtn").addEventListener("click", async () => {
    const data = await callAPI("/courses");
    // pass the data AS-IS; buildFriendlyMessage already handles arrays or objects
    friendlyAlertFromResponse("course:list", {}, data);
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
    friendlyAlertFromResponse("member:create", { termCode, section, memberID, firstName, lastName, role }, data);
});

// Find Members
document.getElementById("findMemberButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#findMembers #termCode").value);
    const section = Number(document.querySelector("#findMembers #section").value);
    const data = await callAPI(`/courses/${termCode}/${section}`);
    friendlyAlertFromResponse("member:list", { termCode, section }, data);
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
    friendlyAlertFromResponse("member:delete", { termCode, section, memberIDs }, data);
    // show("deleteMemberDiv", data);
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
    friendlyAlertFromResponse("sheet:create", { termCode, section, assignmentName, notBefore, notAfter }, data);
    // show("signUpSheet", data);
});

// List SignUpSheets
document.getElementById("listSignUpButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#listSignUpSheets #termCode").value);
    const section = Number(document.querySelector("#listSignUpSheets #section").value);
    const data = await callAPI(`/signup-sheets/${termCode}/${section}`);
    friendlyAlertFromResponse("sheet:list", { termCode, section }, data);
    // show("allSignUpSheets", data);
});

// Delete SignUpSheet
document.getElementById("deleteSignUpButton").addEventListener("click", async () => {
    const termCode = Number(document.querySelector("#deleteSignUpSheet #termCode").value);
    const section = Number(document.querySelector("#deleteSignUpSheet #section").value);
    const data = await callAPI(`/signup-sheets/${termCode}/${section}`, "DELETE");
    friendlyAlertFromResponse("sheet:delete", { termCode, section }, data);
    // show("deleteSheet", data);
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
    friendlyAlertFromResponse("slot:add", { signupSheetId, slotTime: payload.start, slotDuration, numSlots, maxMembers }, resp);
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

// Modify Slot
document.getElementById("modifySlotButton").addEventListener("click", async () => {
    const slotId = Number(document.querySelector("#modifySlotSection #slotId").value);
    const startField = document.querySelector("#modifySlotSection #start").value.trim();
    const start = startField ? new Date(startField).toISOString() : null;
    const slotDuration = Number(document.querySelector("#modifySlotSection #slot-duration").value);
    const maxMembers = Number(document.querySelector("#modifySlotSection #max-members").value);
  
    if (!slotId || !start || !slotDuration || !maxMembers) {
        alert('Please fill all slot modification fields.');
        return;
    }
  
    const data = await callAPI(`/slots/${slotId}`, "PATCH", { start, slotDuration, maxMembers });
    friendlyAlertFromResponse("slot:modify", { slotId, start, slotDuration, maxMembers }, data);
  });
  
document.querySelector("#gradeMemberSection #submitGradeButton").addEventListener("click", async () => {
    console.log("Submit Grade clicked ✅");
  
    const memberID = document.querySelector("#gradeMemberSection #memberId").value.trim();
    const signupSheetID = Number(document.querySelector("#gradeMemberSection #signupSheetId").value);
    const grade = Number(document.querySelector("#gradeMemberSection #grade").value);
    const comment = document.querySelector("#gradeMemberSection #comment").value.trim();
  
    if (!memberID || !signupSheetID || isNaN(grade)) {
      alert("Please fill all required fields correctly.");
      return;
    }
  
    const body = { memberID, signupSheetID, grade, comment };
    console.log("Sending:", body);
  
    const data = await callAPI(`/grades`, "POST", body);
    friendlyAlertFromResponse("grade:upsert", body, data);
});

document.getElementById("viewGradesButton").addEventListener("click", async () => {
  const memberID = document.getElementById("viewMemberId").value.trim();
  const output = document.getElementById("viewGradesResult");

  if (!memberID) {
      alert("Please enter a Member ID.");
      return;
  }

  const res = await callAPI(`/grades?memberID=${encodeURIComponent(memberID)}`);

  // Match the friendly popup style for consistency
  if (!res || res.error) {
      friendlyAlertFromResponse("grade:view", { memberID }, res);
      return;
  }

  const list = res.data ?? res;

  if (!Array.isArray(list) || list.length === 0) {
      friendlyAlertFromResponse("grade:view", { memberID }, { error: "No grades found." });
      return;
  }

  // Build user-friendly display message
  let msg = `🎓 Grades for Member ${memberID}\n\n`;

  list.forEach(g => {
      msg += `• Sheet ID: ${g.signupSheetID}\n  Grade: ${g.grade}\n`;

      if (Array.isArray(g.comments) && g.comments.length > 0) {
          msg += `  Comments:\n`;
          g.comments.forEach(c => {
              msg += `    - ${c.text} (${c.ts})\n`;
          });
      }

      msg += "\n";
  });

  // Render using your existing modal popup system
  friendlyAlertFromResponse("grade:view", { memberID }, list);
});
  
