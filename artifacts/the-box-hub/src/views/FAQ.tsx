import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronDown, ChevronRight, Plus, Trash2, X, HelpCircle } from "lucide-react";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const STORAGE_KEY = "thebox-faq-v1";

const DEFAULT_FAQ: FAQItem[] = [
  {
    id: "f1",
    category: "수강 안내",
    question: "수업은 어떻게 진행되나요?",
    answer: "더박스는 소수 정예 그룹 수업으로 진행됩니다. 원어민 또는 전문 강사와 함께 실제 대화 중심으로 수업이 이루어지며, 매주 새로운 주제로 어휘·표현·회화를 함께 학습합니다.",
  },
  {
    id: "f2",
    category: "수강 안내",
    question: "더박스 스터디와 아카데미의 차이는 무엇인가요?",
    answer: "더박스 스터디는 자유로운 분위기의 회화 중심 과정이며, 더박스 아카데미는 보다 체계적인 커리큘럼으로 오픽·토익스피킹 등 시험 대비까지 포함하는 심화 과정입니다.",
  },
  {
    id: "f3",
    category: "홀딩 & 결석",
    question: "홀딩은 어떻게 신청하나요?",
    answer: "포털 '출석·수강권' 메뉴에서 수강생 로그인 후 '홀딩 신청' 버튼을 눌러 날짜와 사유를 입력하시면 됩니다. 홀딩 신청은 수업 시작 전날 자정까지 가능합니다.",
  },
  {
    id: "f4",
    category: "홀딩 & 결석",
    question: "홀딩 가능 횟수는 몇 회인가요?",
    answer: "더박스 스터디는 월 2회, 더박스 아카데미는 월 1회 홀딩이 가능합니다. (2개월 수강권 기준 각각 4회, 2회) 홀딩 처리된 수업은 수강권에서 차감되지 않습니다.",
  },
  {
    id: "f5",
    category: "홀딩 & 결석",
    question: "당일 취소나 노쇼는 어떻게 처리되나요?",
    answer: "당일 취소 또는 무단 결석의 경우 홀딩으로 처리되지 않으며, 수강권 횟수에서 차감됩니다. 부득이한 경우 사전에 꼭 연락 주세요.",
  },
  {
    id: "f7",
    category: "수강권 & 결제",
    question: "출석 확인서(수강증)는 어떻게 받을 수 있나요?",
    answer: "포털 '출석·수강권' 메뉴에서 수강생 로그인 후 '수강증 신청하기' 버튼을 누르시면 됩니다. 관리자 확인 후 1~2 영업일 내 발급됩니다.",
  },
  {
    id: "f8",
    category: "기타",
    question: "PDF 수업 자료는 어디서 받나요?",
    answer: "메인 대시보드의 이번 주 스터디 수업 주제 카드 하단 'PDF 보기' 버튼을 통해 확인하실 수 있습니다. 수업 당일 또는 전날부터 열람 가능합니다.",
  },
  {
    id: "f9",
    category: "기타",
    question: "클럽 활동에 참여하려면 어떻게 하나요?",
    answer: "'클럽 활동' 메뉴에서 원하는 클럽을 확인 후 카카오톡 오픈채팅 링크로 참여하시면 됩니다. 일부 클럽은 준비 중이며 운영 시작 시 공지사항을 통해 안내드립니다.",
  },
];

function loadFAQ(): FAQItem[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : DEFAULT_FAQ;
  } catch {
    return DEFAULT_FAQ;
  }
}

function saveFAQ(items: FAQItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

const CATEGORIES = ["수강 안내", "홀딩 & 결석", "수강권 & 결제", "기타"];

interface Props {
  isAdmin: boolean;
}

export default function FAQ({ isAdmin }: Props) {
  const [items, setItems] = useState<FAQItem[]>(loadFAQ);
  const [openId, setOpenId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("전체");
  const [showForm, setShowForm] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);

  const update = (updated: FAQItem[]) => { setItems(updated); saveFAQ(updated); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    const item: FAQItem = {
      id: `faq-${Date.now()}`,
      question: question.trim(),
      answer: answer.trim(),
      category,
    };
    update([...items, item]);
    setQuestion(""); setAnswer(""); setCategory(CATEGORIES[0]);
    setShowForm(false);
  };

  const deleteItem = (id: string) => {
    if (window.confirm("이 Q&A를 삭제하시겠습니까?")) {
      update(items.filter(i => i.id !== id));
    }
  };

  const allCategories = ["전체", ...CATEGORIES];
  const filtered = activeCategory === "전체"
    ? items
    : items.filter(i => i.category === activeCategory);

  const grouped: Record<string, FAQItem[]> = {};
  filtered.forEach(item => {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">FAQ</p>
          <h2 className="text-3xl font-black text-foreground">자주 묻는 질문</h2>
          <p className="text-muted-foreground mt-2">더박스 수강에 관해 자주 묻는 내용을 모았습니다.</p>
        </div>
        {isAdmin && !showForm && (
          <Button onClick={() => setShowForm(true)} data-testid="button-new-faq">
            <Plus className="mr-2 h-4 w-4" /> Q&A 추가
          </Button>
        )}
      </div>

      {/* Admin form */}
      {isAdmin && showForm && (
        <Card className="shadow-sm border-primary/30">
          <CardContent className="pt-5 pb-5">
            <div className="flex justify-between items-center mb-4">
              <p className="font-bold text-sm">새 Q&A 추가</p>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">카테고리</Label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">질문</Label>
                <Input placeholder="자주 묻는 질문을 입력하세요" value={question}
                  onChange={e => setQuestion(e.target.value)} data-testid="input-faq-question" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">답변</Label>
                <textarea
                  className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="답변 내용을 입력하세요"
                  value={answer}
                  onChange={e => setAnswer(e.target.value)}
                  data-testid="input-faq-answer"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowForm(false)}>취소</Button>
                <Button type="submit" className="flex-1" data-testid="button-submit-faq">등록</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Category filter */}
      <div className="flex flex-wrap gap-2">
        {allCategories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors
              ${activeCategory === cat
                ? "bg-primary text-white border-primary"
                : "bg-white text-muted-foreground border-border hover:border-primary hover:text-primary"}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* FAQ list */}
      {filtered.length === 0 ? (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
            <HelpCircle className="h-10 w-10 opacity-25" />
            <p className="text-sm">등록된 Q&A가 없습니다.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, catItems]) => (
            <div key={cat}>
              {activeCategory === "전체" && (
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 px-1">
                  {cat}
                </h3>
              )}
              <ul className="space-y-2">
                {catItems.map(item => {
                  const isOpen = openId === item.id;
                  return (
                    <li key={item.id}>
                      <Card className="shadow-sm overflow-hidden">
                        <button
                          className="w-full text-left px-5 py-4 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
                          onClick={() => setOpenId(isOpen ? null : item.id)}
                          data-testid={`faq-toggle-${item.id}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-primary font-black text-lg flex-shrink-0">Q</span>
                            <span className="font-semibold text-sm text-foreground leading-snug">{item.question}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {isAdmin && (
                              <span
                                role="button"
                                onClick={e => { e.stopPropagation(); deleteItem(item.id); }}
                                className="text-muted-foreground hover:text-destructive transition-colors p-1"
                                data-testid={`btn-delete-faq-${item.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </span>
                            )}
                            {isOpen
                              ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                          </div>
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-5 pt-1 border-t border-border/50 bg-muted/20">
                            <div className="flex gap-3">
                              <span className="text-muted-foreground font-black text-lg flex-shrink-0">A</span>
                              <p className="text-sm text-muted-foreground leading-relaxed pt-0.5">{item.answer}</p>
                            </div>
                          </div>
                        )}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
