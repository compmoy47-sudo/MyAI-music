import { useState, type FormEvent } from "react";
import { ExternalLink, Play, Search } from "lucide-react";

type Provider = "youtube" | "soundcloud";

function resolveEmbed(input: string): { provider: Provider; src: string; title: string } | null {
  let url: URL;
  try { url = new URL(input.trim()); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be" || host.endsWith("youtube.com")) {
    const id = host === "youtu.be" ? url.pathname.slice(1).split("/")[0]
      : url.pathname === "/watch" ? url.searchParams.get("v")
      : url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/") ? url.pathname.split("/")[2] : null;
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, title: "YouTube" };
  }
  if (host === "soundcloud.com" || host.endsWith(".soundcloud.com")) {
    if (!url.pathname.split("/").filter(Boolean).length) return null;
    return { provider: "soundcloud", src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.toString())}&auto_play=true&hide_related=false&show_comments=false&visual=true`, title: "SoundCloud" };
  }
  return null;
}

export default function ExternalSources() {
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const [embed, setEmbed] = useState<ReturnType<typeof resolveEmbed>>(null);
  const [error, setError] = useState("");

  const searchOn = (provider: Provider) => {
    const q = query.trim();
    if (!q) { setError("Сначала введи название песни или исполнителя."); return; }
    const target = provider === "youtube"
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
      : `https://soundcloud.com/search?q=${encodeURIComponent(q)}`;
    window.open(target, "_blank", "noopener,noreferrer");
    setError("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = resolveEmbed(url);
    if (!result) { setEmbed(null); setError("Не понял ссылку. Вставь обычную ссылку на видео YouTube или трек/плейлист SoundCloud."); return; }
    setEmbed(result);
    setError("");
  };

  return <section className="external-sources">
    <div className="section-title"><div><small>ЕЩЁ БОЛЬШЕ МУЗЫКИ</small><h2>YouTube и SoundCloud</h2></div><span className="muted">Без подписки</span></div>
    <p className="external-note">Ищи полные версии на официальных площадках. Выбери результат и скопируй ссылку сюда — воспроизведение останется во встроенном плеере источника.</p>
    <div className="external-search-row">
      <label className="external-query"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") searchOn("youtube"); }} placeholder="Название песни или исполнитель"/></label>
      <button className="button subtle" onClick={() => searchOn("youtube")}>YouTube <ExternalLink size={13}/></button>
      <button className="button subtle" onClick={() => searchOn("soundcloud")}>SoundCloud <ExternalLink size={13}/></button>
    </div>
    <form className="external-link-form" onSubmit={submit}>
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Вставь ссылку на видео или трек..." aria-label="Ссылка на трек"/>
      <button className="button primary" type="submit"><Play size={14} fill="currentColor"/>Открыть</button>
    </form>
    {error && <div className="external-error">{error}</div>}
    {embed && <div className="external-embed">
      <div className="external-embed-title"><b>{embed.title} · встроенный плеер</b><button className="link-button" onClick={() => setEmbed(null)}>Закрыть</button></div>
      <iframe key={embed.src} src={embed.src} title={embed.title + " player"} allow="autoplay; encrypted-media; picture-in-picture; clipboard-write" allowFullScreen loading="lazy"/>
      <small>Плеер и правила показа рекламы контролирует площадка. Доступность полного трека зависит от автора, региона и настроек публикации.</small>
    </div>}
  </section>;
}
