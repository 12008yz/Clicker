import { characterStage } from "@tapforge/shared";

type Props = {
  name: string;
  level: number;
  className?: string;
};

export function ProfileAvatar({ name, level, className }: Props) {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const stage = characterStage(level);

  return (
    <span
      className={[
        "profile-page__avatar",
        `profile-page__avatar--stage-${stage}`,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-hidden
    >
      {initial}
    </span>
  );
}