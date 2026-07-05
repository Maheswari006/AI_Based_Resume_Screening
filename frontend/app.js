const state = {
  token: localStorage.getItem("ars_token") || "",
  user: JSON.parse(localStorage.getItem("ars_user") || "null"),
  allJobs: [],
  jobs: [],
  applications: [],
  recruiterApplications: [],
  activeSection: "dashboard",
  searchQuery: ""
};

const API_BASE = window.location.protocol.startsWith("http")
  ? window.location.origin
  : "http://127.0.0.1:5000";

const els = {
  sessionText: document.querySelector("#sessionText"),
  logoutBtn: document.querySelector("#logoutBtn"),
  authView: document.querySelector("#authView"),
  appView: document.querySelector("#appView"),
  loginForm: document.querySelector("#loginForm"),
  registerForm: document.querySelector("#registerForm"),
  authTabs: document.querySelectorAll(".auth-tab"),
  jobForm: document.querySelector("#jobForm"),
  jobsList: document.querySelector("#jobsList"),
  reviewList: document.querySelector("#reviewList"),
  resumeForm: document.querySelector("#resumeForm"),
  resumeDetails: document.querySelector("#resumeDetails"),
  applicationsList: document.querySelector("#applicationsList"),
  refreshJobsBtn: document.querySelector("#refreshJobsBtn"),
  refreshApplicationsBtn: document.querySelector("#refreshApplicationsBtn"),
  metricJobsSidebar: document.querySelector("#metricJobsSidebar"),
  metricApplicationsSidebar: document.querySelector("#metricApplicationsSidebar"),
  dashboardApplications: document.querySelector("#dashboardApplications"),
  dashboardCandidates: document.querySelector("#dashboardCandidates"),
  dashboardPanels: document.querySelector(".dashboard-panels"),
  candidatesList: document.querySelector("#candidatesList"),
  analyticsList: document.querySelector("#analyticsList"),
  analyticsJobs: document.querySelector("#analyticsJobs"),
  analyticsApplications: document.querySelector("#analyticsApplications"),
  analyticsTopMatch: document.querySelector("#analyticsTopMatch"),
  analyticsReviewed: document.querySelector("#analyticsReviewed"),
  searchInput: document.querySelector(".search-box input"),
  profileInitials: document.querySelector("#profileInitials"),
  profileName: document.querySelector("#profileName"),
  profileRole: document.querySelector("#profileRole"),
  sidebarLinks: document.querySelectorAll(".sidebar-link"),
  settingsName: document.querySelector("#settingsName"),
  settingsRole: document.querySelector("#settingsRole"),
  settingsUserId: document.querySelector("#settingsUserId"),
  settingsLogoutBtn: document.querySelector("#settingsLogoutBtn"),
  newJobBtn: document.querySelector("#newJobBtn"),
  toast: document.querySelector("#toast")
};

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function showToast(message, isError = false) {
  els.toast.textContent = message;
  els.toast.classList.toggle("danger", isError);
  els.toast.classList.remove("hidden");
  window.setTimeout(() => els.toast.classList.add("hidden"), 3200);
}

async function api(path, options = {}) {
  const headers = options.headers || {};

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(apiUrl(path), { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMessage =
      data.message ||
      data.msg ||
      response.statusText ||
      `Request failed (${response.status})`;

    if (response.status === 401 && path !== "/login") {
      clearSession();
      throw new Error("Session expired. Please log in again.");
    }

    throw new Error(errorMessage);
  }

  return data;
}

function setSession(payload) {
  state.token = payload.token;
  state.user = {
    id: payload.id,
    name: payload.name,
    role: payload.role
  };
  localStorage.setItem("ars_token", state.token);
  localStorage.setItem("ars_user", JSON.stringify(state.user));
  renderSession();
}

function clearSession() {
  state.token = "";
  state.user = null;
  state.allJobs = [];
  state.jobs = [];
  state.applications = [];
  state.recruiterApplications = [];
  state.activeSection = "dashboard";
  state.searchQuery = "";
  if (els.searchInput) {
    els.searchInput.value = "";
  }
  localStorage.removeItem("ars_token");
  localStorage.removeItem("ars_user");
  renderSession();
}

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join("");
}

function formatMatchScore(score) {
  const normalized = Number(score);
  return Number.isFinite(normalized) ? `${normalized}% match` : "No score";
}

function getSearchQuery() {
  return state.searchQuery.trim().toLowerCase();
}

function toSearchText(...values) {
  return values
    .flat()
    .filter((value) => value !== undefined && value !== null)
    .join(" ")
    .toLowerCase();
}

function filterJobs(jobs = []) {
  const query = getSearchQuery();

  if (!query) {
    return jobs;
  }

  return jobs.filter((job) => (
    toSearchText(job.id, job.title, job.description, job.required_skills).includes(query)
  ));
}

function filterApplications(applications = []) {
  const query = getSearchQuery();

  if (!query) {
    return applications;
  }

  return applications.filter((application) => (
    toSearchText(
      application.id,
      application.status,
      application.match_score,
      application.job?.title,
      application.job?.description,
      application.job?.required_skills,
      application.candidate?.name,
      application.candidate?.email
    ).includes(query)
  ));
}

function syncSidebarLabels() {
  const role = state.user?.role;

  els.sidebarLinks.forEach((link) => {
    const text = link.querySelector(".nav-text");

    if (!text || !role) {
      return;
    }

    const roleKey = role === "candidate" ? "roleLabelCandidate" : "roleLabelRecruiter";
    if (link.dataset[roleKey]) {
      text.textContent = link.dataset[roleKey];
    }
  });
}

function switchSection(name) {
  const target = document.querySelector(`#${name}Section`) ? name : "dashboard";
  state.activeSection = target;

  els.sidebarLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.section === target);
  });

  document.querySelectorAll(".content-section").forEach((section) => {
    section.classList.toggle("hidden", section.id !== `${target}Section`);
  });
}

function renderSettings() {
  els.settingsName.textContent = state.user?.name || "-";
  els.settingsRole.textContent = state.user?.role || "-";
  els.settingsUserId.textContent = state.user?.id ?? "-";
}

function updateDashboardLayout() {
  if (!els.dashboardPanels) {
    return;
  }

  els.dashboardPanels.classList.toggle("single-panel", state.user?.role === "candidate");
}

function renderSession() {
  const loggedIn = Boolean(state.token && state.user);
  els.authView.classList.toggle("hidden", loggedIn);
  els.appView.classList.toggle("hidden", !loggedIn);
  els.logoutBtn.classList.toggle("hidden", !loggedIn);

  if (!loggedIn) {
    els.sessionText.textContent = "Sign in to manage jobs, resumes, and matches.";
    return;
  }

  els.sessionText.textContent = `${state.user.name} signed in as ${state.user.role}.`;
  els.profileInitials.textContent = getInitials(state.user.name);
  els.profileName.textContent = state.user.name;
  els.profileRole.textContent = state.user.role;
  syncSidebarLabels();
  renderSettings();
  updateDashboardLayout();

  document.querySelectorAll(".candidate-only").forEach((el) => {
    el.classList.toggle("hidden", state.user.role !== "candidate");
  });
  document.querySelectorAll(".recruiter-only").forEach((el) => {
    el.classList.toggle("hidden", state.user.role !== "recruiter");
  });

  loadJobs();
  if (state.user.role === "candidate") {
    loadResume();
    loadApplications();
  } else {
    loadRecruiterTopCandidates();
  }

  switchSection(state.activeSection);
}

function switchAuthForm(formName) {
  els.authTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.form === formName);
  });

  els.loginForm.classList.toggle("hidden", formName !== "login");
  els.registerForm.classList.toggle("hidden", formName !== "register");
}

function escapeHtml(value = "") {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function renderJobs(jobs) {
  if (!jobs.length) {
    els.jobsList.innerHTML = `<div class="panel muted">${getSearchQuery() ? "No matching jobs found." : "No jobs posted yet."}</div>`;
    return;
  }

  els.jobsList.innerHTML = jobs.map((job) => {
    const canApply = state.user?.role === "candidate";
    const canReview = state.user?.role === "recruiter" && job.recruiter_id === state.user.id;
    return `
      <article class="card">
        <div class="card-head">
          <div>
            <h3>${escapeHtml(job.title)}</h3>
            <p>${escapeHtml(job.description)}</p>
          </div>
          <span class="pill">Job #${job.id}</span>
        </div>
        <div class="meta">
          ${(job.required_skills || "No skills listed").split(",").map((skill) => `<span class="pill">${escapeHtml(skill.trim())}</span>`).join("")}
        </div>
        <div class="actions">
          ${canApply ? `<button data-apply="${job.id}" type="button">Apply</button>` : ""}
          ${canReview ? `<button class="ghost" data-review="${job.id}" type="button">Review Applicants</button>` : ""}
        </div>
      </article>
    `;
  }).join("");
}

function renderCandidateApplications(applications = []) {
  if (!applications.length) {
    els.applicationsList.innerHTML = `<div class="panel muted">${getSearchQuery() ? "No matching applications found." : "No applications yet."}</div>`;
    els.metricApplicationsSidebar.textContent = "0";
    renderDashboardStats([]);
    return;
  }

  const candidateApplications = applications.map((application) => `
    <article class="card">
      <div class="card-head">
        <div>
          <h3>${escapeHtml(application.job?.title || "Job")}</h3>
          <p>${escapeHtml(application.job?.description || "")}</p>
        </div>
        <span class="score">${formatMatchScore(application.match_score)}</span>
      </div>
      <div class="meta">
        <span class="pill">${escapeHtml(application.status)}</span>
        <span class="pill">Application #${application.id}</span>
      </div>
    </article>
  `).join("");

  els.applicationsList.innerHTML = candidateApplications;
  els.metricApplicationsSidebar.textContent = applications.length;
  renderDashboardStats(applications, filterJobs(state.allJobs).length);
}

function renderTopCandidates(applications = []) {
  if (!els.candidatesList) {
    return;
  }

  const candidateMarkup = [...applications]
    .sort((a, b) => (b.match_score || 0) - (a.match_score || 0))
    .map((application) => `
      <article class="card">
        <div class="card-head">
          <div>
            <h3>${escapeHtml(application.candidate?.name || "Candidate")}</h3>
            <p>${escapeHtml(application.candidate?.email || "")}</p>
          </div>
          <span class="pill">${escapeHtml(formatMatchScore(application.match_score))}</span>
        </div>
        <div class="meta">
          <span class="pill">${escapeHtml(application.job?.title || "Job")}</span>
          <span class="pill">${escapeHtml(application.status || "submitted")}</span>
        </div>
      </article>
    `)
    .join("");

  els.candidatesList.innerHTML = candidateMarkup || `<div class="panel muted">No candidates yet.</div>`;
}

function renderAnalytics(applications = []) {
  if (!els.analyticsList) {
    return;
  }

  const reviewedCount = applications.filter((application) => application.status !== "submitted").length;
  const topMatch = applications.reduce((best, application) => Math.max(best, application.match_score || 0), 0);

  els.analyticsJobs.textContent = state.jobs.length;
  els.analyticsApplications.textContent = applications.length;
  els.analyticsTopMatch.textContent = `${topMatch}%`;
  els.analyticsReviewed.textContent = reviewedCount;

  els.analyticsList.innerHTML = applications.map((application) => `
    <article class="card">
      <div class="card-head">
        <div>
          <h3>${escapeHtml(application.job?.title || "Job")}</h3>
          <p>${escapeHtml(application.candidate?.name || "Candidate")} · ${escapeHtml(application.candidate?.email || "")}</p>
        </div>
        <span class="pill">${escapeHtml(formatMatchScore(application.match_score))}</span>
      </div>
      <div class="meta">
        <span class="pill">${escapeHtml(application.status || "submitted")}</span>
      </div>
    </article>
  `).join("") || `<p class="muted">No application activity yet.</p>`;
}

function renderRecruiterDashboard(applications = []) {
  const totalApps = applications.length;
  const topMatch = applications.reduce((best, app) => Math.max(best, app.match_score || 0), 0);
  const reviewed = applications.filter((app) => app.status !== "submitted").length;
  const progress = totalApps ? Math.round((reviewed / totalApps) * 100) : 0;

  document.querySelector("#metricJobs").textContent = state.jobs.length;
  document.querySelector("#metricApplications").textContent = totalApps;
  document.querySelector("#metricTopMatch").textContent = `${topMatch}%`;
  document.querySelector("#metricProgress").textContent = `${progress}%`;

  els.metricJobsSidebar.textContent = state.jobs.length;
  els.metricApplicationsSidebar.textContent = totalApps;

  if (els.dashboardApplications) {
    els.dashboardApplications.innerHTML = applications.slice(0, 3).map((application) => `
      <article class="card">
        <div class="card-head">
          <div>
            <h4>${escapeHtml(application.job?.title || "Job")}</h4>
            <p>${escapeHtml(application.job?.description || "")}</p>
          </div>
          <span class="pill">${escapeHtml(application.status)}</span>
        </div>
      </article>
    `).join("") || `<p class="muted">${getSearchQuery() ? "No matching applications found." : "No applications yet."}</p>`;
  }

  if (els.dashboardCandidates) {
    const candidates = [...applications]
      .sort((a, b) => (b.match_score || 0) - (a.match_score || 0))
      .slice(0, 3)
      .map((application) => `
        <article class="card">
          <div class="card-head">
            <div>
              <h4>${escapeHtml(application.candidate?.name || "Candidate")}</h4>
              <p>${escapeHtml(application.candidate?.email || "")}</p>
            </div>
            <span class="pill">${escapeHtml(formatMatchScore(application.match_score))}</span>
          </div>
        </article>
      `).join("");

    els.dashboardCandidates.innerHTML = candidates || `<p class="muted">${getSearchQuery() ? "No matching candidates found." : "No candidate matches yet."}</p>`;
  }

  renderTopCandidates(applications);
  renderAnalytics(applications);
}

function applySearch() {
  const filteredJobs = filterJobs(state.allJobs);
  renderJobs(filteredJobs);

  if (state.user?.role === "candidate") {
    const filteredApplications = filterApplications(state.applications);
    renderCandidateApplications(filteredApplications);
    return;
  }

  const filteredRecruiterApplications = filterApplications(state.recruiterApplications);
  renderRecruiterDashboard(filteredRecruiterApplications);
}

async function loadJobs() {
  try {
    const jobs = await api("/jobs");
    state.allJobs = jobs;
    state.jobs = jobs;
    applySearch();

    if (state.user?.role === "recruiter") {
      els.metricJobsSidebar.textContent = jobs.filter((job) => job.recruiter_id === state.user.id).length;
    } else {
      els.metricJobsSidebar.textContent = jobs.length;
    }
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadRecruiterTopCandidates() {
  try {
    const jobs = await api("/jobs");
    state.jobs = jobs.filter((job) => job.recruiter_id === state.user.id);

    const applicationsByJob = await Promise.all(
      state.jobs.map((job) => api(`/jobs/${job.id}/applications`))
    );

    const applications = applicationsByJob.flat();
    state.recruiterApplications = applications;
    applySearch();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadResume() {
  if (!state.token || state.user?.role !== "candidate") {
    els.resumeDetails.innerHTML = `<p class="muted">Resume upload is available for candidates.</p>`;
    return;
  }

  try {
    const resume = await api("/my-resume");
    els.resumeDetails.innerHTML = `
      <p><strong>${escapeHtml(resume.filename)}</strong></p>
      <p>Skills: ${escapeHtml(resume.skills || "None detected")}</p>
      <p class="muted">${escapeHtml((resume.text || "").slice(0, 500))}</p>
    `;
  } catch {
    els.resumeDetails.innerHTML = `<p class="muted">No resume uploaded yet.</p>`;
  }
}

async function loadApplications() {
  if (!state.token) {
    els.applicationsList.innerHTML = `<div class="panel muted">Application history is available when signed in.</div>`;
    return;
  }

  try {
    const applications = await api("/my-applications");
    state.applications = applications;
    applySearch();
  } catch (error) {
    showToast(error.message, true);
  }
}

function renderDashboardStats(applications = [], jobCount = 0) {
  const totalApps = applications.length;
  const topMatch = applications.reduce((best, app) => Math.max(best, app.match_score || 0), 0);
  const completed = applications.filter((app) => app.status !== "submitted").length;
  const progress = totalApps ? Math.round((completed / totalApps) * 100) : 0;

  document.querySelector("#metricJobs").textContent = jobCount || state.jobs.length;
  document.querySelector("#metricApplications").textContent = totalApps;
  document.querySelector("#metricTopMatch").textContent = `${topMatch}%`;
  document.querySelector("#metricProgress").textContent = `${progress}%`;

  const dashboardApplications = document.querySelector("#dashboardApplications");
  if (dashboardApplications) {
    dashboardApplications.innerHTML = applications.slice(0, 3).map((application) => `
      <article class="card">
        <div class="card-head">
          <div>
            <h4>${escapeHtml(application.job?.title || "Job")}</h4>
            <p>${escapeHtml(application.job?.description || "")}</p>
          </div>
          <span class="pill">${escapeHtml(application.status)}</span>
        </div>
      </article>
    `).join("") || `<p class="muted">No applications yet.</p>`;
  }
}

async function reviewApplicants(jobId) {
  try {
    switchSection("analytics");
    const applications = await api(`/jobs/${jobId}/applications`);

    if (!applications.length) {
      els.reviewList.innerHTML = `<p class="muted">No applicants for this job yet.</p>`;
      return;
    }

    els.reviewList.innerHTML = applications.map((application) => `
      <article class="card">
        <div class="card-head">
          <div>
            <h3>${escapeHtml(application.candidate?.name || "Candidate")}</h3>
            <p>${escapeHtml(application.candidate?.email || "")}</p>
          </div>
          <span class="score">${formatMatchScore(application.match_score)}</span>
        </div>
        <div class="actions">
          <select data-status="${application.id}" aria-label="Application status">
            ${["submitted", "reviewed", "shortlisted", "rejected"].map((status) => (
              `<option value="${status}" ${status === application.status ? "selected" : ""}>${status}</option>`
            )).join("")}
          </select>
        </div>
      </article>
    `).join("");
  } catch (error) {
    showToast(error.message, true);
  }
}

els.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);

  try {
    const payload = await api("/login", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(form))
    });
    setSession(payload);
    showToast("Logged in.");
  } catch (error) {
    showToast(error.message, true);
  }
});

els.registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);

  try {
    await api("/register", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(form))
    });
    showToast("Account created. You can log in now.");
    event.currentTarget.reset();
  } catch (error) {
    showToast(error.message, true);
  }
});

els.jobForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);

  try {
    await api("/jobs", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(form))
    });
    showToast("Job published.");
    event.currentTarget.reset();
    loadJobs();
    loadRecruiterTopCandidates();
  } catch (error) {
    showToast(error.message, true);
  }
});

els.resumeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);

  try {
    await api("/upload-resume", {
      method: "POST",
      body: form
    });
    showToast("Resume uploaded.");
    event.currentTarget.reset();
    loadResume();
  } catch (error) {
    showToast(error.message, true);
  }
});

els.jobsList.addEventListener("click", async (event) => {
  const applyId = event.target.dataset.apply;
  const reviewId = event.target.dataset.review;

  if (applyId) {
    try {
      await api("/applications", {
        method: "POST",
        body: JSON.stringify({ job_id: Number(applyId) })
      });
      showToast("Application submitted.");
      loadApplications();
      switchSection("applications");
    } catch (error) {
      showToast(error.message, true);
    }
  }

  if (reviewId) {
    reviewApplicants(reviewId);
  }
});

els.reviewList.addEventListener("change", async (event) => {
  const applicationId = event.target.dataset.status;

  if (!applicationId) {
    return;
  }

  try {
    await api(`/applications/${applicationId}/status`, {
      method: "PUT",
      body: JSON.stringify({ status: event.target.value })
    });
    showToast("Status updated.");
    loadRecruiterTopCandidates();
  } catch (error) {
    showToast(error.message, true);
  }
});

document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => switchAuthForm(tab.dataset.form));
});

els.sidebarLinks.forEach((link) => {
  link.addEventListener("click", () => switchSection(link.dataset.section));
});

els.refreshJobsBtn.addEventListener("click", loadJobs);
els.refreshApplicationsBtn.addEventListener("click", loadApplications);
els.logoutBtn.addEventListener("click", clearSession);
els.settingsLogoutBtn.addEventListener("click", clearSession);
els.newJobBtn.addEventListener("click", () => switchSection("jobs"));
els.searchInput.addEventListener("input", (event) => {
  state.searchQuery = event.target.value || "";
  applySearch();
});

switchAuthForm("login");
renderSession();
