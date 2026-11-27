import { Student, WeeklyTopic } from "../types";

export const DEFAULT_TOPIC: WeeklyTopic = {
  sessions: [
    {
      title: "Coachella 2026 Music Festival Experience",
      desc: "Discussing the cultural impact and experiences of the world's most famous music festival.",
      pdf: "assets/topics/coachella-2026.pdf",
      words: [
        ["Lineup", "라인업 (출연진)"],
        ["Headliner", "헤드라이너 (주요 출연자)"],
        ["Atmosphere", "분위기"],
        ["Unforgettable", "잊을 수 없는"],
        ["Exhausted", "기진맥진한"]
      ],
      phrases: [
        ["I can't wait to see the lineup.", "라인업이 너무 기대돼요."],
        ["The atmosphere was absolutely electric.", "분위기가 정말 열광적이었어요."],
        ["It was an unforgettable experience.", "잊을 수 없는 경험이었어요."]
      ]
    },
    {
      title: "Many People Will Be Overweight in 2050",
      desc: "Exploring future health trends, dietary habits, and the global obesity epidemic.",
      pdf: "assets/topics/overweight-2050.pdf",
      words: [
        ["Overweight", "과체중의"],
        ["Epidemic", "유행병, 확산"],
        ["Sedentary", "주로 앉아서 지내는"],
        ["Nutritious", "영양분이 많은"],
        ["Portion", "1인분"]
      ],
      phrases: [
        ["We need to adopt healthier habits.", "우리는 더 건강한 습관을 들여야 합니다."],
        ["Leading a sedentary lifestyle is dangerous.", "주로 앉아서 생활하는 것은 위험합니다."],
        ["Portion control is key to losing weight.", "식사량 조절이 체중 감량의 핵심입니다."]
      ]
    }
  ],
  event: {
    title: "더박스 English Party - Coming Soon",
    desc: "Join us for our upcoming English party! Network, practice English, and have fun with fellow members.",
    date: "2026-10-31"
  }
};

// Student records are provided by the authenticated server, never embedded in this public source.
export const DEMO_STUDENTS: Student[] = [];
