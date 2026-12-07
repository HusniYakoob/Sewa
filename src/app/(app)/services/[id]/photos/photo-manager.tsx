"use client";

import { useEffect, useRef, useState } from "react";
import { shrinkPhoto } from "@/lib/client-images";
import { useT } from "@/i18n/client";
import { addServicePhoto, removeServicePhoto } from "../../photo-actions";
import { PhotoGrid, type GridPhoto } from "../../photo-grid";

/**
 * Manage the stored photos of one ad. Each new photo is shrunk in the browser,
 * then sent on its own to the server (one request stays well under the 4 MB
 * limit), which cleans and stores it.
 */
export function PhotoManager({
  serviceId,
  initial,
}: {
  serviceId: string;
  initial: { id: string; url: string }[];
}) {
  const t = useT();
  const [photos, setPhotos] = useState<GridPhoto[]>(() =>
    initial.map((p) => ({ key: p.id, src: p.url })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function handleAdd(files: File[]) {
    setBusy(true);
    setError(null);
    for (const file of files) {
      const tempKey = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      setPhotos((list) => [...list, { key: tempKey, src: preview, busy: true }]);
      const fd = new FormData();
      fd.set("service_id", serviceId);
      fd.set("file", await shrinkPhoto(file, 1600));
      let res: Awaited<ReturnType<typeof addServicePhoto>>;
      try {
        res = await addServicePhoto(fd);
      } catch {
        res = { error: t.seller.photos.errSave };
      }
      const saved = res.photo;
      if (saved) {
        setPhotos((list) =>
          list.map((p) => (p.key === tempKey ? { key: saved.id, src: saved.url } : p)),
        );
      } else {
        setPhotos((list) => list.filter((p) => p.key !== tempKey));
        setError(res.error ?? t.seller.photos.errSave);
        break;
      }
    }
    setBusy(false);
  }

  async function handleRemove(key: string) {
    const before = photos;
    setBusy(true);
    setError(null);
    setPhotos((list) => list.filter((p) => p.key !== key));
    let res: Awaited<ReturnType<typeof removeServicePhoto>>;
    try {
      res = await removeServicePhoto(key);
    } catch {
      res = { error: t.seller.photos.errRemove };
    }
    if (res.error) {
      setPhotos(before);
      setError(res.error);
    }
    setBusy(false);
  }

  return (
    <PhotoGrid photos={photos} onAdd={handleAdd} onRemove={handleRemove} disabled={busy} error={error} />
  );
}
