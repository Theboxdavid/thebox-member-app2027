import React, { useState } from "react";
import { Student } from "../types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getDayName, formatDate } from "../lib/utils";

interface TodayAttendanceProps {
  students: Student[];
  onUpdateStudent: (student: Student) => void;
}

export default function TodayAttendance({ students, onUpdateStudent }: TodayAttendanceProps) {
  const today = new Date();
  const currentDayIndex = today.getDay();
  const [selectedDay, setSelectedDay] = useState<number>(currentDayIndex);

  const days = [1, 2, 3, 4, 6, 0];

  const scheduledStudents = students.filter(s => s.classDays.includes(selectedDay));

  const handleMarkAttendance = (student: Student, status: "present" | "absent" | "hold") => {
    const todayStr = new Date().toISOString().split('T')[0];
    const existingIndex = student.attendanceLog.findIndex(e => e.date.startsWith(todayStr));
    let updatedLog = [...student.attendanceLog];
    let updatedRemaining = student.remaining;

    if (existingIndex >= 0) {
      const oldStatus = updatedLog[existingIndex].status;
      updatedLog[existingIndex].status = status;
      if (oldStatus === "present" && status !== "present") {
        updatedRemaining += 1;
      } else if (oldStatus !== "present" && status === "present") {
        updatedRemaining -= 1;
      }
    } else {
      updatedLog.unshift({
        id: `att-${Date.now()}`,
        date: new Date().toISOString(),
        status,
        note: ""
      });
      if (status === "present") {
        updatedRemaining -= 1;
      }
    }

    onUpdateStudent({
      ...student,
      attendanceLog: updatedLog,
      remaining: Math.max(0, updatedRemaining)
    });
  };

  const getTodayStatus = (student: Student) => {
    const todayStr = new Date().toISOString().split('T')[0];
    return student.attendanceLog.find(e => e.date.startsWith(todayStr))?.status;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-2xl font-bold">오늘 출석부</h2>
        <p className="text-muted-foreground mt-1">요일별 수강생을 확인하고 출석을 관리하세요.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {days.map(day => (
          <Button
            key={day}
            variant={selectedDay === day ? "default" : "outline"}
            onClick={() => setSelectedDay(day)}
            className={selectedDay === day ? "bg-primary" : ""}
          >
            {day === currentDayIndex ? "오늘 (" : ""}{getDayName(day)}{day === currentDayIndex ? ")" : ""}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{getDayName(selectedDay)}요일 수강생 ({scheduledStudents.length}명)</CardTitle>
        </CardHeader>
        <CardContent>
          {scheduledStudents.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              해당 요일에 등록된 수강생이 없습니다.
            </div>
          ) : (
            <div className="space-y-4">
              {scheduledStudents.map(student => {
                const status = getTodayStatus(student);
                return (
                  <div key={student.id} className="flex flex-col sm:flex-row items-center justify-between p-4 bg-muted/30 rounded-lg border">
                    <div className="mb-4 sm:mb-0">
                      <div className="font-bold text-lg">{student.name}</div>
                      <div className="text-sm text-muted-foreground">{student.course} · 잔여 {student.remaining}회</div>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <Button
                        variant={status === "present" ? "default" : "outline"}
                        className={status === "present" ? "bg-green-600 hover:bg-green-700 flex-1 sm:flex-none" : "flex-1 sm:flex-none"}
                        onClick={() => handleMarkAttendance(student, "present")}
                      >
                        출석
                      </Button>
                      <Button
                        variant={status === "absent" ? "default" : "outline"}
                        className={status === "absent" ? "bg-red-600 hover:bg-red-700 flex-1 sm:flex-none" : "flex-1 sm:flex-none"}
                        onClick={() => handleMarkAttendance(student, "absent")}
                      >
                        결석
                      </Button>
                      <Button
                        variant={status === "hold" ? "default" : "outline"}
                        className={status === "hold" ? "bg-gray-600 hover:bg-gray-700 flex-1 sm:flex-none" : "flex-1 sm:flex-none"}
                        onClick={() => handleMarkAttendance(student, "hold")}
                      >
                        홀딩
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
