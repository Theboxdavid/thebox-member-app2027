import React, { useState } from "react";
import { Notice } from "../types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pin, Plus, Trash2, X, Megaphone } from "lucide-react";
import { formatDate } from "../lib/utils";

interface Props {
  notices: Notice[];
  setNotices: (n: Notice[]) => Promise<void>;
  isAdmin: boolean;
}

export default function NoticeBoard({ notices, setNotices, isAdmin }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [pinned, setPinned] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  const sorted = [...notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const n: Notice = {
      id: `n-${Date.now()}`,
      title: title.trim(),
      content: content.trim(),
      pinned,
      createdAt: new Date().toISOString(),
    };
    if(busy)return;setBusy(true);setError("");
    try{await setNotices([n,...notices]);setTitle("");setContent("");setPinned(false);setShowForm(false);}
    catch(e){setError(e instanceof Error?e.message:"공지를 저장하지 못했습니다.");}finally{setBusy(false);}
  };

  const deleteNotice = async(id:string)=>{
    if(busy||!window.confirm("공지사항을 삭제하시겠습니까?"))return;setBusy(true);setError("");
    try{await setNotices(notices.filter(n=>n.id!==id));}catch(e){setError(e instanceof Error?e.message:"삭제하지 못했습니다.");}finally{setBusy(false);}
  };
  const togglePin=async(id:string)=>{
    if(busy)return;setBusy(true);setError("");try{await setNotices(notices.map(n=>n.id===id?{...n,pinned:!n.pinned}:n));}catch(e){setError(e instanceof Error?e.message:"저장하지 못했습니다.");}finally{setBusy(false);}
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">공지사항</h2>
          <p className="text-muted-foreground mt-1">더박스 학원 공지 및 안내사항입니다.</p>
        </div>
        {isAdmin && !showForm && (
          <Button onClick={() => setShowForm(true)} data-testid="button-new-notice">
            <Plus className="mr-2 h-4 w-4" /> 공지 작성
          </Button>
        )}
      </div>

      {error&&<p role="alert" className="rounded-xl bg-red-50 border border-red-100 text-red-700 p-4 text-sm">{error}</p>}
      {isAdmin && showForm && (
        <Card className="shadow-sm border-primary/30">
          <CardContent className="pt-5 pb-5">
            <div className="flex justify-between items-center mb-4">
              <p className="font-bold text-sm">새 공지사항 작성</p>
              <button disabled={busy} onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">제목</Label>
                <Input disabled={busy} placeholder="공지 제목을 입력하세요" value={title}
                  onChange={e => setTitle(e.target.value)} data-testid="input-notice-title" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">내용</Label>
                <textarea disabled={busy}
                  className="w-full min-h-[120px] rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="공지 내용을 입력하세요"
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  data-testid="input-notice-content"
                />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input disabled={busy} type="checkbox" className="w-4 h-4 accent-primary" checked={pinned}
                  onChange={e => setPinned(e.target.checked)} />
                상단 고정
              </label>
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" disabled={busy} className="flex-1" onClick={() => setShowForm(false)}>취소</Button>
                <Button type="submit" disabled={busy} className="flex-1" data-testid="button-submit-notice">{busy?"저장 중…":"등록"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {sorted.length === 0 ? (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
            <Megaphone className="h-10 w-10 opacity-25" />
            <p className="text-sm">등록된 공지사항이 없습니다.</p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-2">
          {sorted.map(notice => {
            const isOpen = expandedId === notice.id;
            return (
              <li key={notice.id}>
                <Card className={`shadow-sm transition-shadow hover:shadow-md cursor-pointer ${notice.pinned ? "border-primary/40 bg-primary/5" : ""}`}
                  data-testid={`notice-item-${notice.id}`}>
                  <CardContent className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3"
                      onClick={() => setExpandedId(isOpen ? null : notice.id)}>
                      <div className="flex items-center gap-2 min-w-0">
                        {notice.pinned && <Pin className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
                        <span className="font-semibold text-sm leading-snug">{notice.title}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">{formatDate(notice.createdAt)}</span>
                        {isAdmin && (
                          <>
                            <button
                              onClick={e => { e.stopPropagation(); togglePin(notice.id); }}
                              className={`text-xs px-2 py-0.5 rounded border transition-colors ${notice.pinned ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary hover:text-primary"}`}
                              title={notice.pinned ? "고정 해제" : "상단 고정"}
                              disabled={busy} data-testid={`btn-pin-${notice.id}`}>
                              {notice.pinned ? "고정됨" : "고정"}
                            </button>
                            <button onClick={e => { e.stopPropagation(); deleteNotice(notice.id); }}
                              className="text-muted-foreground hover:text-destructive transition-colors"
                              disabled={busy} data-testid={`btn-delete-notice-${notice.id}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="mt-3 pt-3 border-t border-border text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                        {notice.content}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
