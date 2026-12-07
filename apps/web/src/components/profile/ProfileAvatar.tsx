import { useEffect, useState } from "react";
import { characterStage } from "@tapforge/shared";

type Props = {
  name: string;
  level: number;
  photoUrl?: string | null;
  className?: string;
};

export function ProfileAvatar({ name, level, photoUrl, className }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const stage = characterStage(level);
  const showPhoto = Boolean(photoUrl?.trim()) && !imgFailed;

  return (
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
}