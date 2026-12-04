"use client";

import { useRef, useState } from "react";
import { Copy, ExternalLink, MessageCircle } from "lucide-react";

export function ShareInvite({ url, freshUrl, message, phone, reminder }: {
  url: string; freshUrl: string; message: string; phone?: string | null; reminder?: boolean;
}) {
  const [text, setText] = useState(message);
  const [fresh, setFresh] = useState(false);
  const [copied, setCopied] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shareUrl = fresh ? freshUrl : url;
  const wa = "https://wa.me/" + (phone?.replace(/\D/g, "") ?? "") + "?text=" + encodeURIComponent(text.trim() + "\n\n" + shareUrl);
  return <div className="share-box">
    <label>Lien d’invitation<input ref={input} readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} /></label>
    <label className="check-label"><input type="checkbox" checked={fresh} onChange={(event) => setFresh(event.target.checked)} /> Utiliser un lien actualisé pour l’aperçu</label>
    <label>{reminder ? "Message de relance" : "Message WhatsApp"}<textarea value={text} rows={3} maxLength={1800} onChange={(event) => setText(event.target.value)} /></label>
    <div className="share-actions">
      <button className="button button-outline" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(shareUrl); setCopied("Lien copié."); }
        catch { input.current?.focus(); input.current?.select(); setCopied("Le lien est sélectionné. Vous pouvez le copier."); }
      }}><Copy size={16} /> Copier le lien</button>
      <a className="button" target="_blank" href={wa} rel="noreferrer"><MessageCircle size={17} />{reminder ? "Relancer sur WhatsApp" : "Partager sur WhatsApp"}</a>
      {!reminder && <a href={shareUrl} target="_blank" rel="noreferrer" className="button button-outline"><ExternalLink size={16} /> Ouvrir le lien</a>}
    </div>
    {copied && <p className="success" role="status">{copied}</p>}
  </div>;
}
