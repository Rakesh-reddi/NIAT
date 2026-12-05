"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import type { Registration } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Input, SelectField } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

export interface RegistrationDisplayRow extends Registration {
  studentName: string;
  collegeName: string;
  trackingCode: string | null;
}

export function RegistrationsClient({
  initialRegistrations,
}: {
  initialRegistrations: RegistrationDisplayRow[];
}) {
  const [rows, setRows] = useState(initialRegistrations);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (
        q &&
        !r.studentName.toLowerCase().includes(q) &&
        !r.normalized_email.toLowerCase().includes(q) &&
        !r.referral_code.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (sourceFilter && r.source !== sourceFilter) return false;
      return true;
    });
  }, [rows, query, sourceFilter]);

  const pageSize = 25;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleStatusChange = async (
    id: string,
    status: Registration["status"]
  ) => {
    const payload: Record<string, string> = { status };
    if (status === "attended" || status === "no_show") {
      payload.attendanceStatus = status;
    }
    const res = await fetch(`/api/admin/registrations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      toast.error("Failed to update registration status.");
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    toast.success("Registration status updated.");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Registrations &amp; Attendance
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {filtered.length} registrations · Single-attribution channel tracking
          and post-session attendance recording.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search student, email, or referral code..."
            className="pl-9"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <SelectField
          className="w-48"
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Sources</option>
          <option value="campus">Campus</option>
          <option value="student_referral">Student Referral</option>
          <option value="email">Email</option>
          <option value="direct">Direct</option>
        </SelectField>
      </div>

      <DataTableContainer>
        <TableHead>
          <tr>
            <TableHeaderCell>Registrant</TableHeaderCell>
            <TableHeaderCell>College</TableHeaderCell>
            <TableHeaderCell>Attribution</TableHeaderCell>
            <TableHeaderCell>Personal Ref Code</TableHeaderCell>
            <TableHeaderCell>Status / Attendance</TableHeaderCell>
            <TableHeaderCell>Mode</TableHeaderCell>
          </tr>
        </TableHead>
        <tbody>
          {paginated.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {r.studentName}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {r.normalized_email}
                </div>
              </TableCell>
              <TableCell className="max-w-[220px] truncate">
                {r.collegeName}
              </TableCell>
              <TableCell>
                <Badge variant="blue">{r.source}</Badge>
                {r.trackingCode && (
                  <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                    {r.trackingCode}
                  </span>
                )}
              </TableCell>
              <TableCell className="font-mono text-xs">{r.referral_code}</TableCell>
              <TableCell>
                <SelectField
                  aria-label={`Registration status for ${r.studentName}`}
                  className="h-7 w-32 text-xs"
                  value={r.status}
                  onChange={(e) =>
                    handleStatusChange(
                      r.id,
                      e.target.value as Registration["status"]
                    )
                  }
                >
                  <option value="registered">Registered</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="attended">Attended</option>
                  <option value="no_show">No-Show</option>
                  <option value="cancelled">Cancelled</option>
                </SelectField>
              </TableCell>
              <TableCell>
                <Badge variant={r.is_simulated ? "amber" : "green"}>
                  {r.is_simulated ? "Simulated" : "Live"}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </DataTableContainer>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing {paginated.length} of {filtered.length}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page * pageSize >= filtered.length}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
