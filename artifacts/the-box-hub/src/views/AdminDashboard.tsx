import React, { useState } from "react";
import { Student } from "../types";
import StudentCard from "../components/StudentCard";
import StudentDialog from "../components/StudentDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateAttendanceRate } from "../lib/utils";
import { Plus, Search, RefreshCw, AlertTriangle } from "lucide-react";
import { resetDemoData } from "../lib/storage";

interface AdminDashboardProps {
  students: Student[];
  setStudents: (students: Student[]) => void;
}

export default function AdminDashboard({ students, setStudents }: AdminDashboardProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const totalStudents = students.length;
  const avgAttendance = students.length > 0
    ? Math.round(students.reduce((acc, s) => acc + calculateAttendanceRate(s.attendanceLog), 0) / students.length)
    : 0;
  const renewalNeeded = students.filter(s => s.remaining <= 3).length;

  const filteredStudents = students.filter(s =>
    s.name.includes(searchTerm) || s.phone.includes(searchTerm)
  );

  const handleSaveStudent = (student: Student) => {
    if (editingStudent) {
      setStudents(students.map(s => s.id === student.id ? student : s));
    } else {
      setStudents([...students, student]);
    }
  };

  const handleDeleteStudent = (id: string) => {
    setStudents(students.filter(s => s.id !== id));
  };

  const openNewDialog = () => {
    setEditingStudent(null);
    setIsDialogOpen(true);
  };

  const handleResetData = () => {
    if (window.confirm('데모 데이터로 초기화하시겠습니까? 모든 변경사항이 사라집니다.')) {
      resetDemoData();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">회원 관리 대시보드</h2>
          <p className="text-muted-foreground mt-1">전체 수강생 현황과 알림 관리를 진행합니다.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleResetData}>
            <RefreshCw className="mr-2 h-4 w-4" /> 데모 초기화
          </Button>
          <Button onClick={openNewDialog}>
            <Plus className="mr-2 h-4 w-4" /> 회원 등록
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Search className="h-6 w-6" />
          </div>
          <div>
            <div className="text-3xl font-black text-foreground">{totalStudents}</div>
            <div className="text-sm text-muted-foreground font-medium">전체 수강생</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600">
            <RefreshCw className="h-6 w-6" />
          </div>
          <div>
            <div className="text-3xl font-black text-foreground">{avgAttendance}%</div>
            <div className="text-sm text-muted-foreground font-medium">평균 출석률</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-red-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <div className="text-3xl font-black text-foreground">{renewalNeeded}</div>
            <div className="text-sm text-muted-foreground font-medium">재등록 임박 회원 (잔여 3회 이하)</div>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-border shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold">수강생 목록</h3>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="이름 또는 전화번호 검색"
              className="pl-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStudents.map(student => (
            <StudentCard
              key={student.id}
              student={student}
              onEdit={(s) => { setEditingStudent(s); setIsDialogOpen(true); }}
              onDelete={handleDeleteStudent}
            />
          ))}
          {filteredStudents.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              검색 결과가 없습니다.
            </div>
          )}
        </div>
      </div>

      <StudentDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        student={editingStudent}
        onSave={handleSaveStudent}
      />
    </div>
  );
}
