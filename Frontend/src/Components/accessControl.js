// Central access control for route-level permissions
// Roles: admin, head, employee, intern, member

// Utility: convert a route pattern like "/:companyId/sales/customers" to a regex
const patternToRegex = (pattern) => {
  if (!pattern) return /^$/;
  const escaped = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&") // escape regex chars
    .replace(/\\:\\w+/g, "[^/]+"); // replace ":param" with wildcard
  return new RegExp(`^${escaped}(?:/.*)?$`, "i");
};

// Helper to match a path against a list of patterns
const pathMatchesAny = (path, patterns) => {
  return patterns.some((p) => {
    if (typeof p === "string") {
      // exact or prefix match semantics
      return path === p || path.startsWith(`${p}/`);
    }
    if (p instanceof RegExp) {
      return p.test(path);
    }
    return false;
  });
};

// Pages mentioned in requirements
// - customers (sales customers + CustomerCRUD settings page)
// - chart of accounts
// - chart of sub accounts
// - company management
// - team management / team users
// - timesheet admin (dashboard)

// Path patterns for restricted/allowed checks
const PATHS = {
  CUSTOMERS: [
    patternToRegex("/:companyId/sales/customers"),
    "/CustomerCRUD",
  ],
  CHART_OF_ACCOUNTS: ["/ChartOfAccounts"],
  CHART_OF_SUB_ACCOUNTS: ["/ChartOfAccountSub"],
  COMPANY_MANAGEMENT: ["/CRUDSMECompany"],
  TEAM_MANAGEMENT: ["/team-management", "/team-users"],
  TIMESHEET_ADMIN: ["/timesheet-dashboard"],
  MY_TIMESHEET: ["/my-timesheet"],
  AI_ASSISTANT: ["/ai-assistant"],
  USER_PROFILE: ["/user-profile"],
};

// Member: only allowed these
const MEMBER_ALLOWED = [
  ...PATHS.MY_TIMESHEET,
  ...PATHS.AI_ASSISTANT,
  ...PATHS.USER_PROFILE,
];

// Employee: restricted from these (other pages allowed)
const EMPLOYEE_RESTRICT = [
  ...PATHS.CUSTOMERS,
  ...PATHS.CHART_OF_ACCOUNTS,
  ...PATHS.CHART_OF_SUB_ACCOUNTS,
  ...PATHS.COMPANY_MANAGEMENT,
  ...PATHS.TEAM_MANAGEMENT,
  ...PATHS.TIMESHEET_ADMIN,
];

// Intern: default same as member; admins/heads can customize via localStorage
const INTERN_STORAGE_KEY = "intern_allowed_paths"; // stores JSON array of string patterns
const INTERN_USER_STORAGE_KEY = "intern_allowed_paths_by_user"; // stores JSON map { username: string[] }
const INTERN_PROFILEPANEL_KEY = "intern_profilepanel_include"; // boolean: show profile button for interns

export const getInternAllowedPathsForUser = (username) => {
  try {
    if (!username) return null;
    const rawMap = localStorage.getItem(INTERN_USER_STORAGE_KEY);
    if (!rawMap) return null;
    const map = JSON.parse(rawMap);
    if (!map || typeof map !== 'object') return null;
    const arr = map[username];
    return Array.isArray(arr) ? arr.filter((p) => typeof p === 'string') : null;
  } catch (_) {
    return null;
  }
};

export const setInternAllowedPathsForUser = (username, patterns) => {
  try {
    if (!username || !Array.isArray(patterns)) return;
    const cleaned = patterns.filter((p) => typeof p === 'string');
    const rawMap = localStorage.getItem(INTERN_USER_STORAGE_KEY);
    const map = rawMap ? JSON.parse(rawMap) : {};
    map[username] = cleaned;
    localStorage.setItem(INTERN_USER_STORAGE_KEY, JSON.stringify(map));
  } catch (_) {
    // no-op
  }
};

export const getInternAllowedPaths = () => {
  try {
    const currentUser = localStorage.getItem('username') || '';
    const baseline = new Set(MEMBER_ALLOWED.map((v) => v.toString()));
    const addPatterns = (patterns) => {
      if (!Array.isArray(patterns)) return;
      patterns.forEach((p) => {
        if (typeof p === 'string' && p.trim()) {
          baseline.add(p);
        }
      });
    };

    const userSpecific = getInternAllowedPathsForUser(currentUser);
    if (Array.isArray(userSpecific)) {
      addPatterns(userSpecific);
      return Array.from(baseline).map((p) => (p.includes(':') ? patternToRegex(p) : p));
    }

    const raw = localStorage.getItem(INTERN_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      addPatterns(arr);
    }

    return Array.from(baseline).map((p) => (p.includes(':') ? patternToRegex(p) : p));
  } catch (e) {
    return MEMBER_ALLOWED;
  }
};

export const setInternAllowedPaths = (patterns) => {
  try {
    if (!Array.isArray(patterns)) return;
    const cleaned = patterns.filter((p) => typeof p === "string");
    localStorage.setItem(INTERN_STORAGE_KEY, JSON.stringify(cleaned));
  } catch (e) {
    // no-op
  }
};

// Profile panel visibility setting for interns
export const getInternProfilePanelInclude = () => {
  try {
    const raw = localStorage.getItem(INTERN_PROFILEPANEL_KEY);
    if (raw == null) return false; // default disabled
    return String(raw) === 'true';
  } catch (_) {
    return false;
  }
};

export const setInternProfilePanelInclude = (val) => {
  try {
    localStorage.setItem(INTERN_PROFILEPANEL_KEY, String(!!val));
  } catch (_) {
    // no-op
  }
};

// Main check: is a path allowed for a role?
export const isPathAllowedForRole = (role, path) => {
  const safePath = path || "/";
  const r = (role || "").toLowerCase();

  if (r === "admin" || r === "head") return true;

  if (r === "member") {
    return pathMatchesAny(safePath, MEMBER_ALLOWED);
  }

  if (r === "intern") {
    const allowed = getInternAllowedPaths();
    return pathMatchesAny(safePath, allowed);
  }

  if (r === "employee") {
    // deny if matches any restricted path
    return !pathMatchesAny(safePath, EMPLOYEE_RESTRICT);
  }

  // Unknown roles: default deny to be safe
  return false;
};

export default {
  isPathAllowedForRole,
  getInternAllowedPaths,
  setInternAllowedPaths,
  getInternAllowedPathsForUser,
  setInternAllowedPathsForUser,
  getInternProfilePanelInclude,
  setInternProfilePanelInclude,
};
