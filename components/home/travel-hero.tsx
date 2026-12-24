"use client";

import { IslandSketch } from "./island-sketch";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { baliAirport, searchPackages, type Package } from "@/lib/bali-services";
import { SearchPanel } from "@/components/site/search-panel";
import { ServiceIcon } from "./service-icon";
import styles from "./travel-hero.module.css";

const categories = [
  { icon: "plane", name: "Fast Track", query: "Fast Track" },
  { icon: "greet", name: "Meet & Greet", query: "Meet & Greet" },
  { icon: "lounge", name: "Lounge", query: "Lounge" },
] as const;

const hints = [
  "Fast Track in Bali",
  "Meet & Greet Arrival",
  "Concordia Lounge",
];

export function TravelHero() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const details = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(0);

  useEffect(() => {
    const dialog = details.current;
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = setInterval(
      () => setHint((i) => (i + 1) % hints.length),
      4000,
    );
    return () => clearInterval(interval);
  }, []);

  const matches = searchPackages(query);

  function selectPackage(item: Package) {
    setOpen(false);
    input.current?.blur();
    router.push("/airport/" + item.option.slug);
  }

  function showDetails() {
    setOpen(false);
    input.current?.blur();
    details.current?.showModal();
  }

  return (
    <section className={styles.hero}>
      <div className={styles.panorama}>
        <IslandSketch />
      </div>
      <div className={styles.center}>
        <h1>Bali airport services</h1>
        <p className={styles.subtitle}>
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="2.75" />
          </svg>
          Ngurah Rai International Airport (DPS)
        </p>
        {open && (
          <div className={styles.backdrop} onClick={() => setOpen(false)} />
        )}
        <div
          className={styles.finder}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setOpen(false);
          }}
          onKeyDown={(event) => {
            if (
              event.key === "ArrowDown" &&
              event.target === input.current &&
              open
            ) {
              event.preventDefault();
              event.currentTarget
                .querySelector<HTMLButtonElement>("#suggestions button")
                ?.focus();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              input.current?.focus();
              setOpen(false);
            }
          }}
        >
          <form
            role="search"
            className={styles.search}
            onSubmit={(event) => {
              event.preventDefault();
              if (!query.trim()) showDetails();
              else if (matches.length === 1) selectPackage(matches[0]);
              else if (matches.length) {
                setOpen(false);
                router.push(
                  "/cari/airport-service?q=" + encodeURIComponent(query.trim()),
                );
              } else setOpen(true);
            }}
          >
            <span className={styles.glass} aria-hidden>
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <circle cx="10.5" cy="10.5" r="7.5" />
                <path d="m16 16 6 6" strokeLinecap="round" />
              </svg>
            </span>
            <input
              ref={input}
              type="search"
              autoComplete="off"
              value={query}
              aria-label="Search airports or services"
              aria-controls={open ? "suggestions" : undefined}
              placeholder={open ? "Search Bali airport services" : hints[hint]}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
            />
            <button
              className={styles.calendar}
              type="button"
              aria-label="Choose date and passengers"
              title="Choose date and passengers"
              onClick={showDetails}
            >
              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden
              >
                <rect x="3" y="5" width="18" height="16" rx="3" />
                <path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1" />
              </svg>
            </button>
            <button className={styles.submit} type="submit" aria-label="Search">
              <span>Search</span>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M4 12h16m-7-7 7 7-7 7" />
              </svg>
            </button>
          </form>
          {open && (
            <div
              id="suggestions"
              className={styles.results}
              role="region"
              aria-label="Search suggestions"
              onMouseDown={(event) => event.preventDefault()}
            >
              <button
                type="button"
                onClick={showDetails}
                className={styles.advanced}
              >
                Search by airport, date &amp; passengers <span>→</span>
              </button>
              {matches.length > 0 && <h2>Bali · Ngurah Rai Airport (DPS)</h2>}
              {matches.map((item) => (
                <button
                  type="button"
                  key={item.option.name}
                  onClick={() => selectPackage(item)}
                >
                  {item.title}
                  <strong aria-hidden>↗</strong>
                </button>
              ))}
              {!matches.length && (
                <p role="status">
                  No matches. Try Fast Track, Meet &amp; Greet or Lounge.
                </p>
              )}
            </div>
          )}
        </div>
        <nav className={styles.categories} aria-label="Travel services">
          {categories.map((category) => {
            const content = (
              <>
                <span className={styles.icon}>
                  <ServiceIcon icon={category.icon} />
                </span>
                {category.name}
              </>
            );
            return (
              <button
                type="button"
                key={category.icon}
                onClick={() => {
                  setQuery(category.query);
                  setOpen(true);
                  input.current?.focus({ preventScroll: true });
                }}
              >
                {content}
              </button>
            );
          })}
        </nav>
      </div>
      <dialog
        className={styles.details}
        ref={details}
        aria-label="Find airport services"
        onSubmit={() => details.current?.close()}
        onClick={(event) => {
          if (event.target === event.currentTarget) details.current?.close();
        }}
      >
        <div className="bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between gap-2 text-xl font-semibold tracking-tight">
            Find airport services
            <button
              aria-label="Close"
              onClick={() => details.current?.close()}
              className="size-9 cursor-pointer rounded-full bg-zinc-100 text-xl"
            >
              ×
            </button>
          </div>
          <SearchPanel
            airports={[baliAirport]}
            defaults={{ airport: baliAirport.code }}
          />
        </div>
      </dialog>
    </section>
  );
}
