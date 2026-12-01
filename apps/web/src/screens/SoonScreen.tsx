import "./SoonScreen.css";

type Props = {
  title: string;
  hint: string;
};

export function SoonScreen({ title, hint }: Props) {
  return (
    <div className="soon-screen">
      <h2>{title}</h2>
      <p>{hint}</p>
      <p className="soon-screen__badge">Скоро в TapForge</p>
    </div>
  );
}