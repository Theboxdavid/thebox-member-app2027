import React from "react";
import { WeeklyTopic } from "../types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, ExternalLink, Info } from "lucide-react";
import LearningShortcuts from "@/components/LearningShortcuts";
import GallerySection from "@/components/GallerySection";
import { GalleryPhoto } from "@/lib/storage";
import heroImage from "@assets/thebox-placeholder.svg";

interface DashboardProps {
  topic: WeeklyTopic;
  gallery: GalleryPhoto[];
  isAdmin: boolean;
  onAddPhoto: (photo: GalleryPhoto) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
}

export default function Dashboard({ topic, gallery, isAdmin, onAddPhoto, onDeletePhoto }: DashboardProps) {
  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      
      <div className="rounded-xl shadow-md relative overflow-hidden h-64 md:h-72">
        <img
          src={heroImage}
          alt="더박스 멤버들"
          className="absolute inset-0 w-full h-full object-cover object-[center_48%] scale-95"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-transparent" />
        <div className="relative z-10 h-full flex flex-col justify-center px-8">
          <p className="text-primary text-sm font-bold uppercase tracking-widest mb-2">Language · Community · Culture</p>
          <h1 className="text-3xl md:text-4xl font-black text-white mb-2 leading-tight">
            더박스 멤버들을 위한<br />전용 포털입니다
          </h1>
          <p className="text-white/70 text-sm max-w-sm">
            이번 주 스터디 수업 주제를 미리 확인하고, 내 출석과 수강권을 관리하세요.
          </p>
        </div>
      </div>

      <LearningShortcuts />

      <div className="grid md:grid-cols-2 gap-6">
        {topic.sessions.map((session, i) => (
          <Card key={i} className="border-border shadow-sm flex flex-col">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-primary/10 text-primary text-xs font-bold px-2 py-1 rounded">Session {i + 1}</span>
              </div>
              <CardTitle className="text-xl leading-tight">{session.title}</CardTitle>
              <CardDescription className="text-sm mt-2">{session.desc}</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-6">
              
              <div>
                <h4 className="font-bold text-sm text-muted-foreground uppercase mb-3 flex items-center">
                  <span className="w-4 h-4 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] mr-2">V</span>
                  Vocabulary
                </h4>
                <ul className="space-y-2">
                  {session.words.map((word, wIdx) => (
                    <li key={wIdx} className="flex justify-between items-center text-sm pb-2 border-b border-border/50 last:border-0 last:pb-0">
                      <span className="font-semibold text-foreground">{word[0]}</span>
                      <span className="text-muted-foreground">{word[1]}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div>
                <h4 className="font-bold text-sm text-muted-foreground uppercase mb-3 flex items-center">
                  <span className="w-4 h-4 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] mr-2">P</span>
                  Key Phrases
                </h4>
                <ul className="space-y-3">
                  {session.phrases.map((phrase, pIdx) => (
                    <li key={pIdx} className="text-sm bg-muted/50 p-3 rounded-md">
                      <div className="font-semibold text-foreground mb-1">"{phrase[0]}"</div>
                      <div className="text-muted-foreground text-xs">{phrase[1]}</div>
                    </li>
                  ))}
                </ul>
              </div>

            </CardContent>
            <CardFooter className="pt-4 border-t">
               <Button variant="ghost" className="w-full text-primary hover:text-primary hover:bg-primary/10" asChild>
                 <a href={session.pdf} target="_blank" rel="noreferrer">
                   PDF 보기 <ExternalLink className="ml-2 h-4 w-4" />
                 </a>
               </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center text-primary">
              <Calendar className="mr-2 h-5 w-5" />
              Upcoming Event
            </CardTitle>
          </CardHeader>
          <CardContent>
            <h3 className="text-lg font-bold mb-2">{topic.event.title}</h3>
            <p className="text-sm leading-6 whitespace-pre-line text-muted-foreground mb-4">{topic.event.desc}</p>
            <div className="text-sm font-medium bg-white px-3 py-2 rounded-md inline-block shadow-sm">
              일시: {topic.event.date}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-5 w-5" />
              수강 및 홀딩 안내
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-4">
            <div className="space-y-1">
              <h4 className="font-bold text-foreground">홀딩 시스템 (The Box Pass)</h4>
              <ul className="list-disc pl-5 text-muted-foreground space-y-1">
                <li>더박스 스터디: 월 2회 홀딩 가능</li>
                <li>더박스 아카데미: 월 1회 홀딩 가능</li>
                <li>홀딩 신청은 클래스 시작 전날 자정까지 가능합니다.</li>
              </ul>
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-foreground">출석 확인서</h4>
              <p className="text-muted-foreground">회사 제출용 출석 확인서가 필요하신 분은 '출석·수강권' 메뉴에서 신청해주세요. (관리자 승인 후 발급)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="border-t border-border pt-8">
        <GallerySection
          photos={gallery}
          isAdmin={isAdmin}
          onAdd={onAddPhoto}
          onDelete={onDeletePhoto}
        />
      </div>

    </div>
  );
}
