"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

interface ContentGridCarouselProps {
  cards: ReactNode[];
  cardsPerRow: 1 | 2 | 3 | 4;
  autoPlaySeconds: number;
  forceMobileLayout?: boolean;
}

export function ContentGridCarousel({
  cards,
  cardsPerRow,
  autoPlaySeconds,
  forceMobileLayout = false,
}: ContentGridCarouselProps) {
  const perSlide = forceMobileLayout ? 1 : cardsPerRow;

  const slideGroups = useMemo(() => {
    const groups: ReactNode[][] = [];
    for (let i = 0; i < cards.length; i += perSlide) {
      groups.push(cards.slice(i, i + perSlide));
    }
    return groups;
  }, [cards, perSlide]);

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const totalSlides = slideGroups.length;
  const clampedSlide = activeSlide >= totalSlides ? 0 : activeSlide;

  useEffect(() => {
    if (paused || totalSlides <= 1 || autoPlaySeconds <= 0) return;
    const ms = Math.max(2000, Math.min(15000, Math.round(autoPlaySeconds * 1000)));
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides);
    }, ms);
    return () => clearInterval(timer);
  }, [paused, totalSlides, autoPlaySeconds]);

  const gridColsClass = forceMobileLayout
    ? "grid-cols-1"
    : cardsPerRow === 1
      ? "grid-cols-1"
      : cardsPerRow === 2
        ? "grid-cols-1 md:grid-cols-2"
        : cardsPerRow === 4
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative space-y-5"
    >
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${clampedSlide * 100}%)` }}
        >
          {slideGroups.map((group, slideIdx) => (
            <div
              key={slideIdx}
              className={`grid w-full shrink-0 gap-5 px-0.5 ${gridColsClass}`}
            >
              {group}
            </div>
          ))}
        </div>
      </div>

      {totalSlides > 1 ? (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides)
            }
            aria-label="Slide sebelumnya"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-surface-card text-xs font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
          >
            ←
          </button>

          <div
            role="tablist"
            aria-label="Pilih slide kartu"
            className="flex items-center gap-2"
          >
            {slideGroups.map((_, idx) => {
              const isActive = idx === clampedSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-2.5 rounded-full transition-all duration-200 ${
                    isActive
                      ? "w-7 bg-arya-cobalt"
                      : "w-2.5 bg-outline-variant hover:bg-outline"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % totalSlides)}
            aria-label="Slide berikutnya"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-surface-card text-xs font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
          >
            →
          </button>
        </div>
      ) : null}
    </div>
  );
}
