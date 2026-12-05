import { differenceInCalendarDays } from "date-fns";

import { runWithClient, toDateString } from "@/lib/db/helpers";
import { GoalRecord, getGoalApprovalPageData, getGoalPageData } from "@/lib/db/goals";
import { getFlagPageDataCount } from "@/lib/db/flags";
import { getProbationCaseCount } from "@/lib/db/probation";
import { getReviewsPageData } from "@/lib/db/reviews";
import { AttentionItem, buildAttentionItems } from "@/lib/dashboard/attention";
import { AppSession, AuditLog, NotificationItem } from "@/lib/types";

type DashboardStat = {
  label: string;
  value: string;
  description: string;
  href?: string;
};

type NotificationRecord = NotificationItem;

type AuditLogRecord = AuditLog & {
  actorName: string;
};

/** Managers can switch between their own goals and their team's. */
export type DashboardView = "me" | "team" | "all";

export function resolveDashboardView(role: AppSession["role"], requested?: string): DashboardView {
  if (role === "employee") return "me";
  if (requested === "me" || requested === "team") return requested;
  return role === "manager" ? "team" : "all";
}

export type DashboardPageData = {
  view: DashboardView;
  stats: DashboardStat[];
  goals: Array<GoalRecord & { daysLeft: number }>;
  notifications: NotificationRecord[];
  auditTrail: AuditLogRecord[];
  attention: AttentionItem[];
};

async function getNotifications(session: AppSession) {
  return runWithClient<NotificationRecord[]>([], async (client) => {
    const roles = Array.from(
      new Set(session.profile.roles.length > 0 ? session.profile.roles : [session.role])
    );
    const result = await client.query<{
      id: string;
      audience_role: NotificationItem["audienceRole"];
      title: string;
      body: string;
      status: NotificationItem["status"];
      sent_at: string | Date | null;
    }>(
      `
        select id, audience_role, title, body, status, sent_at
        from public.notifications
        where audience_role = any($1::app_role[])
        order by created_at desc
        limit 8
      `,
      [roles]
    );

    return result.rows.map((row) => ({
      id: row.id,
      audienceRole: row.audience_role,
      title: row.title,
      body: row.body,
      status: row.status,
      sentAt: toDateString(row.sent_at)
    }));
  });
}

async function getAuditTrail(session: AppSession) {
  return runWithClient<AuditLogRecord[]>([], async (client) => {
    const result =
      session.role === "admin"
        ? await client.query<{
            id: string;
            actor_profile_id: string;
            entity_type: string;
            entity_id: string | null;
            action: string;
            created_at: string | Date;
            summary: string;
            actor_name: string;
          }>(
            `
              select
                logs.id,
                logs.actor_profile_id,
                logs.entity_type,
                logs.entity_id,
                logs.action,
                logs.created_at,
                logs.summary,
                actor.full_name as actor_name
              from public.audit_logs logs
              join public.profiles actor on actor.id = logs.actor_profile_id
              order by logs.created_at desc
              limit 12
            `
          )
        : await client.query<{
            id: string;
            actor_profile_id: string;
            entity_type: string;
            entity_id: string | null;
            action: string;
            created_at: string | Date;
            summary: string;
            actor_name: string;
          }>(
            `
              select
                logs.id,
                logs.actor_profile_id,
                logs.entity_type,
                logs.entity_id,
                logs.action,
                logs.created_at,
                logs.summary,
                actor.full_name as actor_name
              from public.audit_logs logs
              join public.profiles actor on actor.id = logs.actor_profile_id
              where logs.actor_profile_id = $1
              order by logs.created_at desc
              limit 12
            `,
            [session.userId]
          );

    return result.rows.map((row) => ({
      id: row.id,
      actorProfileId: row.actor_profile_id,
      entityType: row.entity_type,
      entityId: row.entity_id ?? "",
      action: row.action,
      createdAt: toDateString(row.created_at) ?? "",
      summary: row.summary,
      actorName: row.actor_name
    }));
  });
}

async function getGoalApprovalEscalationBusinessDays() {
  return runWithClient<number>(5, async (client) => {
    const result = await client.query<{ goal_approval_escalation_business_days: number }>(
      `
        select goal_approval_escalation_business_days
        from public.app_settings
        where singleton = true
        limit 1
      `
    );

    return result.rows[0]?.goal_approval_escalation_business_days ?? 5;
  });
}

export async function getDashboardPageData(
  session: AppSession,
  requestedView?: string
): Promise<DashboardPageData> {
  const view = resolveDashboardView(session.role, requestedView);
  const [
    { goals },
    { pendingApprovals },
    notifications,
    auditTrail,
    probationCount,
    flagCount,
    escalationDays,
    { enrollments }
  ] =
    await Promise.all([
      getGoalPageData(session),
      getGoalApprovalPageData(session),
      getNotifications(session),
      getAuditTrail(session),
      getProbationCaseCount(session),
      getFlagPageDataCount(session),
      getGoalApprovalEscalationBusinessDays(),
      getReviewsPageData(session)
    ]);

  const goalsInView = goals.filter((goal) =>
    view === "me"
      ? goal.ownerProfileId === session.userId
      : view === "team"
        ? goal.ownerProfileId !== session.userId && goal.scope !== "company"
        : true
  );
  const goalsWithHealth = goalsInView.map((goal) => ({
    ...goal,
    daysLeft: differenceInCalendarDays(new Date(goal.dueDate), new Date())
  }));
  const totalGoalProgress =
    goalsInView.length === 0
      ? 0
      : Math.round(
          goalsInView.reduce((total, goal) => total + goal.completionPct, 0) / goalsInView.length
        );
  const canReviewTeam = session.role !== "employee";
  const goalLabel =
    view === "me" ? "My active goals" : view === "team" ? "Team active goals" : "Active goals in view";

  // Drafts sit in the approval queue too, but nobody can act on them until the
  // owner submits, so the headline number and the attention list count only
  // submitted goals. This matches the sidebar badge.
  const submittedApprovals = pendingApprovals.filter((goal) => goal.status === "pending_approval");
  const openOwnReviews = enrollments.filter(
    (enrollment) =>
      enrollment.profileId === session.userId &&
      ["not_started", "in_progress", "overdue"].includes(enrollment.reviewStatus)
  );
  const myWaitingGoals = goals.filter(
    (goal) => goal.ownerProfileId === session.userId && goal.status === "pending_approval"
  );
  const goalStat: DashboardStat = {
    label: goalLabel,
    value: String(goalsInView.filter((goal) => goal.status === "active").length),
    description: `${totalGoalProgress}% average completion`,
    href: "/goals"
  };
  const probationStat: DashboardStat = {
    label: "Probation cases",
    value: String(probationCount.total),
    description: `${probationCount.active} active`,
    href: "/probation"
  };

  const stats: DashboardStat[] = canReviewTeam
    ? [
        goalStat,
        {
          label: "Pending approvals",
          value: String(submittedApprovals.length),
          description: `Escalates after ${escalationDays} business days`,
          href: "/goals/approvals"
        },
        probationStat,
        {
          label: "Open flags",
          value: String(flagCount.open),
          description: flagCount.open > 0 ? "Need a follow-up" : "All clear",
          href: "/flags"
        }
      ]
    : [
        goalStat,
        {
          label: "Waiting for approval",
          value: String(myWaitingGoals.length),
          description: "Goals sent to your manager",
          href: "/goals?show=pending_approval"
        },
        probationStat,
        {
          label: "Open reviews",
          value: String(openOwnReviews.length),
          description: openOwnReviews.length > 0 ? "Self-reviews to finish" : "Nothing due right now",
          href: "/reviews"
        }
      ];

  return {
    view,
    stats,
    goals: goalsWithHealth,
    notifications,
    auditTrail,
    attention: buildAttentionItems({
      userId: session.userId,
      role: session.role,
      today: new Date(),
      goals,
      pendingApprovals: submittedApprovals,
      enrollments,
      openFlags: flagCount.open
    })
  };
}
