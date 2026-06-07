import type {
  CannedPhrase,
  ClaimRecord,
  DashboardAnalyticsConfig,
  DashboardSentimentPoint,
  UserDashboardLayout,
  ManagerHint,
  ManagerMetricDefinition,
  ManagerThresholds,
  NoteTemplate,
  UploadReviewRecord,
} from "../../../shared/src";
import { ROLE_PERMISSIONS } from "../../../shared/src";
import { buildDefaultDashboardConfig, buildDefaultMetricDefinitions, buildDefaultSteps } from "./backend-analytics";

export interface ManagerCommentRecord {
  id: string;
  organizationId: string;
  target: string;
  body: string;
  createdAt: string;
  actorUserId: string;
}

export interface ManagerTaskRecord {
  id: string;
  organizationId: string;
  title: string;
  owner: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface TenantState {
  organizationId: string;
  thresholds: ManagerThresholds;
  dashboardConfig: DashboardAnalyticsConfig;
  metricDefinitions: ManagerMetricDefinition[];
  userDashboardLayouts: Record<string, UserDashboardLayout>;
  dashboardSentimentSeries: DashboardSentimentPoint[];
  hints: ManagerHint[];
  uploadRecords: UploadReviewRecord[];
  comments: ManagerCommentRecord[];
  tasks: ManagerTaskRecord[];
  noteTemplate: NoteTemplate;
  cannedPhrases: CannedPhrase[];
  claims: ClaimRecord[];
}

export interface UserRecord {
  id: string;
  organizationId: string;
  email: string;
  loginName: string;
  firstName: string;
  lastName: string;
  roles: ("handler" | "manager" | "admin" | "read_only")[];
  identityProvider: "mock" | "okta" | "windows" | "saml";
  authMode: "mock" | "sso-ready";
}

export interface SeedState {
  tenants: TenantState[];
  users: UserRecord[];
}

export function buildSeedState(): SeedState {
  const tenant: TenantState = {
    organizationId: "org-1",
    thresholds: {
      contact: { green: 1, yellow: 2, target: 1 },
      inspection: { green: 2, yellow: 4, target: 3 },
      payment: { green: 5, yellow: 10, target: 7 },
      cycle: { green: 14, yellow: 30, target: 21 },
      quality: { green: 90, yellow: 75, target: 85 },
      nps: { green: 90, yellow: 75, target: 85 },
      stageMix: { green: 3, yellow: 7, target: 5 },
      palette: { green: "#15803d", yellow: "#b7791f", red: "#c0392b" },
    },
    dashboardConfig: buildDefaultDashboardConfig(),
    dashboardSentimentSeries: [
      { label: "Apr 25", promoters: 7, detractors: 3 },
      { label: "May 25", promoters: 8, detractors: 2 },
      { label: "Jun 25", promoters: 6, detractors: 4 },
      { label: "Jul 25", promoters: 9, detractors: 2 },
      { label: "Aug 25", promoters: 10, detractors: 2 },
      { label: "Sep 25", promoters: 7, detractors: 4 },
      { label: "Oct 25", promoters: 8, detractors: 2 },
      { label: "Nov 25", promoters: 9, detractors: 3 },
      { label: "Dec 25", promoters: 11, detractors: 2 },
      { label: "Jan 26", promoters: 7, detractors: 4 },
      { label: "Feb 26", promoters: 10, detractors: 3 },
      { label: "Mar 26", promoters: 12, detractors: 2 },
    ],
    metricDefinitions: buildDefaultMetricDefinitions(),
    userDashboardLayouts: {
      "user-1": {
        userId: "user-1",
        tools: [
          { id: "operational-snapshot", title: "Operational Snapshot", visible: true, size: "full" },
          { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full" },
          { id: "team-reminders", title: "Team Reminders", visible: true, size: "half" },
          { id: "customer-voice", title: "Customer Voice Mix", visible: true, size: "half" },
          { id: "starred-claims", title: "Starred Claims", visible: true, size: "half" },
          { id: "needs-review", title: "Needs Review", visible: true, size: "half" },
          { id: "claim-stage-mix", title: "Claim Stage Mix", visible: true, size: "half" },
          { id: "promoter-trend", title: "Promoter Trend", visible: true, size: "half" },
          { id: "language-signals", title: "Language Signals", visible: true, size: "full" },
        ],
        updatedAt: new Date().toISOString(),
      },
      "user-2": {
        userId: "user-2",
        tools: [
          { id: "operational-snapshot", title: "Operational Snapshot", visible: true, size: "full" },
          { id: "user-vs-team", title: "User Vs Team", visible: true, size: "full" },
          { id: "team-reminders", title: "Team Reminders", visible: true, size: "half" },
          { id: "customer-voice", title: "Customer Voice Mix", visible: true, size: "half" },
          { id: "starred-claims", title: "Starred Claims", visible: true, size: "half" },
          { id: "needs-review", title: "Needs Review", visible: true, size: "half" },
          { id: "claim-stage-mix", title: "Claim Stage Mix", visible: true, size: "half" },
          { id: "promoter-trend", title: "Promoter Trend", visible: true, size: "half" },
          { id: "language-signals", title: "Language Signals", visible: true, size: "full" },
        ],
        updatedAt: new Date().toISOString(),
      },
    },
    hints: [
      {
        id: "hint-water-assignment",
        organizationId: "org-1",
        lossType: "water",
        stepKey: "assignment",
        body: "Verify mitigation involvement and confirm policy review before setting the handling plan.",
        updatedAt: "2026-03-19T12:00:00.000Z",
      },
      {
        id: "hint-water-contact",
        organizationId: "org-1",
        lossType: "water",
        stepKey: "contact",
        body: "Confirm mitigation status, explain drying expectations, and set the next check-in date while the insured is on the phone.",
        updatedAt: "2026-03-19T12:00:00.000Z",
      },
      {
        id: "hint-wind-inspection",
        organizationId: "org-1",
        lossType: "wind",
        stepKey: "inspection",
        body: "Verify whether temporary repairs were completed and confirm all affected elevations before the inspection note is finalized.",
        updatedAt: "2026-03-19T12:05:00.000Z",
      },
      {
        id: "hint-hail-resolution",
        organizationId: "org-1",
        lossType: "hail",
        stepKey: "resolution",
        body: "Document how pricing was explained and whether any supplements remain likely before the claim is marked closure ready.",
        updatedAt: "2026-03-19T12:10:00.000Z",
      },
    ],
    uploadRecords: [
      {
        qualityScore: 58,
        managerComment: "Late contact and weak documentation caused rework and manager escalation.",
        npsScore: 3,
        customerComment: "No one called quickly and I had to repeat my story several times.",
        monthLabel: "Apr 25",
        reviewerName: "Claims Handler",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 18,
      },
      {
        qualityScore: 95,
        managerComment: "Excellent ownership, clear notes, and strong expectation setting with the insured.",
        npsScore: 10,
        customerComment: "Fast communication and clear updates made the process easy to understand.",
        monthLabel: "May 25",
        reviewerName: "Taylor Bennett",
        reviewerLogin: "taylor.bennett",
        reviewerEmail: "taylor.bennett@allin.demo",
        timeToPayDays: 8,
      },
      {
        qualityScore: 62,
        managerComment: "Coverage explanation was weak and estimate follow-up was delayed.",
        npsScore: 5,
        customerComment: "I did not understand the payment decision and felt the process was slow.",
        monthLabel: "Jun 25",
        reviewerName: "Emma Lawson",
        reviewerLogin: "emma.lawson",
        reviewerEmail: "emma.lawson@allin.demo",
        timeToPayDays: 16,
      },
      {
        qualityScore: 94,
        managerComment: "Strong inspection summary and proactive next-step communication.",
        npsScore: 9,
        customerComment: "The adjuster was professional and kept me informed.",
        monthLabel: "Jul 25",
        reviewerName: "Alex Adjuster",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 9,
      },
      {
        qualityScore: 97,
        managerComment: "Very strong file note quality, claim planning, and customer empathy.",
        npsScore: 10,
        customerComment: "Everything was clearly explained and handled quickly.",
        monthLabel: "Aug 25",
        reviewerName: "Alex Adjuster",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 7,
      },
      {
        qualityScore: 55,
        managerComment: "Missed checklist items and poor diary discipline led to avoidable delays.",
        npsScore: 4,
        customerComment: "I had to keep asking for updates and the claim took too long.",
        monthLabel: "Sep 25",
        reviewerName: "Caleb Nguyen",
        reviewerLogin: "caleb.nguyen",
        reviewerEmail: "caleb.nguyen@allin.demo",
        timeToPayDays: 20,
      },
      {
        qualityScore: 58,
        managerComment: "Late contact and weak documentation caused rework and manager escalation.",
        npsScore: 3,
        customerComment: "No one called quickly and I had to repeat my story several times.",
        monthLabel: "Jan 26",
        reviewerName: "Emma Lawson",
        reviewerLogin: "emma.lawson",
        reviewerEmail: "emma.lawson@allin.demo",
        timeToPayDays: 19,
      },
      {
        qualityScore: 95,
        managerComment: "Excellent ownership, clear notes, and strong expectation setting with the insured.",
        npsScore: 10,
        customerComment: "Fast communication and clear updates made the process easy to understand.",
        monthLabel: "Jan 26",
        reviewerName: "Alex Adjuster",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 8,
      },
      {
        qualityScore: 62,
        managerComment: "Coverage explanation was weak and estimate follow-up was delayed.",
        npsScore: 5,
        customerComment: "I did not understand the payment decision and felt the process was slow.",
        monthLabel: "Feb 26",
        reviewerName: "Taylor Bennett",
        reviewerLogin: "taylor.bennett",
        reviewerEmail: "taylor.bennett@allin.demo",
        timeToPayDays: 15,
      },
      {
        qualityScore: 94,
        managerComment: "Strong inspection summary and proactive next-step communication.",
        npsScore: 9,
        customerComment: "The adjuster was professional and kept me informed.",
        monthLabel: "Feb 26",
        reviewerName: "Alex Adjuster",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 9,
      },
      {
        qualityScore: 97,
        managerComment: "Very strong file note quality, claim planning, and customer empathy.",
        npsScore: 10,
        customerComment: "Everything was clearly explained and handled quickly.",
        monthLabel: "Mar 26",
        reviewerName: "Alex Adjuster",
        reviewerLogin: "alex.adjuster",
        reviewerEmail: "alex.adjuster@allin.demo",
        timeToPayDays: 7,
      },
      {
        qualityScore: 55,
        managerComment: "Missed checklist items and poor diary discipline led to avoidable delays.",
        npsScore: 4,
        customerComment: "I had to keep asking for updates and the claim took too long.",
        monthLabel: "Mar 26",
        reviewerName: "Caleb Nguyen",
        reviewerLogin: "caleb.nguyen",
        reviewerEmail: "caleb.nguyen@allin.demo",
        timeToPayDays: 18,
      },
    ],
    comments: [],
    tasks: [],
    noteTemplate: {
      intro: "Initial file review completed based on current claim information.",
      transition: "Handling activity completed to date includes the following:",
      closing: "File remains in active handling with the next action documented above.",
    },
    cannedPhrases: [
      { lossType: "all", checklistItemKey: "ack-assignment", canned: "Reviewed the assignment details and confirmed file ownership." },
      { lossType: "all", checklistItemKey: "verify-coverages", canned: "Verified the applicable coverages and available limits for the reported loss." },
      { lossType: "all", checklistItemKey: "set-plan", canned: "Established the initial handling plan and documented immediate next steps." },
      { lossType: "all", checklistItemKey: "attempt-contact", canned: "Completed or attempted initial contact with the insured." },
      { lossType: "all", checklistItemKey: "discussed-process", canned: "Explained the claim process, expectations, and next steps to the insured." },
      { lossType: "all", checklistItemKey: "captured-concerns", canned: "Captured the insured's questions, concerns, and service expectations." },
    ],
    claims: [
      {
        id: "claim-1001",
        organizationId: "org-1",
        claimNumber: "CLM-2026-1001",
        policyNumber: "POL-884512",
        policyInceptionDate: "2026-02-20",
        insuredName: "Sarah Whitman",
        lossType: "water",
        policyType: "HO-3",
        status: "open",
        closureCode: "",
        lossDate: "2026-03-08",
        notificationDate: "2026-03-09",
        assignmentDate: "2026-03-09",
        contactDate: "2026-03-09",
        inspectionDate: "2026-03-10",
        paymentDate: "2026-03-14",
        phone: "(704) 555-0182",
        email: "sarah.whitman@email.com",
        address: "2817 Maple Grove Rd, Charlotte, NC",
        description: "Kitchen supply line failed overnight with water damage to cabinets and flooring.",
        concerns: "Insured is concerned about mold and preserving contents.",
        nextAction: "Confirm mitigation invoice and finalize repair scope.",
        starred: true,
        underReview: false,
        featured: true,
        featuredTag: "Documentation",
        featuredReason: "Strong handling cadence and clear file documentation.",
        limits: { covA: "$350,000", covB: "$35,000", covC: "$175,000", covD: "$70,000" },
        steps: buildDefaultSteps(),
        pinnedNotes: [
          {
            id: "note-1",
            body: "Pinned note: insured wants every update by text before 4 PM local time.",
            createdAt: "2026-03-19T11:00:00.000Z",
          },
        ],
        actionItems: [
          {
            id: "action-1",
            text: "Confirm final mitigation invoice",
            dueDate: "2026-03-20",
            completed: false,
            createdAt: "2026-03-19T12:00:00.000Z",
          },
        ],
        history: [],
        createdAt: "2026-03-19T10:00:00.000Z",
        updatedAt: "2026-03-19T12:30:00.000Z",
      },
      {
        id: "claim-1002",
        organizationId: "org-1",
        claimNumber: "CLM-2026-1002",
        policyNumber: "POL-884877",
        policyInceptionDate: "2026-02-15",
        insuredName: "Marcus Holloway",
        lossType: "wind",
        policyType: "HO-5",
        status: "pending",
        closureCode: "",
        lossDate: "2026-03-12",
        notificationDate: "2026-03-12",
        assignmentDate: "2026-03-12",
        contactDate: "2026-03-13",
        inspectionDate: "",
        paymentDate: "",
        phone: "(980) 555-0110",
        email: "mholloway@email.com",
        address: "913 Cedar Hill Dr, Concord, NC",
        description: "Wind event reportedly damaged roof shingles and fencing.",
        concerns: "Insured wants temporary repairs confirmed before weekend storms.",
        nextAction: "Lock inspection date and verify temporary repair status.",
        starred: true,
        underReview: false,
        featured: false,
        limits: { covA: "$420,000", covB: "$42,000", covC: "$210,000", covD: "$84,000" },
        steps: buildDefaultSteps(),
        pinnedNotes: [],
        actionItems: [
          {
            id: "action-2",
            text: "Confirm emergency tarp availability",
            dueDate: "2026-03-21",
            completed: false,
            createdAt: "2026-03-19T12:20:00.000Z",
          },
        ],
        history: [],
        createdAt: "2026-03-19T10:05:00.000Z",
        updatedAt: "2026-03-19T11:45:00.000Z",
      },
    ],
  };

  return {
    tenants: [tenant],
    users: [
      { id: "user-1", organizationId: "org-1", email: "beta.manager@claimsv3.local", loginName: "morgan.manager", firstName: "Beta", lastName: "Manager", roles: ["manager"], identityProvider: "mock", authMode: "sso-ready" },
      { id: "user-2", organizationId: "org-1", email: "beta.handler@claimsv3.local", loginName: "alex.adjuster", firstName: "Claims", lastName: "Handler", roles: ["handler"], identityProvider: "mock", authMode: "sso-ready" },
      { id: "user-3", organizationId: "org-1", email: "platform.admin@claimsv3.local", loginName: "platform.admin", firstName: "Platform", lastName: "Admin", roles: ["admin"], identityProvider: "mock", authMode: "sso-ready" },
    ],
  };
}

export function buildSessionUser(user: UserRecord) {
  const permissions = [...new Set(user.roles.flatMap((role) => ROLE_PERMISSIONS[role]))];
  return {
    id: user.id,
    organizationId: user.organizationId,
    email: user.email,
    loginName: user.loginName,
    firstName: user.firstName,
    lastName: user.lastName,
    displayName: `${user.firstName} ${user.lastName}`,
    roles: user.roles,
    permissions,
    identityProvider: user.identityProvider,
    authMode: user.authMode,
  };
}
