import React, { useState } from "react";
import { Student } from "../types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { calculateAttendanceRate, formatDate } from "../lib/utils";
import { MessageCircle, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";

interface StudentCardProps {
  student: Student;
  onEdit: (student: Student) => void;
  onDelete: (id: string) => void;
}

const DAY_LABELS = ["일","월","화","수","목","금","토"];

function buildKakaoMessage(student: Student): { attendance: string; renewal: string } {
  const days = student.classDays.map(d => DAY_LABELS[d]).join(", ");

  const attendance =
`${student.name}님, 안녕하세요! 더박스 성인영어회화입니다 :)

📋 수강권 현황 안내드립니다.

• 수강 코스: ${student.course}
• 잔여 횟수: ${student.remaining}회 / ${student.plan}회
• 수업 요일: ${days || "미설정"}요일
• 만료일: ${formatDate(student.expiryDate)}

이번 주도 즐거운 수업 되세요! 😊`;

  const renewal =
`${student.name}님, 안녕하세요! 더박스 성인영어회화입니다 :)

⚠️ 수강권 만료 안내드립니다.

현재 잔여 수업이 ${student.remaining}회 남았습니다.
만료일 전에 재등록하시면 계속해서 수업을 이어가실 수 있어요!

재등록 문의 또는 상담은 편하게 연락 주세요 🙏`;

  return { attendance, renewal };
}

export default function StudentCard({ student, onEdit, onDelete }: StudentCardProps) {
  const [showKakao, setShowKakao] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const rate = calculateAttendanceRate(student.attendanceLog);
  const remainingPercent = (student.remaining / student.plan) * 100;
  const { attendance, renewal } = buildKakaoMessage(student);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  let statusBadge = null;
  if (student.remaining <= 3) {
    statusBadge = <span className="bg-destructive text-white px-2 py-0.5 rounded text-xs">재등록 필요</span>;
  } else if (student.remaining <= 8) {
    statusBadge = <span className="bg-orange-500 text-white px-2 py-0.5 rounded text-xs">만료 임박</span>;
  }

  return (
    <Card className="hover:border-primary/50 transition-colors">
      <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            {student.name} {statusBadge}
          </CardTitle>
          <div className="text-sm text-muted-foreground mt-1">{student.phone}</div>
        </div>
        <div className="text-right">
          <span className="text-xs bg-muted px-2 py-1 rounded">{student.course}</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 text-sm mt-2">
          <div>
            <span className="text-muted-foreground block mb-1">잔여 횟수</span>
            <span className="font-bold text-lg">{student.remaining} / {student.plan}</span>
            <div className="w-full bg-muted h-1.5 mt-1 rounded-full overflow-hidden">
              <div className="bg-primary h-full" style={{ width: `${Math.min(100, Math.max(0, remainingPercent))}%` }} />
            </div>
          </div>
          <div>
            <span className="text-muted-foreground block mb-1">출석률</span>
            <span className="font-bold text-lg">{rate}%</span>
          </div>
          {student.classDays.length > 0 && (
            <div className="col-span-2 text-xs text-muted-foreground">
              수업 요일: <span className="font-semibold text-foreground">
                {student.classDays.map(d => DAY_LABELS[d]).join(", ")}요일
              </span>
            </div>
          )}
          <div className="col-span-2 text-xs border-t pt-2 mt-1">
            <span className="text-muted-foreground">유효기간:</span> {formatDate(student.startDate)} ~ {formatDate(student.expiryDate)}
          </div>
        </div>

        <div className="flex justify-between items-center mt-4">
          <button
            className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold hover:underline"
            onClick={() => setShowKakao(v => !v)}
            data-testid={`btn-kakao-toggle-${student.id}`}>
            <MessageCircle className="h-3.5 w-3.5" />
            카톡 문구
            {showKakao ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onEdit(student)}>수정</Button>
            <Button variant="ghost" size="sm"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => { if (window.confirm("정말 삭제하시겠습니까?")) onDelete(student.id); }}>
              삭제
            </Button>
          </div>
        </div>

        {showKakao && (
          <div className="mt-3 space-y-3 border-t pt-3">
            {[
              { key: "attendance", label: "수강권 안내 문구", text: attendance },
              { key: "renewal",    label: "재등록 안내 문구", text: renewal    },
            ].map(({ key, label, text }) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-muted-foreground">{label}</span>
                  <button
                    onClick={() => copyToClipboard(text, key)}
                    className="flex items-center gap-1 text-xs text-primary hover:underline font-semibold"
                    data-testid={`btn-copy-${key}-${student.id}`}>
                    {copiedKey === key
                      ? <><Check className="h-3 w-3 text-green-600" /><span className="text-green-600">복사됨!</span></>
                      : <><Copy className="h-3 w-3" />복사</>}
                  </button>
                </div>
                <pre className="text-xs bg-emerald-50 border border-emerald-100 rounded-lg p-3 whitespace-pre-wrap text-muted-foreground leading-relaxed font-sans">
                  {text}
                </pre>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
