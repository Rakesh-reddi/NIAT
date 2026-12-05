import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function ExecutionLogsPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Execution &amp; Communication Logs
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Audit trail distinguishing simulated demonstration logs from live
          webhook and communication outcomes.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity Logs</CardTitle>
          <CardDescription>
            Database mutations, registration events, and automation lifecycle
            transitions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Timestamp</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
                <TableHeaderCell>Entity</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Source</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {snapshot.activityLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="font-mono text-[11px]">
                    {log.created_at.slice(0, 19).replace("T", " ")}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium">
                    {log.action}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {log.entity_type}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        log.status === "success"
                          ? "green"
                          : log.status === "error"
                            ? "red"
                            : "amber"
                      }
                    >
                      {log.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={log.is_simulated ? "amber" : "blue"}>
                      {log.is_simulated ? "Simulated" : "Live"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Communication Logs</CardTitle>
          <CardDescription>
            Recorded confirmation, outreach draft, and reminder entries.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Timestamp</TableHeaderCell>
                <TableHeaderCell>Channel</TableHeaderCell>
                <TableHeaderCell>Message Type</TableHeaderCell>
                <TableHeaderCell>Provider Ref</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {snapshot.communicationLogs.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-[11px]">
                    {c.created_at.slice(0, 19).replace("T", " ")}
                  </TableCell>
                  <TableCell>{c.channel}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {c.message_type}
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">
                    {c.provider_reference ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={c.is_simulated ? "amber" : "green"}>
                      {c.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>
    </div>
  );
}
