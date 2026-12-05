"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { formatINRFromPaise, formatPct } from "@/lib/utils/format";
import type { College, CollegePartnershipStatus } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, SelectField } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

export interface CollegeWithMetrics extends College {
  studentsCount: number;
  partnersCount: number;
  registrationsCount: number;
  expenditurePaise: number;
}

export function CollegesClient({
  initialColleges,
}: {
  initialColleges: CollegeWithMetrics[];
}) {
  const [colleges, setColleges] = useState(initialColleges);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Telangana");
  const [reach, setReach] = useState("200");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return colleges.filter((c) => {
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.city.toLowerCase().includes(q) &&
        !(c.short_code ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (stateFilter && c.state !== stateFilter) return false;
      return true;
    });
  }, [colleges, query, stateFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/colleges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        short_code: shortCode || null,
        city,
        state,
        estimated_eligible_reach: Number(reach) || 0,
      }),
    });
    const data = (await res.json()) as { college?: College; error?: string };
    if (!res.ok || !data.college) {
      toast.error(data.error ?? "Failed to add college.");
      return;
    }
    setColleges((prev) => [
      {
        ...data.college!,
        studentsCount: 0,
        partnersCount: 0,
        registrationsCount: 0,
        expenditurePaise: 0,
      },
      ...prev,
    ]);
    setOpen(false);
    setName("");
    setShortCode("");
    setCity("");
    toast.success("College added.");
  };

  const handleStatusChange = async (
    id: string,
    status: CollegePartnershipStatus
  ) => {
    const res = await fetch(`/api/admin/colleges/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnership_status: status }),
    });
    if (res.ok) {
      setColleges((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, partnership_status: status } : c
        )
      );
      toast.success("Partnership status updated.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">College CRM</h1>
          <p className="mt-1 text-xs text-slate-500">
            Fictional prototype institutions across Telangana &amp; Andhra
            Pradesh with reach, partner coverage, and conversion tracking.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              Add College
            </Button>
          </DialogTrigger>
          <DialogContent title="Add College Record">
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>College Name</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Short Code (for CSV matching)</Label>
                  <Input
                    placeholder="COL-HYD-16"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Estimated Eligible Reach</Label>
                  <Input
                    type="number"
                    value={reach}
                    onChange={(e) => setReach(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>State</Label>
                  <Input
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save College</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Filter by college name, city, or short code..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <SelectField
          className="w-48"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
        >
          <option value="">All States</option>
          <option value="Telangana">Telangana</option>
          <option value="Andhra Pradesh">Andhra Pradesh</option>
        </SelectField>
      </div>

      <DataTableContainer>
        <TableHead>
          <tr>
            <TableHeaderCell>College</TableHeaderCell>
            <TableHeaderCell>Location</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
            <TableHeaderCell className="text-right">Est. Reach</TableHeaderCell>
            <TableHeaderCell className="text-right">Students</TableHeaderCell>
            <TableHeaderCell className="text-right">Partners</TableHeaderCell>
            <TableHeaderCell className="text-right">Regs</TableHeaderCell>
            <TableHeaderCell className="text-right">Conv. %</TableHeaderCell>
            <TableHeaderCell className="text-right">Spend</TableHeaderCell>
          </tr>
        </TableHead>
        <tbody>
          {filtered.map((col) => {
            const conv =
              col.estimated_eligible_reach > 0
                ? (col.registrationsCount / col.estimated_eligible_reach) * 100
                : null;
            return (
              <TableRow key={col.id}>
                <TableCell>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {col.name}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-mono">{col.short_code ?? "—"}</span>
                    {col.is_simulated && <Badge variant="amber">Demo</Badge>}
                  </div>
                </TableCell>
                <TableCell>
                  {col.city}, {col.state}
                </TableCell>
                <TableCell>
                  <SelectField
                    aria-label="College partnership status"
                    className="h-7 w-28 text-xs"
                    value={col.partnership_status}
                    onChange={(e) =>
                      handleStatusChange(
                        col.id,
                        e.target.value as CollegePartnershipStatus
                      )
                    }
                  >
                    <option value="prospect">Prospect</option>
                    <option value="contacted">Contacted</option>
                    <option value="interested">Interested</option>
                    <option value="approved">Approved</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </SelectField>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {col.estimated_eligible_reach}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {col.studentsCount}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {col.partnersCount}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {col.registrationsCount}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPct(conv)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatINRFromPaise(col.expenditurePaise)}
                </TableCell>
              </TableRow>
            );
          })}
        </tbody>
      </DataTableContainer>
    </div>
  );
}
