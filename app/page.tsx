"use client";

import TrackerImage from "next/image";
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { supabase } from "./supabase";
import "mapbox-gl/dist/mapbox-gl.css";

type Sighting = {
  id: number | string;
  resort: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  visited_at: string;
  caption: string | null;
  instagram_url: string | null;
  kfed_landed: boolean;
  published: boolean;
};

export default function Home() {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<mapboxgl.Map | null>(null);

  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSightingId, setSelectedSightingId] =
    useState<number | string | null>(null);

  const [feedOpen, setFeedOpen] = useState(true);
  const [newSignal, setNewSignal] = useState<Sighting | null>(null);
  const [sharedId, setSharedId] =
    useState<number | string | null>(null);

  const latestSighting =
    sightings.length > 0
      ? sightings[sightings.length - 1]
      : null;

  const selectedSighting =
    sightings.find(
      (sighting) =>
        String(sighting.id) === String(selectedSightingId)
    ) || null;

  const resortCount = sightings.length;

  const stateCount = new Set(
    sightings.map((sighting) => sighting.state)
  ).size;

  const kfedCount = sightings.filter(
    (sighting) => sighting.kfed_landed
  ).length;

  const timelineSightings = [...sightings].reverse();

  function getSightingNumber(sighting: Sighting) {
    const index = sightings.findIndex(
      (item) => String(item.id) === String(sighting.id)
    );

    return index + 1;
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatFullDate(dateString: string) {
    return new Date(dateString).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function focusSighting(
    sighting: Sighting,
    updateUrl = true
  ) {
    setSelectedSightingId(sighting.id);

    map.current?.flyTo({
      center: [
        sighting.longitude,
        sighting.latitude,
      ],
      zoom: 10,
      duration: 1600,
      essential: true,
    });

    if (updateUrl && typeof window !== "undefined") {
      const url = new URL(window.location.href);

      url.searchParams.set(
        "sighting",
        String(sighting.id)
      );

      window.history.replaceState(
        {},
        "",
        `${url.pathname}${url.search}`
      );
    }
  }

  function closeSighting() {
    setSelectedSightingId(null);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);

      url.searchParams.delete("sighting");

      window.history.replaceState(
        {},
        "",
        `${url.pathname}${url.search}`
      );
    }
  }

  async function shareSighting(sighting: Sighting) {
    if (typeof window === "undefined") return;

    const shareUrl = new URL(window.location.href);

    shareUrl.searchParams.set(
      "sighting",
      String(sighting.id)
    );

    const url = shareUrl.toString();

    const title =
      `${sighting.resort} — K-Fed Across America`;

    const text =
      `Skierjon spotted at ${sighting.resort}, ${sighting.state}.`;

    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);

        setSharedId(sighting.id);

        window.setTimeout(() => {
          setSharedId(null);
        }, 1800);
      }
    } catch (error) {
      console.log(error);
    }
  }

  useEffect(() => {
    async function loadSightings() {
      const { data, error } = await supabase
        .from("sightings")
        .select("*")
        .eq("published", true)
        .order("visited_at", {
          ascending: true,
        });

      if (error) {
        console.error(error);
        setError(error.message);
        setLoading(false);
        return;
      }

      setSightings(data || []);
      setLoading(false);
    }

    loadSightings();
  }, []);

  useEffect(() => {
    if (!mapContainer.current) return;
    if (map.current) return;
    if (loading) return;

    mapboxgl.accessToken =
      process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [-98.5, 39.5],
      zoom: 3.2,
    });

    map.current.addControl(
      new mapboxgl.NavigationControl(),
      "top-right"
    );

    sightings.forEach((sighting, index) => {
      const isLatest =
        index === sightings.length - 1;

      const markerWrapper =
        document.createElement("div");

      markerWrapper.style.width = "48px";
      markerWrapper.style.height = "48px";
      markerWrapper.style.display = "grid";
      markerWrapper.style.placeItems = "center";
      markerWrapper.style.cursor = "pointer";

      if (isLatest) {
        const pulseRing =
          document.createElement("div");

        pulseRing.style.gridArea = "1 / 1";
        pulseRing.style.width = "38px";
        pulseRing.style.height = "38px";
        pulseRing.style.border =
          "2px solid white";
        pulseRing.style.borderRadius = "50%";
        pulseRing.style.pointerEvents = "none";

        pulseRing.animate(
          [
            {
              transform: "scale(0.65)",
              opacity: 1,
            },
            {
              transform: "scale(1.6)",
              opacity: 0,
            },
          ],
          {
            duration: 1600,
            iterations: Infinity,
          }
        );

        markerWrapper.appendChild(pulseRing);
      }

      const markerDot =
        document.createElement("div");

      markerDot.style.gridArea = "1 / 1";

      markerDot.style.width = isLatest
        ? "25px"
        : "20px";

      markerDot.style.height = isLatest
        ? "25px"
        : "20px";

      markerDot.style.borderRadius = "50%";

      markerDot.style.background = isLatest
        ? "#ffffff"
        : "#7894b1";

      markerDot.style.border =
        "4px solid #06111f";

      markerDot.style.boxShadow = isLatest
        ? "0 0 18px rgba(255,255,255,0.9)"
        : "0 0 7px rgba(120,148,177,0.5)";

      markerWrapper.appendChild(markerDot);

      markerWrapper.addEventListener(
        "click",
        (event) => {
          event.stopPropagation();
          focusSighting(sighting);
        }
      );

      new mapboxgl.Marker({
        element: markerWrapper,
        anchor: "center",
      })
        .setLngLat([
          sighting.longitude,
          sighting.latitude,
        ])
        .addTo(map.current!);
    });

    const requestedId =
      new URLSearchParams(
        window.location.search
      ).get("sighting");

    if (requestedId) {
      const requested = sightings.find(
        (sighting) =>
          String(sighting.id) === requestedId
      );

      if (requested) {
        window.setTimeout(() => {
          focusSighting(requested, false);
        }, 400);
      }
    }

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, [sightings, loading]);

  useEffect(() => {
    if (!latestSighting) return;
    if (typeof window === "undefined") return;

    const requestedId =
      new URLSearchParams(
        window.location.search
      ).get("sighting");

    if (requestedId) return;

    const storageKey =
      "kfaa-latest-signal-seen";

    const previouslySeen =
      localStorage.getItem(storageKey);

    if (
      previouslySeen ===
      String(latestSighting.id)
    ) {
      return;
    }

    setNewSignal(latestSighting);

    window.setTimeout(() => {
      focusSighting(
        latestSighting,
        false
      );
    }, 700);

    const timer = window.setTimeout(() => {
      setNewSignal(null);

      localStorage.setItem(
        storageKey,
        String(latestSighting.id)
      );
    }, 2600);

    return () => {
      window.clearTimeout(timer);
    };
  }, [latestSighting]);

  return (
    <main className="min-h-screen bg-[#06111f] p-3 text-white sm:p-4">

      <div className="mx-auto max-w-[1450px] border-4 border-[#6d88a8] bg-[#0b1b2c] shadow-[8px_8px_0_#02070d]">

        {/* HEADER */}

        <header className="border-b-4 border-[#6d88a8]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              <TrackerImage
                src="/kfaa-logos/kfaa.webp"
                alt="K-Fed Across America"
                width={2048}
                height={1266}
                sizes="(min-width: 640px) 144px, 96px"
                className="h-auto w-24 shrink-0 sm:w-36"
                priority
              />
              <h1 className="text-xl font-black leading-tight tracking-[0.1em] sm:text-2xl xl:text-3xl">
                SKIERJON TRACKER
              </h1>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">

              <a
                href="https://www.instagram.com/skierjon/"
                target="_blank"
                rel="noopener noreferrer"
                className="border-2 border-[#6d88a8] bg-[#10243a] px-5 py-3 text-center text-xs font-black tracking-[0.12em] transition hover:border-white hover:bg-[#16314d] sm:text-sm"
              >
                VISIT SKIERJON’S INSTAGRAM ↗
              </a>

              {latestSighting && (
                <button
                  type="button"
                  onClick={() =>
                    focusSighting(
                      latestSighting
                    )
                  }
                  className="border-2 border-white bg-white px-5 py-3 text-xs font-black tracking-[0.14em] text-[#06111f] transition hover:bg-[#d9e8f6] sm:text-sm"
                >
                  ◎ LOCATE SKIERJON
                </button>
              )}

            </div>

          </div>
          <ul aria-label="K-Fed Across America partners" className="isolate m-0 flex list-none items-center justify-center gap-5 border-t border-[#6d88a8] bg-[#02070d] px-3 py-2 sm:gap-12">
            <li className="w-[22vw] max-w-[96px]">
              <TrackerImage src="/kfaa-logos/pit-viper.webp" alt="Pit Viper" width={1170} height={551} sizes="96px" className="block h-auto w-full" />
            </li>
            {/* The square Ikon asset has dark margins around a centered wordmark. */}
            <li className="relative aspect-[2.16] w-[20vw] max-w-[88px] overflow-hidden mix-blend-lighten">
              <TrackerImage src="/kfaa-logos/ikon-pass.webp" alt="Ikon Pass" fill sizes="196px" className="scale-[2.12] object-cover contrast-125" />
            </li>
            <li className="w-[28vw] max-w-[132px]">
              <TrackerImage src="/kfaa-logos/freeskier.webp" alt="FREESKIER" width={448} height={92} sizes="132px" className="block h-auto w-full" />
            </li>
          </ul>
        </header>

        {/* MAP + SOCIAL FEED */}

        <section className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_370px]">

          {/* MAP */}

          <div className="relative h-[62vh] min-h-[460px] overflow-hidden border-4 border-[#405b78] bg-[#10243a]">

            <div
              ref={mapContainer}
              className="h-full w-full"
            />

            {loading && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06111f]">

                <p className="animate-pulse font-black tracking-[0.25em]">
                  LOCATING SKIERJON...
                </p>

              </div>
            )}

            {error && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06111f] p-6 text-center">

                <div>
                  <p className="font-black">
                    TRACKER CONNECTION ERROR
                  </p>

                  <p className="mt-2 text-sm text-[#90a9c3]">
                    {error}
                  </p>
                </div>

              </div>
            )}

            {/* NEW SIGNAL */}

            {newSignal && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#06111f]/85 p-6 text-center">

                <div className="border-4 border-white bg-[#071625] px-8 py-8 shadow-[8px_8px_0_#000]">

                  <p className="animate-pulse text-xs font-black tracking-[0.35em] text-[#90a9c3]">
                    SIGNAL ACQUIRED
                  </p>

                  <p className="mt-4 text-3xl font-black tracking-[0.08em] sm:text-4xl">
                    NEW SIGNAL
                    <br />
                    DETECTED
                  </p>

                  <p className="mt-5 text-sm font-bold tracking-[0.16em]">
                    {newSignal.city.toUpperCase()}
                    ,{" "}
                    {newSignal.state.toUpperCase()}
                  </p>

                </div>

              </div>
            )}

            {/* LATEST LABEL */}

            {latestSighting &&
              !selectedSighting &&
              !newSignal && (
                <div className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-[75%] border-2 border-[#6d88a8] bg-[#06111f]/95 px-4 py-3">

                  <p className="text-[10px] font-bold tracking-[0.2em] text-[#90a9c3] sm:text-xs">
                    ● LATEST SIGHTING
                  </p>

                  <p className="mt-1 font-black sm:text-xl">
                    {latestSighting.resort.toUpperCase()}
                  </p>

                </div>
              )}

            {/* RICH SIGHTING CARD */}

            {selectedSighting && (
              <div className="absolute bottom-4 left-4 right-4 z-20 max-h-[70%] overflow-y-auto border-4 border-[#6d88a8] bg-[#06111f]/95 p-5 shadow-[6px_6px_0_#02070d] sm:right-auto sm:w-[390px]">

                <div className="flex items-start justify-between gap-4">

                  <div>
                    <p className="text-[10px] font-black tracking-[0.22em] text-[#90a9c3]">

                      {String(
                        selectedSighting.id
                      ) ===
                      String(
                        latestSighting?.id
                      )
                        ? "● LATEST SIGHTING"
                        : `SIGHTING #${String(
                            getSightingNumber(
                              selectedSighting
                            )
                          ).padStart(
                            2,
                            "0"
                          )}`}

                    </p>

                    <h2 className="mt-2 text-xl font-black">
                      {selectedSighting.resort}
                    </h2>

                    <p className="mt-1 text-sm text-[#90a9c3]">
                      {selectedSighting.city},{" "}
                      {selectedSighting.state}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeSighting}
                    className="border border-[#405b78] px-3 py-1 text-lg font-black"
                  >
                    ×
                  </button>

                </div>

                <div className="mt-4 border-t border-[#405b78] pt-4">

                  <p className="text-xs font-bold tracking-[0.14em] text-[#90a9c3]">
                    {formatFullDate(
                      selectedSighting.visited_at
                    )}
                  </p>

                  <p className="mt-3 text-sm font-black tracking-[0.1em]">

                    {selectedSighting.kfed_landed
                      ? "✓ K-FED COMPLETED"
                      : "○ K-FED NOT LOGGED"}

                  </p>

                  {selectedSighting.caption && (
                    <p className="mt-4 text-sm leading-6">
                      {
                        selectedSighting.caption
                      }
                    </p>
                  )}

                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-2">

                  {selectedSighting.instagram_url && (
                    <a
                      href={
                        selectedSighting.instagram_url
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="border-2 border-white bg-white px-4 py-3 text-center text-xs font-black tracking-[0.12em] text-[#06111f]"
                    >
                      WATCH REEL →
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      shareSighting(
                        selectedSighting
                      )
                    }
                    className="border-2 border-[#6d88a8] px-4 py-3 text-xs font-black tracking-[0.12em]"
                  >
                    {String(sharedId) ===
                    String(
                      selectedSighting.id
                    )
                      ? "LINK COPIED ✓"
                      : "SHARE SIGHTING"}
                  </button>

                </div>

              </div>
            )}

          </div>

          {/* SOCIAL FEED */}

          <aside className="border-4 border-[#405b78] bg-[#071625]">

            <button
              type="button"
              onClick={() =>
                setFeedOpen(!feedOpen)
              }
              className="flex w-full items-center justify-between border-b-2 border-[#405b78] px-4 py-4 text-left"
            >

              <div>
                <p className="text-xs font-black tracking-[0.22em] text-[#90a9c3]">
                  KFAA
                </p>

                <p className="mt-1 text-lg font-black tracking-[0.12em]">
                  SIGHTING FEED
                </p>
              </div>

              <span className="text-xl font-black">
                {feedOpen ? "−" : "+"}
              </span>

            </button>

            {feedOpen && (
              <div className="max-h-[62vh] overflow-y-auto">

                {timelineSightings.map(
                  (sighting) => {
                    const isLatest =
                      String(sighting.id) ===
                      String(
                        latestSighting?.id
                      );

                    const number =
                      getSightingNumber(
                        sighting
                      );

                    const captionPreview =
                      sighting.caption &&
                      sighting.caption.length > 115
                        ? `${sighting.caption.slice(
                            0,
                            115
                          )}…`
                        : sighting.caption;

                    return (
                      <article
                        key={sighting.id}
                        className={`border-b-2 border-[#405b78] p-4 transition ${
                          String(
                            selectedSightingId
                          ) ===
                          String(
                            sighting.id
                          )
                            ? "bg-[#16314d]"
                            : "bg-[#071625] hover:bg-[#10243a]"
                        }`}
                      >

                        <div className="flex items-start justify-between gap-3">

                          <p className="text-xs font-black tracking-[0.18em] text-[#90a9c3]">
                            #
                            {String(
                              number
                            ).padStart(
                              2,
                              "0"
                            )}
                          </p>

                          {isLatest && (
                            <span className="border border-white px-2 py-1 text-[9px] font-black tracking-[0.15em]">
                              LATEST
                            </span>
                          )}

                        </div>

                        <h3 className="mt-2 text-lg font-black">
                          {sighting.resort}
                        </h3>

                        <p className="mt-1 text-xs text-[#90a9c3]">
                          {sighting.city},{" "}
                          {sighting.state} ·{" "}
                          {formatDate(
                            sighting.visited_at
                          )}
                        </p>

                        {captionPreview && (
                          <p className="mt-3 text-sm leading-5">
                            {captionPreview}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap gap-2">

                          <button
                            type="button"
                            onClick={() =>
                              focusSighting(
                                sighting
                              )
                            }
                            className="border-2 border-white px-3 py-2 text-[10px] font-black tracking-[0.12em]"
                          >
                            VIEW ON MAP
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              shareSighting(
                                sighting
                              )
                            }
                            className="border-2 border-[#405b78] px-3 py-2 text-[10px] font-black tracking-[0.12em]"
                          >
                            {String(
                              sharedId
                            ) ===
                            String(
                              sighting.id
                            )
                              ? "COPIED ✓"
                              : "SHARE"}
                          </button>

                          {sighting.instagram_url && (
                            <a
                              href={
                                sighting.instagram_url
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="border-2 border-[#405b78] px-3 py-2 text-[10px] font-black tracking-[0.12em]"
                            >
                              REEL →
                            </a>
                          )}

                        </div>

                      </article>
                    );
                  }
                )}

                {sightings.length === 0 &&
                  !loading && (
                    <div className="p-6 text-center text-sm text-[#90a9c3]">
                      NO SIGHTINGS DETECTED
                    </div>
                  )}

              </div>
            )}

          </aside>

        </section>

        {/* STATS */}

        <section className="grid grid-cols-3 border-t-4 border-[#6d88a8] text-center">

          <div className="border-r-2 border-[#405b78] p-4">

            <p className="text-2xl font-black sm:text-3xl">
              {String(resortCount).padStart(
                2,
                "0"
              )}
            </p>

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#90a9c3] sm:text-xs">
              RESORTS
            </p>

          </div>

          <div className="border-r-2 border-[#405b78] p-4">

            <p className="text-2xl font-black sm:text-3xl">
              {String(stateCount).padStart(
                2,
                "0"
              )}
            </p>

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#90a9c3] sm:text-xs">
              STATES
            </p>

          </div>

          <div className="p-4">

            <p className="text-2xl font-black sm:text-3xl">
              {String(kfedCount).padStart(
                2,
                "0"
              )}
            </p>

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#90a9c3] sm:text-xs">
              K-FEDS
            </p>

          </div>

        </section>

        {/* TICKER */}

        <footer className="border-t-4 border-[#6d88a8] bg-[#02070d] px-5 py-3">

          <p className="text-xs font-black tracking-[0.12em] sm:text-sm sm:tracking-[0.16em]">

            {latestSighting
              ? `● SKIERJON LAST SPOTTED: ${latestSighting.resort.toUpperCase()} — ${latestSighting.state.toUpperCase()}`
              : "● AWAITING FIRST SKIERJON SIGHTING"}

          </p>

        </footer>

      </div>

    </main>
  );
}