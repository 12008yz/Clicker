import { useEffect, useState } from "react";
import { characterStage } from "@tapforge/shared";
import { cosmeticFrameAssetUrl } from "../../lib/cosmeticFrames";
import "./ProfileAvatar.css";

type Props = {
  name: string;
  level: number;
  photoUrl?: string | null;
  frameId?: string | null;
  className?: string;
};

export function ProfileAvatar({ name, level, photoUrl, frameId, className }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const stage = characterStage(level);
  const showPhoto = Boolean(photoUrl?.trim()) && !imgFailed;
  const frameSrc = cosmeticFrameAssetUrl(frameId);

  const avatar = (
    <span
      className={[
        "profile-page__avatar",
        `profile-page__avatar--stage-${stage}`,
        showPhoto ? "profile-page__avatar--photo" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-hidden
    >
      {showPhoto ? (
        <img
          className="profile-page__avatar-img"
          src={photoUrl!.trim()}
          alt=""
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );

  if (!frameSrc) return avatar;

  return (
    <span className="profile-avatar-frame" aria-hidden>
      {avatar}
      <img className="profile-avatar-frame__ring" src={frameSrc} alt="" decoding="async" />
    </span>
  );
}