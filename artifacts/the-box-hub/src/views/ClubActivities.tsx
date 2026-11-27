import React from "react";
import { ArrowRight } from "lucide-react";

interface ClubInfo {
  id: string;
  nameKo: string;
  nameEn: string;
  imageUrl: string;
  status: string;
  schedule: string;
  location?: string;
  distance?: string;
  target?: string;
  kakaoLink?: string;
  comingSoon: boolean;
}

const CLUBS: ClubInfo[] = [
  {
    id: "boardgame",
    nameKo: "보드게임 클럽",
    nameEn: "Board Game Club",
    imageUrl: "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=900&q=80",
    status: "창원점 운영 준비중",
    schedule: "추후 안내",
    location: "추후 안내",
    comingSoon: true,
  },
  {
    id: "running",
    nameKo: "더박스 러닝크루 'TRACK'",
    nameEn: "TheBox Running Crew",
    imageUrl: "https://images.unsplash.com/photo-1571008887538-b36bb32f4571?w=900&q=80",
    status: "투표로 결정",
    schedule: "투표로 결정",
    distance: "5km 내외",
    target: "더박스 멤버라면",
    kakaoLink: "#",
    comingSoon: false,
  },
  {
    id: "hiking",
    nameKo: "하이킹 클럽",
    nameEn: "Hiking Club",
    imageUrl: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=900&q=80",
    status: "창원점 운영 준비중",
    schedule: "추후 안내",
    location: "추후 안내",
    comingSoon: true,
  },
];

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 text-sm">
      <span className="flex-shrink-0 w-4 text-center">{icon}</span>
      <span className="text-muted-foreground w-8 flex-shrink-0">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function ClubButton({ club }: { club: ClubInfo }) {
  if (club.comingSoon) {
    return (
      <button
        disabled
        className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-bold opacity-90 cursor-not-allowed"
      >
        준비중
      </button>
    );
  }
  return (
    <a
      href={club.kakaoLink || "#"}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-sm font-bold transition-opacity hover:opacity-90"
      style={{ backgroundColor: "#FEE500", color: "#3A1D1D" }}
    >
      카카오톡 오픈채팅 참여하기
      <ArrowRight className="h-4 w-4" />
    </a>
  );
}

function FeaturedCard({ club }: { club: ClubInfo }) {
  return (
    <div className="rounded-xl overflow-hidden border border-border shadow-sm flex flex-col md:flex-row">
      <div className="relative md:w-[55%] h-52 md:h-auto flex-shrink-0">
        <img
          src={club.imageUrl}
          alt={club.nameKo}
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
          <span className="text-white text-xs font-bold tracking-wide">{club.nameEn}</span>
        </div>
      </div>
      <div className="bg-white flex flex-col justify-between p-6 flex-1">
        <div className="space-y-4">
          <div>
            <h3 className="text-xl font-black text-foreground">{club.nameKo}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{club.nameEn}</p>
          </div>
          <div className="space-y-2.5">
            <InfoRow icon="🎭" label="상태" value={club.status} />
            <InfoRow icon="📅" label="일정" value={club.schedule} />
            {club.location && <InfoRow icon="📍" label="장소" value={club.location} />}
            {club.distance && <InfoRow icon="📏" label="거리" value={club.distance} />}
            {club.target   && <InfoRow icon="👥" label="대상" value={club.target} />}
          </div>
        </div>
        <div className="mt-6">
          <ClubButton club={club} />
        </div>
      </div>
    </div>
  );
}

function SmallCard({ club }: { club: ClubInfo }) {
  return (
    <div className="rounded-xl overflow-hidden border border-border shadow-sm flex flex-col">
      <div className="relative h-44 flex-shrink-0">
        <img
          src={club.imageUrl}
          alt={club.nameKo}
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
          <span className="text-white text-xs font-bold tracking-wide">{club.nameEn}</span>
        </div>
      </div>
      <div className="bg-white flex flex-col flex-1 p-5">
        <div className="mb-4">
          <h3 className="text-base font-black text-foreground leading-tight">{club.nameKo}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{club.nameEn}</p>
        </div>
        <div className="space-y-2 flex-1">
          <InfoRow icon="🎭" label="상태" value={club.status} />
          <InfoRow icon="📅" label="일정" value={club.schedule} />
          {club.location && <InfoRow icon="📍" label="장소" value={club.location} />}
          {club.distance && <InfoRow icon="📏" label="거리" value={club.distance} />}
          {club.target   && <InfoRow icon="👥" label="대상" value={club.target} />}
        </div>
        <div className="mt-5">
          <ClubButton club={club} />
        </div>
      </div>
    </div>
  );
}

export default function ClubActivities() {
  const [featured, ...rest] = CLUBS;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div>
        <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">05 · Clubs</p>
        <h2 className="text-3xl font-black text-foreground">더박스 클럽 활동 안내</h2>
        <p className="text-muted-foreground mt-2">
          현재 창원점은 러닝크루만 운영 중이며, 보드게임과 하이킹은 준비중입니다.
        </p>
      </div>

      <FeaturedCard club={featured} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {rest.map(club => (
          <SmallCard key={club.id} club={club} />
        ))}
      </div>
    </div>
  );
}
