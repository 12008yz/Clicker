import { useEffect, useState } from "react";
import "./UserPhotoAvatar.css";

type Props = {
  name: string;
  photoUrl?: string | null;
  className?: string;
};

export function UserPhotoAvatar({ name, photoUrl, className }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initial = (name.replace(/^@/, "").trim()[0] ?? "?").toUpperCase();
  const showPhoto = Boolean(photoUrl?.trim()) && !imgFailed;

  return (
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
}