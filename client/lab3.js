const apiBase = "/api";

function sanitizeInput(input) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(input));
    return div.textContent;
}

function show(id,data){
    const element = document.getElementById(id);
    if(!element) return;

    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }

    const pre = document.createElement('pre');
    pre.appendChild(document.createTextNode(JSON.stringify(data, null, 2)));
    element.appendChild(pre);
}

async function callAPI (url, method = "GET", body = null){
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if(body) opts.body = JSON.stringify(body);

    try {
        const respone = await fetch(apiBase + url, opts);
        return await respone.json();
    }
    catch (err) {
        return { error: err.message };
    }
}

document.getElementById("courseForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const termCode = Number(document.querySelector("#courseForm #termCode").value);
        const section = Number (document.querySelector("#courseForm #section").value || 1);
        const courseName = sanitizeInput(document.querySelector("#courseForm #courseName").value);
        const data = await callAPI("/courses", "POST", { termCode, section, courseName });
        show("courseList", data);
    });

document.querySelectory("#listCourses button")?.addEventListener("click", async () => {
        const data = await callAPI("/courses");
        show("courseList", data.data || data);
    });

document.getElementById("memberForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const termCode = Number(document.querySelector("#memberForm #termCode").value);
        const memberID = sanitizeInput(document.querySelector("#memberID").value);
        const firstName = sanitizeInput(document.querySelector("#firstName").value);
        const lastName = sanitizeInput(document.querySelector("#lastName").value);
        const role = sanitizeInput(document.querySelector("#role").value);
        const members = [{memberID, firstName, lastName, role}];
        const data = await callAPI(`/courses/${termCode}/1/members`, "POST", { members });
        show("member-section", data);
    });

document.getElementById("findMemberButton").addEventListener("click", async () => {
        const termCode = Number(document.querySelector("#findMembers #termCode").value);
        const section = Number (document.querySelector("#findMembers #section").value);
        const data = await callAPI(`/courses/${termCode}/${section}`);
        show("findMembers",data);
    });

document.getElementById("deleteMemberButton").addEventListener("click", async () => {
        const termCode = Number(document.querySelector("#deleteMembers #termCode").value);
        const section = Number (document.querySelector("#deleteMembers #section").value);
        const memberIDs = sanitizeInput(document.querySelector("#deleteMembers #memberID").value).split(",").map((s) => s.trim());
        const data = await callAPI(`/courses/${termCode}/${section}/members`, "DELETE", { memberIDs });
        show("deleteMembers",data);
    });

document.getElementById("generateSignUpButton").addEventListener("click", async () => {
        const termCode = Number(document.querySelector("#signUpSection #termCode").value);
        const section = Number (document.querySelector("#signUpSectiom #section").value);
        const assignmentName = sanitizeInput(document.querySelector("#assignmentName").value);
        const notBefore = document.querySelector("#notBefore").value;
        const notAfter = document.querySelector("#notAfter").value;
        const data = await callAPI("/signup-sheets","POST", { termCode, section, assignmentName, notBefore, notAfter });
        show("signUpSheet",data);
    });

document.getElementById("listSignUpButton").addEventListener("click", async () => {
        const termCode = Number(document.querySelector("#listSignUpSection #termCode").value);
        const section = Number (document.querySelector("#listSignUpSection #section").value);
        const data = await callAPI(`/signup-sheets/${termCode}/${section}`);
        show("allSignUpSheets",data);
    });

document.getElementById("deleteSignUpButton").addEventListener("click", async () => {
        const termCode = Number(document.querySelector("#deleteSignUpSection #termCode").value);
        const section = Number (document.querySelector("#deleteSignUpSection #section").value);
        const data = await callAPI(`/signup-sheets/${termCode}/${section}`,"DELETE");
        show("deleteSignUpSheet",data);
    });

document.getElementById("addSlotsButton").addEventListener("click", async () => {
        const signupSheetID = Number(document.querySelector("#addSlotsSection #signupSheetId").value);
        const start = document.querySelector("#addSlotsSection #start").value;
        const slotDuration = Number(document.querySelector("#addSlotsSection #slot-duration").value);
        const numSlots = Number(document.querySelector("#addSlotsSection #num-slots").value);
        const maxMembers = Number(document.querySelector("#addSlotsSection #max-members").value);
        const data = await callAPI(`/signup-sheets/${signupSheetID}/slots`, "POST", { start, slotDuration, numSlots, maxMembers });
        show("addSlotsResult",data);
    });

document.getElementById("listSlotsButton").addEventListener("click", async () => {
        const signupSheetID = Number(document.querySelector("#listSlotsSection #signupSheetId").value);
        const data = await callAPI(`/signup-sheets/${signupSheetID}/slots`);
        show("slotsList",data);
    });

document.getElementById("deleteSlotsButton").addEventListener("click", async () => {
        const slotID = Number(document.querySelector("#deleteSlotSection #slotId").value);
        const data = await callAPI(`/slots/${slotID}`, "DELETE");
        show("deleteSlotResult",data);
});


document.getElementById("modifySlotButton").addEventListener("click", async () => {
        const slotID = Number(document.querySelector("#modifySlotSection #slotId").value);
        const start = document.querySelector("#modifySlotSection #start").value;
        const slotDuration = Number(document.querySelector("#addSlotsSection #slot-duration").value);
        const maxMembers = Number(document.querySelector("#modifySlotSection #max-members").value);
        const data = await callAPI(`/slots/${slotID}`, "PATCH", { start, slotDuration, maxMembers });
        show("modifySlotResult",data);
    });

document.getElementById("signUpButton").addEventListener("click", async () => {
    const signupSheetID = Number(document.querySelector("#signUpForSlotSection #signupSheetId").value);
    const slotID = Number(document.querySelector("#signUpForSlotSection #slotId").value);
    const memberID = sanitizeInput(document.querySelector("#signUpForSlotSection #memberID").value);
    const data = await callAPI("/signup", "POST", { signupSheetID, slotID, memberID });
    show("signupResult",data);
});

document.getElementById("deleteSignUpButton2").addEventListener("click", async () => {
    const signupSheetID = Number(document.querySelector("#signUpForSlotSection #signupSheetId").value);
    const memberID = sanitizeInput(document.querySelector("#signUpForSlotSection #memberID").value);
    const data = await callAPI("/signup", "DELETE", { signupSheetID, memberID });
    show("deleteSignupResult",data);
});

document.getElementById("listMembersForSlotButton").addEventListener("click", async () => {
    const slotID = Number(document.querySelector("#listMembersForSlotSection #slotId").value);
    const data = await callAPI(`/slots/${slotID}/members`);
    show("membersForSlot",data);
});

document.getElementById("submitGradeButton").addEventListener("click", async () => {
    const memberID = sanitizeInput(document.querySelector("#gradeMemberSection #memberID").value);
    const signupSheetID = Number(document.querySelector("#gradeMemberSection #signupSheetId").value);
    const grade = Number(document.querySelector("#gradeMemberSection #grade").value);
    const comment = sanitizeInput(document.querySelector("#gradeMemberSection #comment").value);
    const data = await callAPI("/grades", "POST", { memberID, signupSheetID, grade, comment });
    show("gradeResult",data);
});


