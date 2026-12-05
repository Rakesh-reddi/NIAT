"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { College, Student, StudentLifecycleStatus, UserRole } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";

export function StudentsClient({
  initialStudents,
  colleges,
  actorRole,
}: {
  initialStudents: Student[];
  colleges: College[];
  actorRole: UserRole;
}) {
  const router = useRouter();
  const [students, setStudents] = useState(initialStudents);
  const [query, setQuery] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("");
  const [permissionFilter, setPermissionFilter] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "name">("newest");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<{
    student: Student;
    college: College | null;
    registrations: Array<{ id: string; source: string; referral_code: string; status: string; registered_at: string }>;
    communications: Array<{ id: string; channel: string; message_type: string; status: string; created_at: string }>;
    notes: Array<{ id: string; note: string; created_at: string }>;
    referralsMadeCount: number;
  } | null>(null);
  const [newNote, setNewNote] = useState("");

  // Create form state
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRoll, setFormRoll] = useState("");
  const [formCollegeId, setFormCollegeId] = useState(colleges[0]?.id ?? "");
  const [formBranch, setFormBranch] = useState("CSE");
  const [formYear, setFormYear] = useState("4th Year");
  const [formMarketingPerm, setFormMarketingPerm] = useState(false);

  // Import CSV text
  const [csvText, setCsvText] = useState(
    "name,email,college_id,roll_number,branch,academic_year,marketing_permission\nPriya Nair,priya.nair@example.com,COL-HYD-01,22HYD901,CSE,4th Year,true"
  );

  const collegeMap = useMemo(
    () => new Map(colleges.map((c) => [c.id, c.name])),
    [colleges]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = students.filter((s) => {
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.normalized_email.toLowerCase().includes(q) &&
        !(s.roll_number ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (collegeFilter && s.college_id !== collegeFilter) return false;
      if (lifecycleFilter && s.lifecycle_status !== lifecycleFilter) return false;
      if (
        permissionFilter === "opted_in" &&
        (!s.marketing_permission || s.do_not_contact)
      ) {
        return false;
      }
      if (
        permissionFilter === "no_permission" &&
        s.marketing_permission &&
        !s.do_not_contact
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "name") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    return list;
  }, [students, query, collegeFilter, lifecycleFilter, permissionFilter, sortBy]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openDetails = async (id: string) => {
    setDetailStudentId(id);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/students/${id}`);
      if (res.ok) {
        const data = await res.json();
        setDetailData(data);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formName,
        email: formEmail,
        roll_number: formRoll || null,
        college_id: formCollegeId,
        branch: formBranch,
        academic_year: formYear,
        marketing_permission: formMarketingPerm,
      }),
    });
    const data = (await res.json()) as { student?: Student; error?: string };
    if (!res.ok || !data.student) {
      toast.error(data.error ?? "Failed to create student.");
      return;
    }
    setStudents((prev) => [data.student!, ...prev]);
    setCreateOpen(false);
    setFormName("");
    setFormEmail("");
    setFormRoll("");
    toast.success("Student added to CRM.");
    router.refresh();
  };

  const handleImportCsv = async () => {
    const res = await fetch("/api/admin/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvContent: csvText }),
    });
    const data = (await res.json()) as {
      created?: number;
      skipped?: number;
      error?: string;
    };
    if (!res.ok) {
      toast.error(data.error ?? "Import failed.");
      return;
    }
    toast.success(
      `Imported ${data.created ?? 0} students (${data.skipped ?? 0} skipped).`
    );
    setImportOpen(false);
    const listRes = await fetch("/api/admin/students");
    if (listRes.ok) {
      const listData = (await listRes.json()) as { students: Student[] };
      setStudents(listData.students);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailStudentId || !newNote.trim()) return;
    const res = await fetch(`/api/admin/students/${detailStudentId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: newNote }),
    });
    if (res.ok) {
      setNewNote("");
      await openDetails(detailStudentId);
      toast.success("Internal note saved.");
    }
  };

  const handleToggleConsent = async (student: Student) => {
    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ do_not_contact: !student.do_not_contact }),
    });
    if (res.ok) {
      const data = (await res.json()) as { student: Student };
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? data.student : s))
      );
      if (detailData?.student.id === student.id) {
        setDetailData({ ...detailData, student: data.student });
      }
      toast.success("Do-not-contact preference updated.");
    }
  };

  const handleDeleteStudent = async (id: string) => {
    const res = await fetch(`/api/admin/students/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Only administrators can delete student records.");
      return;
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setDetailStudentId(null);
    toast.success("Student record deleted.");
  };

  const lifecycleVariant = (status: StudentLifecycleStatus) => {
    if (status === "confirmed" || status === "attended") return "green";
    if (status === "registered") return "blue";
    if (status === "no_show") return "red";
    return "neutral";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Student CRM</h1>
          <p className="mt-1 text-xs text-slate-500">
            {filtered.length} matching records · Consent, engagement, and
            campaign registration status are stored independently.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/students/export"
            download="students-crm-export.csv"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export Safe CSV
          </a>

          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Upload className="h-3.5 w-3.5" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Import Students via CSV"
              description="Required columns: name, email, college_id (UUID or short code like COL-HYD-01)."
            >
              <div className="space-y-3">
                <Textarea
                  rows={6}
                  className="font-mono text-xs"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setImportOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleImportCsv}>Import Records</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Add Student
              </Button>
            </DialogTrigger>
            <DialogContent title="Create Student Record">
              <form onSubmit={handleCreateStudent} className="space-y-3">
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Roll Number (Optional)</Label>
                    <Input
                      value={formRoll}
                      onChange={(e) => setFormRoll(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>College</Label>
                  <SelectField
                    value={formCollegeId}
                    onChange={(e) => setFormCollegeId(e.target.value)}
                  >
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Branch</Label>
                    <Input
                      value={formBranch}
                      onChange={(e) => setFormBranch(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Academic Year</Label>
                    <Input
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={formMarketingPerm}
                    onChange={(e) => setFormMarketingPerm(e.target.checked)}
                  />
                  Has verified promotional marketing permission
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Save Student</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search name, email, or roll number..."
            className="pl-9"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <SelectField
          value={collegeFilter}
          onChange={(e) => {
            setCollegeFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Colleges</option>
          {colleges.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          value={lifecycleFilter}
          onChange={(e) => {
            setLifecycleFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Lifecycle Stages</option>
          <option value="identified">Identified</option>
          <option value="invited">Invited</option>
          <option value="registered">Registered</option>
          <option value="confirmed">Confirmed</option>
          <option value="attended">Attended</option>
          <option value="no_show">No-Show</option>
        </SelectField>
        <div className="flex gap-2">
          <SelectField
            value={permissionFilter}
            onChange={(e) => {
              setPermissionFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Consent</option>
            <option value="opted_in">Opted-in</option>
            <option value="no_permission">Restricted / DNC</option>
          </SelectField>
          <SelectField
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "newest" | "name")}
          >
            <option value="newest">Newest</option>
            <option value="name">Name A–Z</option>
          </SelectField>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900">
          <span>{selectedIds.length} student(s) selected</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </Button>
        </div>
      )}

      {/* Table */}
      <DataTableContainer>
        <TableHead>
          <tr>
            <TableHeaderCell className="w-8">
              <input
                type="checkbox"
                aria-label="Select page"
                checked={
                  paginated.length > 0 &&
                  paginated.every((s) => selectedIds.includes(s.id))
                }
                onChange={(e) =>
                  setSelectedIds(
                    e.target.checked ? paginated.map((s) => s.id) : []
                  )
                }
              />
            </TableHeaderCell>
            <TableHeaderCell>Student</TableHeaderCell>
            <TableHeaderCell>Roll No.</TableHeaderCell>
            <TableHeaderCell>College &amp; Branch</TableHeaderCell>
            <TableHeaderCell>Lifecycle</TableHeaderCell>
            <TableHeaderCell>Consent</TableHeaderCell>
            <TableHeaderCell className="text-right">Details</TableHeaderCell>
          </tr>
        </TableHead>
        <tbody>
          {paginated.map((student) => (
            <TableRow key={student.id}>
              <TableCell>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(student.id)}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked
                        ? [...prev, student.id]
                        : prev.filter((id) => id !== student.id)
                    )
                  }
                />
              </TableCell>
              <TableCell>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {student.name}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {student.normalized_email}
                </div>
              </TableCell>
              <TableCell className="font-mono text-xs">
                {student.roll_number ?? "—"}
              </TableCell>
              <TableCell>
                <div className="max-w-[220px] truncate font-medium">
                  {collegeMap.get(student.college_id) ?? "Unknown"}
                </div>
                <div className="text-[11px] text-slate-500">
                  {student.branch} · {student.academic_year}
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={lifecycleVariant(student.lifecycle_status)}>
                  {student.lifecycle_status}
                </Badge>
              </TableCell>
              <TableCell>
                {student.do_not_contact ? (
                  <Badge variant="red">Do Not Contact</Badge>
                ) : student.marketing_permission ? (
                  <Badge variant="green">Opted In</Badge>
                ) : (
                  <Badge variant="neutral">Workshop Only</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openDetails(student.id)}
                >
                  Inspect
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </DataTableContainer>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      {/* Student Detail Modal */}
      <Dialog
        open={Boolean(detailStudentId)}
        onOpenChange={(open) => !open && setDetailStudentId(null)}
      >
        <DialogContent
          title={detailData?.student.name ?? "Student Profile"}
          description={detailData?.student.normalized_email}
        >
          {detailLoading || !detailData ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Loading timeline...
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <span className="text-slate-500">College:</span>{" "}
                  <strong>{detailData.college?.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Roll Number:</span>{" "}
                  <strong className="font-mono">
                    {detailData.student.roll_number ?? "None"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Referrals Made:</span>{" "}
                  <strong>{detailData.referralsMadeCount}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Lifecycle:</span>{" "}
                  <strong>{detailData.student.lifecycle_status}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleConsent(detailData.student)}
                >
                  <User className="h-3.5 w-3.5" />
                  {detailData.student.do_not_contact
                    ? "Remove Do-Not-Contact"
                    : "Mark Do-Not-Contact"}
                </Button>
                {actorRole === "admin" && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteStudent(detailData.student.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Record
                  </Button>
                )}
              </div>

              <div>
                <div className="mb-1.5 font-semibold">Registration History</div>
                {detailData.registrations.length === 0 ? (
                  <p className="text-slate-500">Not registered for any campaign yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detailData.registrations.map((r) => (
                      <div
                        key={r.id}
                        className="flex justify-between rounded border border-slate-200 px-2.5 py-1.5 dark:border-slate-800"
                      >
                        <span>
                          Source: <strong>{r.source}</strong> · Code:{" "}
                          <span className="font-mono">{r.referral_code}</span>
                        </span>
                        <Badge variant="blue">{r.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 font-semibold">Internal Notes &amp; Timeline</div>
                <form onSubmit={handleAddNote} className="mb-2 flex gap-2">
                  <Input
                    placeholder="Add internal growth CRM note..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                </form>
                <div className="space-y-1.5">
                  {detailData.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded border border-slate-100 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <p>{n.note}</p>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {n.created_at.slice(0, 16).replace("T", " ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
