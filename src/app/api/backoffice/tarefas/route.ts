import { NextResponse } from "next/server";
import { currentStaff } from "@/lib/auth/session";
import { pendingTasks } from "@/lib/backoffice/tasks";

export const dynamic = "force-dynamic";

/** Lista "Por fazer" para o sino do backoffice. Só para a equipa com sessão. */
export async function GET() {
  const staff = await currentStaff();
  if (!staff) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tasks = await pendingTasks(staff.isAdmin);
  return NextResponse.json({ tasks }, { headers: { "Cache-Control": "no-store" } });
}
