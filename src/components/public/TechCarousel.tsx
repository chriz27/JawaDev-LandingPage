"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_TECH_ITEMS,
  TechIconBadge,
  type TechCardData,
} from "@/components/public/tech-icons";

interface TechCarouselProps {
  items?: TechCardData[];
  autoPlay?: boolean;
  autoPlaySeconds?: number;
  forceMobileLayout?: boolean;
}

export function TechCarousel({
  items = DEFAULT_TECH_ITEMS,
  autoPlay = true,
  autoPlaySeconds = 5,
  forceMobileLayout = false,
}: TechCarouselProps) {
  const safeItems = items.length > 0 ? items : DEFAULT_TECH_ITEMS;

  const slideGroups = useMemo(() => {
    const perSlide = forceMobileLayout ? 1 : 3;
    const groups: TechCardData[][] = [];
    for (let i = 0; i < safeItems.length; i += perSlide) {
      groups.push(safeItems.slice(i, i + perSlide));
    }
    return groups;
  }, [safeItems, forceMobileLayout]);

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const totalSlides = slideGroups.length;
  const clampedSlide = activeSlide >= totalSlides ? 0 : activeSlide;

  useEffect(() => {
    if (!autoPlay || paused || totalSlides <= 1) return;
    const ms = Math.max(
      2000,
      Math.min(15000, Math.round(autoPlaySeconds * 1000))
    );
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides);
    }, ms);
    return () => clearInterval(timer);
  }, [autoPlay, autoPlaySeconds, paused, totalSlides]);

  function prevSlide() {
    setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  }

  function nextSlide() {
    setActiveSlide((prev) => (prev + 1) % totalSlides);
  }

  const gridClass = forceMobileLayout
    ? "grid w-full shrink-0 grid-cols-1 gap-4 px-1"
    : "grid w-full shrink-0 grid-cols-1 gap-5 px-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative space-y-6"
    >
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${clampedSlide * 100}%)` }}
        >
          {slideGroups.map((group, slideIdx) => (
            <div key={slideIdx} className={gridClass}>
              {group.map((item, itemIdx) => (
                <div
                  key={`${slideIdx}-${itemIdx}-${item.name}`}
                  className="flex flex-col items-center rounded-[18px] border border-outline-variant/80 bg-surface-card p-7 text-center shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-secondary/60"
                >
                  <TechIconBadge
                    iconKey={item.iconKey}
                    iconUrl={item.iconUrl}
                    iconColor={item.iconColor}
                  />
                  <h3 className="font-heading text-lg font-bold text-primary">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-on-surface-variant">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Pagination Dots & Controls */}
      {totalSlides > 1 ? (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Slide teknologi sebelumnya"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-surface-card text-xs font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
          >
            ←
          </button>

          <div
            role="tablist"
            aria-label="Pilih slide teknologi"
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
            onClick={nextSlide}
            aria-label="Slide teknologi berikutnya"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-surface-card text-xs font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
          >
            →
          </button>
        </div>
      ) : null}
    </div>
  );
}
