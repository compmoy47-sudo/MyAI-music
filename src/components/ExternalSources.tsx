import { Layers3, Search, Youtube, Music2, Radio, Globe2, Archive, AudioLines, Cloud } from "lucide-react";
import type { CatalogProvider } from "../lib/musicProviders";

type ProviderStatus = { name: CatalogProvider; status: "ok" | "empty" | "unconfigured" | "error"; count: number };
type Assignment = { name: CatalogProvider; artists: string[] };

const catalogInfo: { name: CatalogProvider; description: string }[] = [
  { name: "Audius", description: "Независимые релизы и бесплатные стримы" },
  { name: "Jamendo", description: "Музыка независимых артистов, лицензии CC" },
  { name: "Openverse", description: "Поиск свободно лицензированного аудио" },
  { name: "Internet Archive", description: "Открытые аудиоколлекции и архивы" },
  { name: "Wikimedia Commons", description: "Свободные аудиофайлы и записи" },
  { name: "ccMixter", description: "Ремиксы и независимая Creative Commons музыка" },
  { name: "YouTube", description: "Официальный видеоплеер, нужен ключ проекта" },
  { name: "SoundCloud", description: "Официальный плеер, нужен доступ API проекта" },
];

export default function ExternalSources({ providers, assignments, busy, onSearchRecommendations }: {
  providers: ProviderStatus[];
  assignments: Assignment[];
  busy: boolean;
  onSearchRecommendations: () => void;
}) {
  const statusText = (name: CatalogProvider) => {
    const current = providers.find(item => item.name === name);
    if (!current) return "Ожидает поиска";
    if (current.status === "ok") return `Найдено: ${current.count}`;
    if (current.status === "empty") return "Совпадений нет";
    if (current.status === "unconfigured") return "Нужна настройка проекта";
    return "Источник недоступен";
  };
  return <section className="external-sources">
    <div className="section-title"><div><small>ЕДИНЫЙ ПОИСК</small><h2>Музыкальные каталоги MyAI</h2></div><span className="muted">8 источников</span></div>
    <p className="external-note">Один запрос отправляется во все доступные каталоги. MyAI собирает результаты в общий список и убирает совпадающие записи. Полный трек доступен только там, где источник разрешает прямое воспроизведение или официальный embed.</p>
    <div className="catalog-grid">
      {catalogInfo.map((provider, index) => {
        const status = providers.find(item => item.name === provider.name);
        const assignment = assignments.find(item => item.name === provider.name);
        return <div className="catalog-card" key={provider.name}>
          <div className="catalog-card-head"><b>{provider.name}</b><span className={status?.status === "ok" ? "catalog-state ready" : status?.status === "unconfigured" ? "catalog-state setup" : "catalog-state"}>{statusText(provider.name)}</span></div>
          <small>{provider.description}</small>
          {assignment?.artists.length ? <em>Своя пара: {assignment.artists.join(" + ")}</em> : null}
        </div>;
      })}
    </div>
    <div className="catalog-recommend-row">
      <div><b>Распределить рекомендации MyAI</b><small>Каждому каталогу назначается своя пара исполнителей из рекомендаций.</small></div>
      <button className="button primary" disabled={busy} onClick={onSearchRecommendations}><Layers3 size={15}/>{busy ? "Ищем…" : "Собрать рекомендации"}</button>
    </div>
    <small className="external-note">Ключи YouTube, SoundCloud и Jamendo, если они понадобятся, настраиваются разработчиком один раз для всего приложения — пользователю вводить их не придётся. Не все площадки дают свободно искать и встраивать коммерческие записи.</small>
  </section>;
}
