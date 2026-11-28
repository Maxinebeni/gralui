// What each signed-in user can see. The backend (Spring Security) is the real
// gatekeeper; this only decides what the UI shows.
//
// For each menu item:
// - If the backend already defines that module's permissions (BACKEND_MODULES)
//   and the user signed in through it, the item follows the backend exactly.
// - Otherwise (module not built yet, sample login, or the older ft-auth
//   backend that sends no permissions) it follows the provisional role lists.

import { ROLES, type Role, type SessionUser } from "./types";

export type NavItem = {
  label: string;
  href: string;
  /** Backend permission code that shows this item. null = every signed-in user. */
  permission: string | null;
  /** Used until the backend defines this module's permissions. PROVISIONAL. */
  roles: readonly Role[];
  /** Set for pages listed in another item's dropdown instead of the top bar. */
  parent?: string;
  /** Business pages with client data, hidden from Administration accounts. */
  businessOnly?: boolean;
};

/**
 * Modules whose permission codes exist in the backend today (permissions
 * table, dev branch). Add "CLAIM" and "RENEWAL" when the backend adds
 * CLAIM_READ and RENEWAL_READ — then those menus follow the backend too.
 */
const BACKEND_MODULES = ["CLIENT", "USER", "ROLE", "SESSION", "LEAD", "KYC", "INSURER", "IMPORT", "RENEWAL", "APPROVAL"];

const CLAIM_ROLES: readonly Role[] = [
  "MD",
  "DMD",
  "Technical Director",
  "Finance Director",
  "Risk and Compliance Manager",
  "Claims Manager",
  "Claims Underwriter",
  "Internal Audit Manager",
];

/** Everyone with a step in GRAL's onboarding SOP, plus oversight. PROVISIONAL. */
const ONBOARDING_ROLES: readonly Role[] = [
  "MD",
  "DMD",
  "Commercial Director",
  "CRM Manager",
  "Accounts Executive",
  "Client Relation Records Officer",
  "Technical Director",
  "GI Underwriting Manager",
  "Risk and Compliance Manager",
  "Internal Audit Manager",
];

/** The backend's permission matrix (REPORT_READ). Reports are worked out from lists each role can already see. */
const REPORT_ROLES: readonly Role[] = ["CRM Manager", "GI Underwriting Manager", "Claims Manager", "Technical Director", "MD", "DMD", "Risk and Compliance Manager", "Internal Audit Manager"];

/**
 * On the backend only the built-in ADMINISTRATOR role holds IMPORT_* permissions
 * (migration V20261117164000), so there the menu follows the permission codes.
 * These roles only apply in demo mode.
 */
const IMPORT_ROLES: readonly Role[] = ["CRM Manager", "GI Underwriting Manager", "Claims Manager", "Risk and Compliance Manager", "Internal Audit Manager"];
const IMPORT_AUTHORS: readonly Role[] = ["CRM Manager", "GI Underwriting Manager", "Claims Manager"];

const RENEWAL_ROLES: readonly Role[] = [
  "MD",
  "DMD",
  // Approves renewals under RWF 1M commission, so needs to see the case.
  "Technical Director",
  "Commercial Director",
  "Finance Director",
  "Accounts Executive",
  "CRM Manager",
  "Client Relation Records Officer",
  "GI Underwriting Manager",
  // Decides which renewal steps are not needed and can restart a renewal.
  "Risk and Compliance Manager",
];

// CLIENT_READ is a real backend code. CLAIM_READ and RENEWAL_READ are
// proposed names — confirm them with the backend team (PLN-02).
// Items with a parent appear in that item's dropdown, not in the top bar.
/** Parent for pages listed in the name menu at the top right. */
export const ACCOUNT_MENU = "account";

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", permission: null, roles: ROLES, businessOnly: true },
  // Everyone has work assigned to them; the list only shows what they may see.
  { label: "My work", href: "/my-work", permission: null, roles: ROLES, parent: "/" },
  // Everyone can follow the requests they sent; deciding depends on the step's role.
  { label: "Approvals", href: "/approvals", permission: "APPROVAL_READ", roles: ROLES, parent: "/" },
  { label: "Insurer products", href: "/insurer-products", permission: "INSURER_REFERENCE_UPDATE", roles: ["GI Underwriting Manager"], businessOnly: true },
  { label: "Claims", href: "/claims", permission: "CLAIM_READ", roles: CLAIM_ROLES, businessOnly: true },
  { label: "All claims", href: "/claims/all", permission: "CLAIM_READ", roles: CLAIM_ROLES, parent: "/claims", businessOnly: true },
  { label: "Clients", href: "/clients", permission: "CLIENT_READ", roles: ROLES, businessOnly: true },
  { label: "All clients", href: "/clients/all", permission: "CLIENT_READ", roles: ROLES, parent: "/clients", businessOnly: true },
  { label: "Leads", href: "/clients/leads", permission: "LEAD_READ", roles: ONBOARDING_ROLES, parent: "/clients", businessOnly: true },
  { label: "Renewals", href: "/renewals", permission: "RENEWAL_READ", roles: RENEWAL_ROLES, businessOnly: true },
  { label: "Reports", href: "/reports", permission: "REPORT_READ", roles: REPORT_ROLES, businessOnly: true },
  // Admin pages sit in the name (account) menu, not the top bar. Real backend
  // permissions; in demo mode only the MD sees them.
  // Not business-only: the Administration account is the one that imports.
  { label: "Data import", href: "/imports", permission: "IMPORT_READ", roles: IMPORT_ROLES, parent: ACCOUNT_MENU },
  { label: "Users", href: "/admin", permission: "USER_READ", roles: ["MD"], parent: ACCOUNT_MENU },
  { label: "Roles and permissions", href: "/admin/roles", permission: "ROLE_READ", roles: ["MD"], parent: ACCOUNT_MENU },
  { label: "Active sessions", href: "/admin/sessions", permission: "SESSION_READ", roles: ["MD"], parent: ACCOUNT_MENU },
];

/** Pages without a menu item of their own, and the menu item that controls them. */
const PAGE_OWNERS: Record<string, string> = {
  "/policies": "/clients",
};

/** True when the user signed in through a backend that sends permissions. */
export function usesBackendPermissions(user: SessionUser) {
  return (user.permissions ?? []).length > 0;
}

/** Whether the user holds a backend permission code. */
export function hasPermission(user: SessionUser, code: string) {
  return (user.permissions ?? []).includes(code);
}

function moduleOf(permission: string) {
  return permission.split("_")[0]!;
}

/** The technical Administration account (manages users and roles, no client data). */
export function isAdministrationAccount(user: SessionUser) {
  return user.role === "Administrator";
}

function canSee(user: SessionUser, item: NavItem) {
  if (item.businessOnly && isAdministrationAccount(user)) return false;
  if (item.permission === null) return true;
  if (usesBackendPermissions(user) && BACKEND_MODULES.includes(moduleOf(item.permission))) {
    return hasPermission(user, item.permission);
  }
  return item.roles.includes(user.role);
}

/** Top-bar items this user can see. */
export function navItemsFor(user: SessionUser) {
  return NAV_ITEMS.filter((item) => !item.parent && canSee(user, item));
}

/** Dropdown entries under a top-bar item that this user can see. */
export function navChildrenFor(user: SessionUser, parentHref: string) {
  return NAV_ITEMS.filter((item) => item.parent === parentHref && canSee(user, item));
}

/** Whether the user may open a given path (matches the menu item that owns it). */
export function canAccessPath(user: SessionUser, pathname: string) {
  if (pathname.startsWith("/clients/leads/tracks/") || pathname.startsWith("/clients/kyc/")) {
    if (isAdministrationAccount(user)) return false;
    if (usesBackendPermissions(user)) return hasPermission(user, "CLIENT_READ") && hasPermission(user, pathname.startsWith("/clients/kyc/") ? "KYC_READ" : "ONBOARDING_READ");
    return ONBOARDING_ROLES.includes(user.role);
  }
  const owner = Object.keys(PAGE_OWNERS).find((p) => pathname.startsWith(p));
  if (owner) pathname = PAGE_OWNERS[owner]!;
  const item = [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href)));
  return item ? canSee(user, item) : true;
}

/**
 * Who can update renewal cases (complete milestones, add quotes, record
 * acceptance). PROVISIONAL — the design's roles plus the SOP milestone
 * owners; replace with RENEWAL_* permissions once the backend has them.
 */
export function renewalPermissions(user: SessionUser) {
  if (usesBackendPermissions(user)) {
    // The backend checks each renewal action; any renewal write permission
    // lets the user work on a case, and the server's availableActions decide
    // which buttons show.
    return {
      canUpdateRenewals: (user.permissions ?? []).some((p) => p.startsWith("RENEWAL_") && p !== "RENEWAL_READ"),
    };
  }
  const role = user.role;
  return {
    canUpdateRenewals: [
      "Commercial Director",
      "DMD",
      "MD",
      "Accounts Executive",
      "CRM Manager",
      "GI Underwriting Manager",
    ].includes(role),
  };
}

/**
 * Skipping renewal steps that are not needed (often for individuals) and
 * restarting a renewal from the start. Decided by the Risk and Compliance
 * Manager (backend permissions RENEWAL_STEP_SKIP and RENEWAL_RESTART).
 */
export function renewalCompliancePermissions(user: SessionUser, availableActions?: string[]) {
  // On the live system the renewal itself says what is allowed now (restart only before placement).
  if (availableActions) {
    return { canSkipSteps: availableActions.includes("SET_NOT_NEEDED"), canRestart: availableActions.includes("RESTART") };
  }
  if (usesBackendPermissions(user)) {
    return { canSkipSteps: hasPermission(user, "RENEWAL_STEP_SKIP"), canRestart: hasPermission(user, "RENEWAL_RESTART") };
  }
  const rcm = user.role === "Risk and Compliance Manager";
  return { canSkipSteps: rcm, canRestart: rcm };
}

/**
 * Premium payments on a policy. Backend: POLICY_FINANCIAL_UPDATE sets the
 * instalments, POLICY_PAYMENT_RECORD records a payment.
 */
export function paymentPermissions(user: SessionUser) {
  if (usesBackendPermissions(user)) {
    return { canSetInstalments: hasPermission(user, "POLICY_FINANCIAL_UPDATE"), canRecordPayments: hasPermission(user, "POLICY_PAYMENT_RECORD") };
  }
  const allowed = ["Accounts Executive", "GI Underwriting Manager", "Finance Director", "MD", "DMD"].includes(user.role);
  return { canSetInstalments: allowed, canRecordPayments: allowed };
}

/**
 * Who can work on claims. PROVISIONAL — the design's roles plus the SOP's
 * claims roles; replace with CLAIM_* permissions once the backend has them.
 * DMD chairs the Claims Committee; the fraud flag is limited to Technical
 * Director, Risk and Compliance Manager and MD (data-shapes proposal).
 */
export function importPermissions(user: SessionUser) {
  const can = (code: string) => (usesBackendPermissions(user) ? hasPermission(user, code) : IMPORT_AUTHORS.includes(user.role));
  return {
    canUpload: can("IMPORT_UPLOAD"),
    canValidate: can("IMPORT_VALIDATE"),
    /** Fix a row's values (each fix needs a reason). */
    canResolve: can("IMPORT_RESOLVE"),
    /** Save the ready rows as real clients and policies. */
    canCommit: can("IMPORT_COMMIT"),
  };
}

export function claimPermissions(role: Role) {
  return {
    canUpdateClaims: ["Technical Director", "DMD", "MD", "Claims Manager", "Claims Underwriter"].includes(role),
    canDecideDisputes: role === "DMD" || role === "MD",
    canSeeFraudFlag: ["Technical Director", "Risk and Compliance Manager", "MD"].includes(role),
    seesDocumentDetail: role !== "Finance Director",
    /** Whether this role may give the next settlement sign-off. */
    canSign: (signer: string | null) => !!signer && (signer === role || (signer === "Board" && role === "MD")),
  };
}

/**
 * Who can add or edit clients and policies.
 * With the backend these follow the user's permission codes:
 *   Add Client    -> CLIENT_CREATE
 *   Edit Client   -> CLIENT_UPDATE
 *   Add Policy    -> POLICY_CREATE
 *   Edit Policy   -> POLICY_UPDATE, or POLICY_CREATE until the backend has an edit permission
 * In demo mode (sample logins with no permissions) the requirements doc rule
 * stays: only the MD and the Commercial Director.
 */
export function clientEditPermissions(user: SessionUser) {
  if (usesBackendPermissions(user)) {
    return {
      canAddClient: hasPermission(user, "CLIENT_CREATE"),
      canEditClient: hasPermission(user, "CLIENT_UPDATE"),
      canAddPolicy: hasPermission(user, "POLICY_CREATE"),
      canEditPolicy: hasPermission(user, "POLICY_UPDATE") || hasPermission(user, "POLICY_CREATE"),
      canEditContacts: hasPermission(user, "CLIENT_CONTACT_UPDATE"),
      canRecordInteraction: hasPermission(user, "CLIENT_INTERACTION_RECORD"),
    };
  }
  const demoManager = ["MD", "Commercial Director", "Accounts Executive", "CRM Manager"].includes(user.role);
  return {
    canAddClient: demoManager,
    canEditClient: demoManager,
    canAddPolicy: demoManager,
    canEditPolicy: demoManager,
    canEditContacts: demoManager,
    canRecordInteraction: demoManager,
  };
}

/** Fine-grained permissions used inside the client screens (from the design). */
export function clientPermissions(role: Role) {
  return {
    canFlagNonCompliant: role === "Risk and Compliance Manager",
    seesDocumentDetail: role !== "Finance Director",
  };
}

/**
 * Approvals. PROVISIONAL until the backend has APPROVAL_* permissions. Who
 * decides is set per step by the approval rules (lib/approvals.ts); these
 * roles can also see every request, for oversight and audit.
 */
export function approvalPermissions(role: Role) {
  return {
    seesAllRequests: ["MD", "DMD", "Technical Director", "Risk and Compliance Manager", "Internal Audit Manager"].includes(role),
  };
}

/** My Work. PROVISIONAL until the backend has TASK_* permissions (WFL-02). */
export function taskPermissions(role: Role) {
  return {
    /** Can see the whole team's tasks and hand them to someone else. */
    managesTeamWork: [
      "MD",
      "DMD",
      "Technical Director",
      "Commercial Director",
      "Claims Manager",
      "CRM Manager",
      "GI Underwriting Manager",
    ].includes(role),
  };
}

/**
 * Documents. With the backend, adding a new file needs DOCUMENT_UPLOAD and
 * uploading a new version of an existing file needs DOCUMENT_REPLACE. In demo
 * mode, everyone except the read-only oversight roles may do both.
 */
export function documentPermissions(user: SessionUser) {
  if (usesBackendPermissions(user)) {
    return {
      canUpload: hasPermission(user, "DOCUMENT_UPLOAD"),
      canReplace: hasPermission(user, "DOCUMENT_REPLACE") || hasPermission(user, "DOCUMENT_UPLOAD"),
    };
  }
  const allowed = user.role !== "Internal Audit Manager" && user.role !== "Finance Director";
  return { canUpload: allowed, canReplace: allowed };
}

/**
 * Administration actions, straight from the backend's permission codes. In
 * demo mode the MD can do everything, so the screens can be shown.
 */
export function adminPermissions(user: SessionUser) {
  const has = (code: string) => (usesBackendPermissions(user) ? hasPermission(user, code) : user.role === "MD");
  return {
    canInvite: has("USER_CREATE") && has("USER_ASSIGN_ROLES"),
    canResendInvite: has("USER_INVITE"),
    canAssignRoles: has("USER_ASSIGN_ROLES"),
    canDeactivate: has("USER_DEACTIVATE"),
    canCreateRole: has("ROLE_CREATE"),
    canUpdateRole: has("ROLE_UPDATE"),
    canEndSessions: has("SESSION_REVOKE"),
  };
}

/** Where "home" is for this person: Overview, or the first page they can open. */
export function homePathFor(user: SessionUser) {
  return ["/", "/admin", "/my-work"].find((p) => canAccessPath(user, p)) ?? "/my-work";
}

/**
 * Onboarding, from the backend's permission matrix (V20261021233942). On the
 * backend each lead, policy track and KYC action has its own permission, and
 * the track's availableActions already reflect them; these flags decide which
 * lead and KYC buttons to show. Demo mode gives the same roles the same rights.
 */
const ONBOARDING_DEMO_GRANTS: Record<string, readonly Role[]> = {
  LEAD_CREATE: ["Commercial Director"],
  LEAD_ASSIGN: ["CRM Manager", "MD"],
  LEAD_CONFIRM: ["Commercial Director"],
  LEAD_ASSESS: ["Accounts Executive", "CRM Manager"],
  LEAD_CLOSE: ["CRM Manager", "Commercial Director", "MD"],
  ONBOARDING_START: ["Accounts Executive", "CRM Manager"],
  KYC_READ: ["Accounts Executive", "CRM Manager", "Risk and Compliance Manager", "MD"],
  KYC_ASSIGN: ["CRM Manager", "MD"],
  ONBOARDING_DEADLINE_ADJUST: ["CRM Manager"],
  KYC_PREPARE: ["Accounts Executive", "CRM Manager"],
  KYC_SCREEN: ["Risk and Compliance Manager"],
  KYC_DECIDE: ["Risk and Compliance Manager"],
  KYC_POLICY_UPDATE: ["Risk and Compliance Manager"],
  ONBOARDING_ASSIGN: ["CRM Manager", "MD"],
  ONBOARDING_SURVEY: ["Technical Director"],
  ONBOARDING_PROGRAM: ["Technical Director"],
  ONBOARDING_RFQ: ["GI Underwriting Manager"],
  ONBOARDING_QUOTE: ["GI Underwriting Manager"],
  ONBOARDING_RECOMMEND: ["GI Underwriting Manager"],
  ONBOARDING_PRESENT: ["Accounts Executive"],
  ONBOARDING_ACCEPT: ["Accounts Executive"],
  ONBOARDING_PLACE: ["GI Underwriting Manager"],
  ONBOARDING_SCHEDULE: ["GI Underwriting Manager"],
  ONBOARDING_VERIFY_TECHNICAL: ["Technical Director"],
  ONBOARDING_VERIFY: ["GI Underwriting Manager"],
  ONBOARDING_CONVERT: ["GI Underwriting Manager"],
  ONBOARDING_WELCOME: ["Accounts Executive"],
  ONBOARDING_CLOSE: ["CRM Manager", "MD"],
  ONBOARDING_BOARD_EVIDENCE: ["MD"],
};

/** Demo mode: the permission a policy track action needs, as the backend's OnboardingViews maps it. */
export function demoCanRunTrackAction(role: Role, action: string) {
  const permission =
    {
      LICENSE: "ONBOARDING_RFQ",
      QUALIFY_KYC: "ONBOARDING_START",
      SURVEY_NOT_APPLICABLE: "ONBOARDING_SURVEY",
      REQUEST_APPROVAL: "ONBOARDING_RECOMMEND",
      REVISE: "ONBOARDING_RECOMMEND",
      CONFIRM_PLACEMENT: "ONBOARDING_PLACE",
      PROPERTY_ASSETS: "ONBOARDING_PLACE",
      TECHNICAL_VERIFICATION: "ONBOARDING_VERIFY_TECHNICAL",
      RECORD_BOARD_EVIDENCE: "ONBOARDING_BOARD_EVIDENCE",
      ASSIGN: "ONBOARDING_ASSIGN",
      ON_HOLD: "ONBOARDING_CLOSE",
      RESUME: "ONBOARDING_CLOSE",
      CLOSE: "ONBOARDING_CLOSE",
    }[action] ?? `ONBOARDING_${action}`;
  return (ONBOARDING_DEMO_GRANTS[permission] ?? []).includes(role);
}

export function onboardingPermissions(user: SessionUser) {
  const can = (code: string) =>
    usesBackendPermissions(user) ? hasPermission(user, code) : (ONBOARDING_DEMO_GRANTS[code] ?? []).includes(user.role);
  return {
    canRegisterLead: can("LEAD_CREATE"),
    canAssignLead: can("LEAD_ASSIGN"),
    canConfirmLead: can("LEAD_CONFIRM"),
    /** First response, needs assessment, and opening or linking the prospect client. */
    canAssessLead: can("LEAD_ASSESS"),
    canCloseLead: can("LEAD_CLOSE"),
    canStartTrack: can("ONBOARDING_START"),
    canReadKyc: can("KYC_READ"),
    canAssignKyc: can("KYC_ASSIGN"),
    canAssignTrack: can("ONBOARDING_ASSIGN"),
    canAdjustDeadline: can("ONBOARDING_DEADLINE_ADJUST"),
    canPrepareKyc: can("KYC_PREPARE"),
    canScreenKyc: can("KYC_SCREEN"),
    canDecideKyc: can("KYC_DECIDE"),
    canEditKycChecklists: can("KYC_POLICY_UPDATE"),
  };
}