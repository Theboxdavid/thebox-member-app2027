import React from 'react';
import {BookOpen, Youtube, CheckCircle2} from 'lucide-react';
import {Card, CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {learningTools} from '@/lib/learning-tools';

export default function LearningShortcuts({compact=true,showHeading=true}:{compact?:boolean;showHeading?:boolean}) {
  return <section className="space-y-4" aria-label="보카와 영상 학습 바로가기" data-testid="learning-shortcuts">
    {showHeading&&<div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-bold">보카·영상학습</h2><p className="text-sm text-muted-foreground mt-1">더박스 학습 도구를 바로 이용하세요.</p></div><span className="text-sm text-muted-foreground">새 탭에서 열립니다</span></div>}
    <div className="grid md:grid-cols-2 gap-4">{learningTools.map(tool=>{
      const vocabulary=tool.id==='vocabulary',Icon=vocabulary?BookOpen:Youtube;
      return <Card key={tool.id} className={`min-w-0 overflow-hidden rounded-2xl border-border/70 shadow-sm border-t-4 ${vocabulary?'border-t-indigo-500':'border-t-primary'}`}>
        <CardContent className={`flex h-full flex-col ${compact?'p-5':'p-6 md:p-7'}`}>
          <div className="flex items-start gap-3"><div className={`rounded-xl p-3 shrink-0 ${vocabulary?'bg-indigo-50 text-indigo-700':'bg-primary/10 text-primary'}`}><Icon className="h-6 w-6" aria-hidden="true" /></div><div className="min-w-0"><p className={`text-xs font-bold tracking-widest ${vocabulary?'text-indigo-700':'text-primary'}`}>{tool.eyebrow}</p><h3 className="mt-1 text-lg font-bold">{tool.title}</h3></div></div>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{tool.description}</p>
          {!compact&&<ul className="mt-5 space-y-3 text-sm text-muted-foreground">{tool.tips.map(tip=><li key={tip} className="flex items-start gap-2"><CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${vocabulary?'text-indigo-600':'text-primary'}`} aria-hidden="true" /><span>{tip}</span></li>)}</ul>}
          <div className="mt-auto pt-5"><Button asChild className={`w-full rounded-xl min-h-12 text-sm ${vocabulary?'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700':''}`}><a href={tool.href} target="_blank" rel="noopener noreferrer" aria-label={`${tool.button} (새 탭)`} data-testid={`learning-link-${tool.id}`}><Icon className="h-4 w-4" aria-hidden="true" />{tool.button}</a></Button></div>
        </CardContent>
      </Card>;
    })}</div>
  </section>;
}
