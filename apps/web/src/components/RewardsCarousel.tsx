import { useCallback, useEffect, useRef, useState } from "react";
import type { RewardShowcaseSlide } from "@tapforge/shared";
import "./RewardsCarousel.css";

type Props = {
  slides: RewardShowcaseSlide[];
  active: boolean;
  index: number;
  onIndex: (i: number) => void;
};

const SWIPE_PX = 48;
const AUTO_MS = 6500;

export function RewardsCarousel({ slides, active, index, onIndex }: Props) {
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const widthRef = useRef(320);

  const go = useCallback(
    (next: number) => {
      const n = slides.length;
      if (n === 0) return;
      onIndex(((next % n) + n) % n);
    },
    [onIndex, slides.length],
  );

  useEffect(() => {
    if (!active || slides.length < 2) return;
    const id = window.setInterval(() => go(index + 1), AUTO_MS);
    return () => clearInterval(id);
  }, [active, go, index, slides.length]);

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    widthRef.current =
      e.currentTarget.getBoundingClientRect().width || widthRef.current;
    setDragging(true);
    setDragOffset(0);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!dragging) return;
    const dx = e.touches[0].clientX - startX.current;
    setDragOffset(dx);
  };

  const onTouchEnd = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragOffset > SWIPE_PX) go(index - 1);
    else if (dragOffset < -SWIPE_PX) go(index + 1);
    setDragOffset(0);
  };

  const trackTransform = dragging
    ? `translateX(calc(${-index * 100}% + ${dragOffset}px))`
    : `translateX(${-index * 100}%)`;

  return (
    <section className="rewards-carousel" aria-roledescription="carousel">
      <div
        className="rewards-carousel__viewport"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div
          className={`rewards-carousel__track${dragging ? " rewards-carousel__track--drag" : ""}`}
          style={{ transform: trackTransform }}
        >
          {slides.map((slide) => {
            const bannerUrl = slide.bannerImage
              ? `${import.meta.env.BASE_URL}promo/${slide.bannerImage}`
              : null;
            return (
              <article
                key={slide.id}
                className="rewards-carousel__slide"
                aria-hidden={slides[index]?.id !== slide.id}
              >
                <div
                  className="rewards-carousel__bg"
                  style={
                    bannerUrl
                      ? { backgroundImage: `url(${bannerUrl})` }
                      : undefined
                  }
                />
                <div className="rewards-carousel__shade" aria-hidden />
                <div className="rewards-carousel__body">
                  <span className="rewards-carousel__emoji" aria-hidden>
                    {slide.emoji}
                  </span>
                  <h3>{slide.title}</h3>
                  <p>{slide.subtitle}</p>
                  <span className="rewards-carousel__tag">{slide.tag}</span>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="rewards-carousel__dots" role="tablist">
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={s.title}
            className={i === index ? "active" : ""}
            onClick={() => onIndex(i)}
          />
        ))}
      </div>

    </section>
  );
}