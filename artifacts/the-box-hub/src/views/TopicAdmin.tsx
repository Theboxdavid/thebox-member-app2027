import React, { useState } from "react";
import { WeeklyTopic } from "../types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Save } from "lucide-react";

interface TopicAdminProps {
  topic: WeeklyTopic;
  revision: number|null;
  setTopic: (topic: WeeklyTopic,revision:number|null) => Promise<number>;
}

export default function TopicAdmin({ topic, revision, setTopic }: TopicAdminProps) {
  const [localTopic, setLocalTopic] = useState<WeeklyTopic>(topic);

  const [baseRevision,setBaseRevision]=useState(revision);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const handleSave=async()=>{
    if(busy)return;setBusy(true);setError("");setMessage("");
    try{const next=await setTopic(localTopic,baseRevision);setBaseRevision(next);setMessage("모든 회원에게 공유되는 수업 주제와 이벤트를 저장했습니다.");}
    catch(e){setError(e instanceof Error?e.message:"주제를 저장하지 못했습니다.");}finally{setBusy(false);}
  };

  const updateSession = (index: number, field: string, value: any) => {
    const newSessions = [...localTopic.sessions];
    newSessions[index] = { ...newSessions[index], [field]: value };
    setLocalTopic({ ...localTopic, sessions: newSessions });
  };

  const updateEvent = (field: string, value: string) => {
    setLocalTopic({ ...localTopic, event: { ...localTopic.event, [field]: value } });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">주제 관리</h2>
          <p className="text-muted-foreground mt-1">이번 주 대시보드에 노출될 클래스 주제와 이벤트를 설정합니다.</p>
        </div>
        <Button disabled={busy} onClick={handleSave} className="bg-primary text-white">
          <Save className="mr-2 h-4 w-4" /> {busy?"저장 중…":"변경사항 저장"}
        </Button>
      </div>

      {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
      <div className="flex flex-wrap gap-3 items-center text-sm text-muted-foreground"><span>{baseRevision!==revision?"다른 곳에서 공유 내용이 변경되었습니다. 최신 내용을 확인해주세요.":"저장하면 다른 기기와 회원 화면에도 반영됩니다."}</span><Button variant="outline" disabled={busy} onClick={()=>{setLocalTopic(topic);setBaseRevision(revision);setError("");setMessage("");}}>최신 내용 불러오기</Button></div>
      <div className="grid lg:grid-cols-2 gap-6">
        {localTopic.sessions.map((session, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle>Session {i + 1}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>주제 제목</Label>
                <Input disabled={busy}
                  value={session.title}
                  onChange={e => updateSession(i, 'title', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>설명</Label>
                <Textarea disabled={busy}
                  value={session.desc}
                  onChange={e => updateSession(i, 'desc', e.target.value)}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>PDF 링크</Label>
                <Input disabled={busy}
                  value={session.pdf}
                  onChange={e => updateSession(i, 'pdf', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Event 설정</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>이벤트 제목</Label>
              <Input disabled={busy}
                value={localTopic.event.title}
                onChange={e => updateEvent('title', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>이벤트 날짜</Label>
              <Input disabled={busy}
                value={localTopic.event.date}
                onChange={e => updateEvent('date', e.target.value)}
                type="date"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>이벤트 설명</Label>
            <Textarea disabled={busy}
              value={localTopic.event.desc}
              onChange={e => updateEvent('desc', e.target.value)}
              rows={2}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
