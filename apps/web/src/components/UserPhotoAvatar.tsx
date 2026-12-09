import { useEffect, useState } from "react";
import { cosmeticFrameAssetUrl } from "../lib/cosmeticFrames";
import "./UserPhotoAvatar.css";

type Props = {
  name: string;
  photoUrl?: string | null;
  frameId?: string | null;
  className?: string;
};

export function UserPhotoAvatar({ name, photoUrl, frameId, className }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initial = (name.replace(/^@/, "").trim()[0] ?? "?").toUpperCase();
  const showPhoto = Boolean(photoUrl?.trim()) && !imgFailed;

  const frameSrc = cosmeticFrameAssetUrl(frameId);

  const avatar = (
    <span
      className={["user-photo-avatar", className ?? ""].filter(Boolean).join(" ")}
      aria-hidden
    >
      {showPhoto ? (
        <img
          className="user-photo-avatar__img"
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
    <span className="user-photo-avatar-frame" aria-hidden>
      {avatar}
      <img
        className="user-photo-avatar-frame__ring"
        src={frameSrc}
        alt=""
        decoding="async"
      />
    </span>
  );
}