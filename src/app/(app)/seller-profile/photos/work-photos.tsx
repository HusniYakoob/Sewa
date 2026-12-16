"use client";

import { useEffect, useRef, useState } from "react";
import { shrinkPhoto } from "@/lib/client-images";
import { useT } from "@/i18n/client";
import { StateNote } from "@/components/ui/state-artwork";
import { addWorkPhoto, removeWorkPhoto } from "../actions";
import { PhotoGrid, type GridPhoto } from "../../services/photo-grid";

/**
 * Work photos: each new photo is shrunk in the browser, then sent on its own
 * to the server, which cleans and stores it. Removing asks first (the grid's
 * own confirm).
 */
export function WorkPhotos({ initial, max }: { initial: { id: string; url: string }[]; max: number }) {
  const t = useT();
  const w = t.sp.photos;
  const [photos, setPhotos] = useState<GridPhoto[]>(() => initial.map((p) => ({ key: p.id, src: p.url })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function add(files: File[]) {
    setBusy(true);
    setError(null);
    for (const file of files) {
      const temp = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      setPhotos((list) => [...list, { key: temp, src: preview, busy: true }]);
      const fd = new FormData();
      fd.set("file", await shrinkPhoto(file, 1600));
      let res: Awaited<ReturnType<typeof addWorkPhoto>>;
      try {
        res = await addWorkPhoto(fd);
      } catch {
        res = { error: w.errSave };
      }
      const saved = res.photo;
      if (saved) {
        setPhotos((list) => list.map((p) => (p.key === temp ? { key: saved.id, src: saved.url } : p)));
      } else {
        setPhotos((list) => list.filter((p) => p.key !== temp));
        setError(res.error ?? w.errSave);
        break;
      }
    }
    setBusy(false);
  }

  async function remove(key: string) {
    const before = photos;
    setBusy(true);
    setError(null);
    setPhotos((list) => list.filter((p) => p.key !== key));
    let res: Awaited<ReturnType<typeof removeWorkPhoto>>;
    try {
      res = await removeWorkPhoto(key);
    } catch {
      res = { error: w.errRemove };
    }
    if (res.error) {
      setPhotos(before);
      setError(res.error);
    }
    setBusy(false);
  }

  return (
    <>
      {photos.length === 0 ? (
        <StateNote artwork="photos" size={96} className="mb-2">
          <p className="font-extrabold text-foreground">{w.none}</p>
        </StateNote>
      ) : null}
      <PhotoGrid photos={photos} onAdd={add} onRemove={remove} disabled={busy} error={error} max={max} cover={false} />
    </>
  );
}
