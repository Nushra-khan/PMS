import { getFlagPageDataCount } from "@/lib/db/flags";
import { getDirectReportIds, runWithClient } from "@/lib/db/helpers";
import { AppSession } from "@/lib/types";

export type NavCounts = Partial<Record<string, number>>;

async function countPendingApprovals(session: AppSession) {
  return runWithClient(0, async (client) => {
    if (session.role === "admin") {
      const result = await client.query<{ count: string }>(
        "select count(*) from public.goals where status = 'pending_approval'"
      );
      return Number(result.rows[0]?.count ?? 0);
    }

    const reportIds = await getDirectReportIds(client, session.userId);

    if (reportIds.length === 0) {
      return 0;
    }

    const result = await client.query<{ count: string }>(
      "select count(*) from public.goals where status = 'pending_approval' and owner_profile_id = any($1::uuid[])",
      [reportIds]
    );
    return Number(result.rows[0]?.count ?? 0);
  });
}

/** Badge numbers for the sidebar, keyed by link. Never throws: no badges beats a broken page. */
export async function getNavCounts(session: AppSession): Promise<NavCounts> {
  if (session.role === "employee") {
    return {};
  }

  try {
    const [approvals, flags] = await Promise.all([
      countPendingApprovals(session),
      getFlagPageDataCount(session)
    ]);

    return { "/goals/approvals": approvals, "/flags": flags.open };
  } catch {
    return {};
  }
}
