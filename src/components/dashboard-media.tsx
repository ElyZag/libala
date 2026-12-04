"use client";

import { useRef, useState } from "react";
import { ImageUp, Music2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionForm } from "./action-form";

export type MediaOption = { id: string; name: string; gallery: boolean; kind: "AUDIO" | "PHOTO" };
type Action = React.ComponentProps<typeof ActionForm>["action"];

export function MediaUpload({ id }: { id: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<"PHOTO" | "AUDIO">("PHOTO");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const file = useRef<HTMLInputElement>(null);
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const media = file.current?.files?.[0];
    if (!media) return;
    const fields = new FormData(event.currentTarget);
    const params = new URLSearchParams({ kind, galerie: fields.get("gallery") ? "1" : "0", autorise: fields.get("consent") ? "1" : "0" });
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await fetch("/api/mariages/" + id + "/medias?" + params, {
        method: "POST", headers: { "X-Filename": encodeURIComponent(media.name), "Content-Type": "application/octet-stream" }, body: media,
      });
      const data = await result.json().catch(() => ({}));
      if (!result.ok) { setFeedback({ text: data.error ?? "L’import a échoué.", error: true }); return; }
      if (file.current) file.current.value = "";
      setFeedback({ text: "Média importé.", error: false });
      router.refresh();
    } catch { setFeedback({ text: "L’import a échoué. Vérifiez la connexion.", error: true }); }
    finally { setPending(false); }
  }
  return <form onSubmit={upload} className="dashboard-form">
    <label>Type de média<select value={kind} onChange={(event) => {
      setKind(event.target.value as "PHOTO" | "AUDIO");
      setFeedback(undefined);
      if (file.current) file.current.value = "";
    }}><option value="PHOTO">Photo</option><option value="AUDIO">Musique MP3</option></select></label>
    <label>Fichier à importer<input ref={file} type="file" accept={kind === "PHOTO" ? "image/jpeg,image/png,image/webp,image/avif" : "audio/mpeg,.mp3"} required /></label>
    {kind === "PHOTO" ? <label className="check-label" key="gallery"><input type="checkbox" name="gallery" defaultChecked /> Afficher dans la galerie des invités</label>
      : <label className="check-label" key="consent"><input type="checkbox" name="consent" required /> J’ai l’autorisation d’utiliser cette musique.</label>}
    <button className="button button-outline" disabled={pending} type="submit">{kind === "PHOTO" ? <ImageUp size={17} /> : <Music2 size={17} />}
      {pending ? "Import en cours…" : "Importer"}</button>
    {feedback && <p className={feedback.error ? "error" : "success"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
  </form>;
}

export function PreviewEditor({ id, title, photos, initial, action }: {
  id: string; title: string; photos: MediaOption[]; initial: { photo: string; text: string; x: number; y: number }; action: Action;
}) {
  const [photo, setPhoto] = useState(initial.photo);
  const [description, setDescription] = useState(initial.text);
  const [x, setX] = useState(initial.x);
  const [y, setY] = useState(initial.y);
  const media = photo ? "/espace/" + id + "/media/" + photo : "/demo/carte-libala.jpg";
  return <div className="preview-grid">
    <section className="panel"><h2>Carte de partage</h2>
      <div className="wa-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={media} alt="Cadrage actuel de la carte" width={1200} height={630} style={{ objectPosition: x + "% " + y + "%" }} />
        <div><strong>{title}</strong><p>{description}</p></div>
      </div>
    </section>
    <section className="panel"><h2>Photo et texte</h2>
      <ActionForm action={action} submit="Enregistrer l’aperçu">
        <label>Photo de l’aperçu<select name="ogPhotoId" value={photo} onChange={(e) => setPhoto(e.target.value)}>
          <option value="">Carte Libala</option>{photos.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {photo && <label className="check-label"><input type="checkbox" name="photoConsent" required defaultChecked={photo === initial.photo} key={photo} /> Cette photo peut être affichée publiquement.</label>}
        <label>Description publique<textarea name="ogText" required maxLength={220} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <p className="field-hint">Décrivez le mariage. Les noms des invités et les informations privées doivent rester dans le faire-part.</p>
        <label>Cadrage horizontal <output>{x} %</output><input type="range" name="cropX" min="0" max="100" value={x} onChange={(e) => setX(Number(e.target.value))} /></label>
        <label>Cadrage vertical <output>{y} %</output><input type="range" name="cropY" min="0" max="100" value={y} onChange={(e) => setY(Number(e.target.value))} /></label>
      </ActionForm>
    </section>
  </div>;
}
