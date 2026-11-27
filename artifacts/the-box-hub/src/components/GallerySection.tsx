import React, { useRef, useState } from "react";
import { Plus, Trash2, X, Instagram } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GalleryPhoto } from "../lib/storage";

interface GallerySectionProps {
  photos: GalleryPhoto[];
  isAdmin: boolean;
  onAdd: (photo: GalleryPhoto) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function GallerySection({ photos, isAdmin, onAdd, onDelete }: GallerySectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lightbox, setLightbox] = useState<GalleryPhoto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [busy,setBusy]=useState(false),[error,setError]=useState("");

  const compressImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          try {
          const MAX = 800;
          const scale = Math.min(1, MAX / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
          }catch(e){reject(e);}
        };
        img.onerror = reject;
        img.src = ev.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if(busy)return;const input=e.target;
    const files = Array.from(input.files ?? []);setBusy(true);setError("");
    for (const file of files) {
      try {
        const src = await compressImage(file);
        await onAdd({
          id: `g-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          src,
          caption: file.name.replace(/\.[^.]+$/, ""),
          uploadedAt: new Date().toISOString(),
        });
      } catch (err) {
        setError(err instanceof Error?err.message:`"${file.name}" 업로드에 실패했습니다.`);break;
      }
    }
    input.value = "";setBusy(false);
  };

  return (
    <section data-testid="gallery-section">
      {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 border border-red-100 p-4 text-sm text-red-700">{error}</p>}
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Community</p>
          <h2 className="text-2xl font-black text-foreground">더박스 갤러리</h2>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="https://www.instagram.com/thebox_changwon/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
            data-testid="link-instagram"
          >
            <Instagram className="h-4 w-4" />
            @thebox_changwon
          </a>
          {isAdmin && (
            <>
              <Button
                size="sm"
                className="gap-2"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy} data-testid="button-add-photo"
              >
                <Plus className="h-4 w-4" />
                사진 추가
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
                disabled={busy} data-testid="input-photo-upload"
              />
            </>
          )}
        </div>
      </div>

      {photos.length === 0 ? (
        <div className="border-2 border-dashed border-border rounded-xl p-12 text-center text-muted-foreground" data-testid="gallery-empty">
          {isAdmin ? (
            <div className="space-y-3">
              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto">
                <Plus className="h-6 w-6" />
              </div>
              <p className="font-medium">사진을 추가해서 갤러리를 채워보세요</p>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                사진 업로드
              </Button>
            </div>
          ) : (
            <p className="font-medium">아직 등록된 사진이 없습니다</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2" data-testid="gallery-grid">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="relative group aspect-square rounded-lg overflow-hidden cursor-pointer bg-muted"
              onClick={() => setLightbox(photo)}
              data-testid={`gallery-item-${photo.id}`}
            >
              <img src={photo.src} alt={photo.caption} loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-200" />
              {isAdmin && (
                <button
                  className="absolute top-2 right-2 w-7 h-7 bg-black/60 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10"
                  onClick={(e) => { e.stopPropagation(); setDeleteTarget(photo.id); }}
                  disabled={busy} data-testid={`button-delete-photo-${photo.id}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)} data-testid="gallery-lightbox">
          <button className="absolute top-4 right-4 text-white/70 hover:text-white" onClick={() => setLightbox(null)} data-testid="button-lightbox-close">
            <X className="h-8 w-8" />
          </button>
          <img src={lightbox.src} alt={lightbox.caption} className="max-h-[85vh] max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          {lightbox.caption && (
            <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/70 text-sm">{lightbox.caption}</p>
          )}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center" data-testid="gallery-delete-confirm">
          <div className="bg-white rounded-xl p-6 shadow-xl max-w-sm w-full mx-4 space-y-4">
            <h3 className="font-bold text-lg">사진을 삭제하시겠어요?</h3>
            <p className="text-muted-foreground text-sm">삭제한 사진은 복구할 수 없습니다.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteTarget(null)}>취소</Button>
              <Button variant="destructive" className="flex-1" disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);setError("");try{await onDelete(deleteTarget);setDeleteTarget(null);}catch(e){setError(e instanceof Error?e.message:"사진을 삭제하지 못했습니다.");}finally{setBusy(false);}}} data-testid="button-confirm-delete">
                삭제
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
