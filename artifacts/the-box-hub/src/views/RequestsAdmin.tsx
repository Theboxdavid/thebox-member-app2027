import React, { useState } from "react";
import { Student } from "../types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "../lib/utils";
import { Check, X, PauseCircle, FileText, Inbox } from "lucide-react";

interface Props {
  students: Student[];
  setStudents: (students: Student[]) => void;
}

type Tab = "hold" | "cert";

export default function RequestsAdmin({ students, setStudents }: Props) {
  const [tab, setTab] = useState<Tab>("hold");

  const allHolds = students.flatMap(s =>
    s.holdRequests.map(r => ({ student: s, request: r }))
  ).sort((a, b) => new Date(b.request.requestedAt).getTime() - new Date(a.request.requestedAt).getTime());

  const allCerts = students.flatMap(s =>
    s.certificateRequests.map(r => ({ student: s, request: r }))
  ).sort((a, b) => new Date(b.request.requestedAt).getTime() - new Date(a.request.requestedAt).getTime());

  const pendingHolds = allHolds.filter(h => h.request.status === "pending").length;
  const pendingCerts = allCerts.filter(c => c.request.status === "pending").length;

  const updateHold = (studentId: string, requestId: string, status: "approved" | "rejected") => {
    setStudents(students.map(s => {
      if (s.id !== studentId) return s;
      return {
        ...s,
        holdsUsed: status === "approved" ? s.holdsUsed + 1 : s.holdsUsed,
        holdRequests: s.holdRequests.map(r => r.id === requestId ? { ...r, status } : r),
      };
    }));
  };

  const updateCert = (studentId: string, requestId: string, status: "approved") => {
    setStudents(students.map(s => {
      if (s.id !== studentId) return s;
      return {
        ...s,
        certificateRequests: s.certificateRequests.map(r => r.id === requestId ? { ...r, status } : r),
      };
    }));
  };

  const STATUS_CHIP: Record<string, string> = {
    pending:  "text-amber-700 bg-amber-50 border border-amber-200",
    approved: "text-green-700 bg-green-50 border border-green-200",
    rejected: "text-red-600   bg-red-50   border border-red-200",
  };
  const STATUS_KO: Record<string, string> = { pending:"검토 중", approved:"승인됨", rejected:"반려됨" };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-2xl font-bold">신청 관리</h2>
        <p className="text-muted-foreground mt-1">홀딩 신청과 수강증 발급 요청을 검토하고 처리합니다.</p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setTab("hold")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === "hold" ? "bg-primary text-white" : "bg-white border border-border hover:bg-muted"}`}
          data-testid="tab-hold">
          <PauseCircle className="h-4 w-4" />
          홀딩 신청
          {pendingHolds > 0 && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${tab === "hold" ? "bg-white/20 text-white" : "bg-red-500 text-white"}`}>
              {pendingHolds}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("cert")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === "cert" ? "bg-primary text-white" : "bg-white border border-border hover:bg-muted"}`}
          data-testid="tab-cert">
          <FileText className="h-4 w-4" />
          수강증 발급
          {pendingCerts > 0 && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${tab === "cert" ? "bg-white/20 text-white" : "bg-red-500 text-white"}`}>
              {pendingCerts}
            </span>
          )}
        </button>
      </div>

      {tab === "hold" && (
        <div className="space-y-3">
          {allHolds.length === 0 ? (
            <EmptyState label="홀딩 신청 내역이 없습니다." />
          ) : (
            allHolds.map(({ student, request }) => (
              <Card key={request.id} className={`shadow-sm transition-opacity ${request.status !== "pending" ? "opacity-60" : ""}`}
                data-testid={`hold-row-${request.id}`}>
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                      {student.name[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{student.name}</div>
                      <div className="text-xs text-muted-foreground">{student.phone}</div>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 hidden sm:block">
                    <div className="font-semibold text-sm">{request.classDate}</div>
                    <div className="text-xs text-muted-foreground truncate">{request.reason}</div>
                  </div>
                  <div className="text-xs text-muted-foreground hidden md:block whitespace-nowrap">
                    {formatDate(request.requestedAt)}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${STATUS_CHIP[request.status]}`}>
                      {STATUS_KO[request.status]}
                    </span>
                    {request.status === "pending" && (
                      <>
                        <Button size="sm" variant="outline"
                          className="text-green-700 border-green-300 hover:bg-green-50 h-8 px-3"
                          onClick={() => updateHold(student.id, request.id, "approved")}
                          data-testid={`btn-approve-hold-${request.id}`}>
                          <Check className="h-3.5 w-3.5 mr-1" /> 승인
                        </Button>
                        <Button size="sm" variant="outline"
                          className="text-red-600 border-red-300 hover:bg-red-50 h-8 px-3"
                          onClick={() => updateHold(student.id, request.id, "rejected")}
                          data-testid={`btn-reject-hold-${request.id}`}>
                          <X className="h-3.5 w-3.5 mr-1" /> 반려
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "cert" && (
        <div className="space-y-3">
          {allCerts.length === 0 ? (
            <EmptyState label="수강증 발급 신청 내역이 없습니다." />
          ) : (
            allCerts.map(({ student, request }) => (
              <Card key={request.id} className={`shadow-sm transition-opacity ${request.status !== "pending" ? "opacity-60" : ""}`}
                data-testid={`cert-row-${request.id}`}>
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                      {student.name[0]}
                    </div>
                    <div>
                      <div className="font-semibold text-sm">{student.name}</div>
                      <div className="text-xs text-muted-foreground">{student.course} · {student.plan}회권</div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground hidden md:block whitespace-nowrap">
                    신청일: {formatDate(request.requestedAt)}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${STATUS_CHIP[request.status]}`}>
                      {STATUS_KO[request.status]}
                    </span>
                    {request.status === "pending" && (
                      <Button size="sm" variant="outline"
                        className="text-green-700 border-green-300 hover:bg-green-50 h-8 px-3"
                        onClick={() => updateCert(student.id, request.id, "approved")}
                        data-testid={`btn-approve-cert-${request.id}`}>
                        <Check className="h-3.5 w-3.5 mr-1" /> 발급 완료
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <Inbox className="h-10 w-10 opacity-30" />
        <p className="text-sm">{label}</p>
      </CardContent>
    </Card>
  );
}
