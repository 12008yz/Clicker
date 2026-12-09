import { useEffect, useState } from "react";
import type { PublicPlayerProfile } from "@tapforge/shared";
import { rankForLevel } from "@tapforge/shared";
import { fetchPublicPlayer } from "../../api";
import { publicProfileErrorMessage } from "../../lib/apiErrors";
import { rankLabel } from "../../lib/rankLabel";
import { ProfileAvatar } from "./ProfileAvatar";
import { cosmeticFrameAssetUrl } from "../../lib/cosmeticFrames";
import { ProfileSheet } from "./ProfileSheet";
import "./PlayerProfileSheet.css";

type Props = {
  token: string;
  userId: string | null;
  onClose: () => void;
  onOpenMyProfile?: () => void;
};

export function PlayerProfileSheet({
  token,
  userId,
  onClose,
  onOpenMyProfile,
}: Props) {
  const [profile, setProfile] = useState<PublicPlayerProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setProfile(null);
    void fetchPublicPlayer(token, userId)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setProfile(null);
          setError(publicProfileErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId]);

  const frame = profile?.equippedCosmetics.find((c) => c.kind === "frame");
  const frameArt = frame ? cosmeticFrameAssetUrl(frame.id) : null;
  const title = profile?.equippedCosmetics.find((c) => c.kind === "title");
  const rank = profile ? rankForLevel(profile.level) : null;

  return (
    <ProfileSheet
      open={userId != null}
      title="Профиль игрока"
      onClose={onClose}
    >
      {loading ? <p className="muted">Загрузка…</p> : null}
      {!loading && error ? (
        <p className="error small" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && profile ? (
        <div className="player-profile">
          <div
            className={[
              "player-profile__hero",
              frameArt ? "player-profile__hero--frame-art" : "",
              !frameArt && frame ? `player-profile__hero--frame-${frame.id}` : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <ProfileAvatar
              name={profile.displayName}
              level={profile.level}
              photoUrl={profile.photoUrl}
              frameId={frame?.id}
            />
            <p className="player-profile__name">{profile.displayName}</p>
            {title ? (
              <p className="player-profile__title-badge">{title.title}</p>
            ) : null}
            {rank ? (
              <p className="player-profile__rank">
                {rankLabel(rank.tier)} · ур. {profile.level}
              </p>
            ) : null}
          </div>

          <div className="player-profile__stats">
            <div className="player-profile__stat">
              <span className="player-profile__stat-value">
                {profile.weekActivity.score.toLocaleString("ru-RU")}
              </span>
              <span className="player-profile__stat-label">активность за неделю</span>
            </div>
            <div className="player-profile__stat">
              <span className="player-profile__stat-value">
                {profile.weekActivity.rank != null
                  ? `#${profile.weekActivity.rank}`
                  : "—"}
              </span>
              <span className="player-profile__stat-label">место в топе</span>
            </div>
            <div className="player-profile__stat">
              <span className="player-profile__stat-value">
                {profile.streakDays > 0 ? `🔥 ${profile.streakDays}` : "—"}
              </span>
              <span className="player-profile__stat-label">серия дней</span>
            </div>
          </div>

          {profile.clan ? (
            <p className="player-profile__clan small">
              Клан: <strong>{profile.clan.title}</strong> · {profile.clan.code}
            </p>
          ) : (
            <p className="muted small">Без клана</p>
          )}

          {profile.equippedCosmetics.length > 0 ? (
            <ul className="player-profile__cosmetics">
              {profile.equippedCosmetics.map((c) => (
                <li key={c.id} className="muted small">
                  {c.title}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Косметика не надета</p>
          )}

          <p className="muted small player-profile__week">
            Неделя {profile.weekActivity.weekStart} — {profile.weekActivity.weekEnd}
          </p>

          {profile.isSelf && onOpenMyProfile ? (
            <button
              type="button"
              className="btn-primary profile-sheet__cta"
              onClick={() => {
                onClose();
                onOpenMyProfile();
              }}
            >
              Мой полный профиль
            </button>
          ) : null}
        </div>
      ) : null}
    </ProfileSheet>
  );
}