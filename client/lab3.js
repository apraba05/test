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

    