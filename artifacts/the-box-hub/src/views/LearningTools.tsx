import React from 'react';
import {BookOpen, Youtube, Headphones} from 'lucide-react';
import {Card, CardContent} from '@/components/ui/card';
import LearningShortcuts from '@/components/LearningShortcuts';

export default function LearningTools() {
  return <div className="w-full min-w-0 max-w-6xl mx-auto space-y-6" data-testid="learning-tools-page">
    <Card className="overflow-hidden rounded-2xl border-border/70 border-t-4 border-t-primary shadow-sm"><CardContent className="p-5 md:p-7 flex items-start gap-4"><div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BookOpen className="h-7 w-7" aria-hidden="true" /></div><div><p className="text-xs font-bold tracking-widest text-primary mb-2">THE BOX · LEARNING</p><h1 className="text-2xl md:text-3xl font-bold">보카·영상학습</h1><p className="mt-3 text-base text-muted-foreground leading-relaxed">단어를 익히고, 영상 속 표현으로 한 번 더.<br className="sm:hidden" /> 더박스에서 만든 학습 도구를 함께 사용해보세요.</p></div></CardContent></Card>
    <LearningShortcuts compact={false} showHeading={false} />
    <Card className="rounded-2xl border-border/70 bg-muted/20 shadow-sm"><CardContent className="p-5 md:p-6"><h2 className="text-lg font-bold flex items-center gap-2"><Headphones className="h-5 w-5 text-primary" aria-hidden="true" />이렇게 함께 학습해보세요</h2><div className="grid md:grid-cols-2 gap-5 mt-5"><div className="flex items-start gap-3"><BookOpen className="h-5 w-5 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" /><div><h3 className="font-semibold">단어장으로 뜻 익히기</h3><p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">수업에서 배운 단어를 보카에서 확인하고, 다시 보고 싶은 표현을 복습하세요.</p></div></div><div className="flex items-start gap-3"><Youtube className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" /><div><h3 className="font-semibold">영상으로 쓰임 확인하기</h3><p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">같은 단어를 영상 검색 도구에 입력해보고, 실제로 어떻게 말하는지 들어보세요.</p></div></div></div><p className="mt-5 pt-4 border-t border-border/60 text-sm text-muted-foreground">학습 도구는 새 탭에서 열립니다. 학습 후 멤버 웹앱 탭으로 돌아오면 수강권과 홀딩을 계속 확인할 수 있어요.</p></CardContent></Card>
  </div>;
}
