import React from "react";
import { AttendanceEntry } from "../types";
import { formatDate } from "../lib/utils";

export default function AttendanceLog({ entries }: { entries: AttendanceEntry[] }) {
  if (entries.length === 0) {
    return <div className="text-center text-muted-foreground py-8">출석 기록이 없습니다.</div>;
  }

  const sortedEntries = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const getStatusDisplay = (status: AttendanceEntry["status"]) => {
    switch (status) {
      case "present":
        return <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-bold">출석</span>;
      case "absent":
        return <span className="bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-bold">결석</span>;
      case "hold":
        return <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded text-xs font-bold">홀딩</span>;
    }
  };

  return (
    <div className="space-y-4">
      {sortedEntries.map((entry) => (
        <div key={entry.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border">
          <div>
            <div className="font-medium">{formatDate(entry.date)}</div>
            {entry.note && <div className="text-xs text-muted-foreground mt-1">{entry.note}</div>}
          </div>
          <div>{getStatusDisplay(entry.status)}</div>
        </div>
      ))}
    </div>
  );
}
