import React, { useState, useEffect } from "react";
import { Student } from "../types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "../lib/utils";

interface StudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student?: Student | null;
  onSave: (student: Student) => void;
}

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

const defaultStudent: Partial<Student> = {
  name: "",
  phone: "",
  pin: "",
  course: "더박스 스터디",
  plan: 16,
  remaining: 16,
  months: 2,
  startDate: new Date().toISOString().slice(0, 10),
  expiryDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  memo: "",
  classDays: [],
  lastAutoDeductedDate: "",
  holdsUsed: 0,
  sentAlerts: {},
  holdRequests: [],
  certificateRequests: [],
  attendanceLog: [],
};

export default function StudentDialog({ open, onOpenChange, student, onSave }: StudentDialogProps) {
  const [formData, setFormData] = useState<Partial<Student>>(defaultStudent);

  useEffect(() => {
    if (student) {
      setFormData({
        ...student,
        startDate: student.startDate?.slice(0, 10) ?? defaultStudent.startDate,
        expiryDate: student.expiryDate?.slice(0, 10) ?? defaultStudent.expiryDate,
      });
    } else {
      setFormData(defaultStudent);
    }
  }, [student, open]);

  const set = (field: keyof Student, value: unknown) =>
    setFormData(prev => ({ ...prev, [field]: value }));

  const toggleDay = (day: number) => {
    const current = formData.classDays ?? [];
    const updated = current.includes(day)
      ? current.filter(d => d !== day)
      : [...current, day].sort();
    set("classDays", updated);
  };

  const handleSave = () => {
    if (!formData.name || !formData.phone || !formData.pin) {
      alert("이름, 전화번호, PIN 번호를 입력해주세요.");
      return;
    }
    onSave({
      ...defaultStudent,
      ...formData,
      id: formData.id || `s-${Date.now()}`,
    } as Student);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{student ? "회원 정보 수정" : "새 회원 등록"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>이름</Label>
              <Input value={formData.name || ""} onChange={e => set("name", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>PIN (4자리)</Label>
              <Input value={formData.pin || ""} maxLength={4}
                onChange={e => set("pin", e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>전화번호</Label>
            <Input value={formData.phone || ""} placeholder="010-0000-0000"
              onChange={e => set("phone", e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>수강 코스</Label>
              <Select value={formData.course} onValueChange={v => set("course", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="더박스 스터디">더박스 스터디</SelectItem>
                  <SelectItem value="더박스 아카데미">더박스 아카데미</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>등록 횟수</Label>
              <Select value={String(formData.plan)} onValueChange={v => set("plan", Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="8">월 8회</SelectItem>
                  <SelectItem value="16">월 16회</SelectItem>
                  <SelectItem value="24">월 24회</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>잔여 횟수</Label>
              <Input type="number" min={0} value={formData.remaining ?? 0}
                onChange={e => set("remaining", Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>등록 개월</Label>
              <Select value={String(formData.months)} onValueChange={v => set("months", Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1개월</SelectItem>
                  <SelectItem value="2">2개월</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>시작일</Label>
              <Input type="date" value={(formData.startDate ?? "").slice(0, 10)}
                onChange={e => set("startDate", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>만료일</Label>
              <Input type="date" value={(formData.expiryDate ?? "").slice(0, 10)}
                onChange={e => set("expiryDate", e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>정기 수업 요일</Label>
            <div className="flex gap-2">
              {DAYS.map((label, i) => {
                const selected = (formData.classDays ?? []).includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={cn(
                      "w-9 h-9 rounded-full text-sm font-bold border transition-colors",
                      selected
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-muted-foreground border-border hover:border-primary hover:text-primary"
                    )}
                    data-testid={`day-toggle-${i}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {(formData.classDays?.length ?? 0) > 0 && (
              <p className="text-xs text-muted-foreground">
                선택된 요일: {(formData.classDays ?? []).map(d => DAYS[d]).join(", ")}요일
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>메모</Label>
            <Input value={formData.memo || ""} placeholder="특이사항, 선호 수업 등"
              onChange={e => set("memo", e.target.value)} />
          </div>

        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>취소</Button>
          <Button onClick={handleSave}>저장</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
