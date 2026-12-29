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
  const [introActive, setIntroActive] = useState(true);
  useEffect(() => {
    // Run alongside the data request. Direct sighting links skip the intro hold.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        new URLSearchParams(window.location.search).has("sighting")) {
      setIntroActive(false);
      return;
    }
    const introTimer = window.setTimeout(() => setIntroActive(false), 1100);
    return () => window.clearTimeout(introTimer);
  }, []);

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
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1600,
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

    // Tint the existing Mapbox basemap without filtering controls or markers.
    const trackerMap = map.current;
    trackerMap.once("load", () => {
      for (const layer of trackerMap.getStyle()?.layers ?? []) {
        if (layer.type === "background") {
          trackerMap.setPaintProperty(layer.id, "background-color", "#24254f");
        } else if (layer.type === "fill") {
          const water = /water|ocean|lake/i.test(layer.id);
          const park = /park|landcover|wood/i.test(layer.id);
          trackerMap.setPaintProperty(layer.id, "fill-color",
            water ? "#404bc5" : park ? "#303162" : "#292957");
        } else if (layer.type === "line") {
          trackerMap.setPaintProperty(layer.id, "line-color",
            /admin|boundary/i.test(layer.id) ? "#969bd0" : "#565992");
        } else if (layer.type === "symbol" && layer.layout?.["text-field"]) {
          trackerMap.setPaintProperty(layer.id, "text-color", "#e2e4ff");
          trackerMap.setPaintProperty(layer.id, "text-halo-color", "#202145");
        }
      }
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

      if (isLatest && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const pulseRing =
          document.createElement("div");

        pulseRing.style.gridArea = "1 / 1";
        pulseRing.style.width = "42px";
        pulseRing.style.height = "42px";
        pulseRing.style.border =
          "2px solid #ff647b";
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
        ? "36px"
        : "32px";

      markerDot.style.height = isLatest
        ? "36px"
        : "32px";

      markerDot.style.borderRadius = "50%";

      markerDot.style.background = isLatest
        ? "#c42b43"
        : "#4145f5";

      markerDot.style.border =
        "2px solid #fff";

      markerDot.style.boxShadow = isLatest
        ? "0 0 18px rgba(196,43,67,0.85)"
        : "0 0 7px rgba(65,69,245,0.65)";

      markerDot.textContent = String(index + 1).padStart(2, "0");
      markerDot.style.cssText += ";display:grid;place-items:center;color:white;font:bold 12px Arial,sans-serif;";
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
    if (introActive || loading || !latestSighting) return;
    if (typeof window === "undefined") return;

    const requestedId =
      new URLSearchParams(
        window.location.search
      ).get("sighting");

    if (requestedId) return;

    const storageKey =
      "kfaa-latest-signal-seen";

    let previouslySeen: string | null = null;
    try {
      previouslySeen = localStorage.getItem(storageKey);
    } catch {
      // Private browsing can disable storage.
    }

    if (
      previouslySeen ===
      String(latestSighting.id)
    ) {
      return;
    }

    setNewSignal(latestSighting);

    const focusTimer = window.setTimeout(() => {
      focusSighting(
        latestSighting,
        false
      );
    }, 700);

    const timer = window.setTimeout(() => {
      setNewSignal(null);

      try {
        localStorage.setItem(storageKey, String(latestSighting.id));
      } catch {
        // The map stays usable without cross-visit persistence.
      }
    }, 2600);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(timer);
    };
  }, [latestSighting, introActive, loading]);

  return (
    <main className="min-h-screen bg-[#f7f6f4] text-[#292957]">

      <style>{String.raw`
.kfaa-screen {
  position:absolute; inset:0; z-index:40; isolation:isolate; overflow:hidden;
  display:grid; grid-template-columns:minmax(0,1fr); place-items:center; padding:16px; text-align:center; color:#fff;
  background:radial-gradient(ellipse at center,#303266 0%,#24254f 65%,#191939 100%);
  font-family:Arial,Helvetica,sans-serif; font-weight:900;
}
.kfaa-screen::before,.kfaa-screen::after {
  content:""; position:absolute; inset:0; pointer-events:none; z-index:2;
}
.kfaa-screen::after {
  background:repeating-linear-gradient(0deg,rgba(7,7,39,.16) 0 1px,transparent 1px 4px);
  box-shadow:inset 0 0 70px rgba(6,4,29,.36);
}
.kfaa-screen::before {
  background:linear-gradient(transparent 0%,rgba(193,203,255,.075) 46%,rgba(177,196,255,.13) 50%,transparent 52%);
  animation:kfaa-roll 2.35s linear infinite;
}
.kfaa-search,.kfaa-title {
  position:relative; margin:0; text-shadow:-1.6px 0 #ff405d,1.6px 0 #485bff;
}
.kfaa-search {
  font-size:clamp(12px,2.7vw,21px); letter-spacing:.21em;
  animation:kfaa-pulse 1.65s ease-in-out infinite;
}
.kfaa-search::after,.kfaa-title::after {
  position:absolute; inset:0; color:white; clip-path:inset(42% 0 37% 0);
  text-shadow:-4px 0 #fa415e,4px 0 #354bff; opacity:0;
}
.kfaa-search::after { content:"LOCATING SKIERJON..."; animation:kfaa-tear 2.2s steps(1,end) infinite; }
.kfaa-alert {
  z-index:30; pointer-events:none;
  background:radial-gradient(ellipse,#191a40d9,#121333f5);
  animation:kfaa-reveal 2600ms linear forwards;
}
.kfaa-panel {
  position:relative; width:min(100%,410px); box-sizing:border-box; min-width:0;
  border:4px solid white; background:#292957; padding:30px 10px;
  box-shadow:7px 7px #c42b43,-3px -2px #4145f5;
  animation:kfaa-lock 440ms ease-out both;
}
.kfaa-acquired {
  margin:0; font-size:clamp(10px,2.3vw,13px); letter-spacing:.32em;
  color:#d4d8ff; animation:kfaa-pulse 1.65s ease-in-out infinite;
}
.kfaa-title {
  font-size:clamp(23px,6.2vw,41px); letter-spacing:.065em;
  line-height:1.08; margin:18px 0;
}
.kfaa-title::after {
  content:"NEW SIGNAL\A DETECTED"; white-space:pre-line;
  animation:kfaa-tear 1.4s steps(1,end) 1,kfaa-tear 1.4s steps(1,end) 2320ms 1;
}
.kfaa-place { font-size:13px; letter-spacing:.15em; margin:0; overflow-wrap:anywhere; }
@keyframes kfaa-roll {from{transform:translateY(-72%)}to{transform:translateY(72%)}}
@keyframes kfaa-pulse {0%,100%{opacity:1} 49%{opacity:.68} 52%{opacity:.78} 55%{opacity:.69}}
@keyframes kfaa-tear {
  0%,17%,100%{opacity:0}
  4%{opacity:.86;transform:translateX(-8px);clip-path:inset(22% 0 58%)}
  9%{opacity:.65;transform:translateX(6px);clip-path:inset(63% 0 19%)}
  13%{opacity:.76;transform:translateX(-3px);clip-path:inset(40% 0 48%)}
}
@keyframes kfaa-lock {
  0%{transform:scale(.88,.014);opacity:.45}
  22%{transform:scale(1,.04);opacity:1}
  51%{transform:translateX(-4px) skewX(-3deg) scaleY(1.015)}
  65%{transform:translateX(3px) skewX(2deg)}
  100%{transform:none}
}
@keyframes kfaa-reveal {
  0%,89%{opacity:1;transform:none}
  91%{transform:translateX(-3px) skewX(.7deg)}
  93%{transform:translateX(2px)}
  95%{transform:none;opacity:1}
  100%{transform:none;opacity:0}
}
@media(prefers-reduced-motion:reduce){
  .kfaa-screen,.kfaa-screen *,.kfaa-screen::before,.kfaa-screen *::after {animation:none!important}
  .kfaa-screen::before,.kfaa-screen::after,.kfaa-screen *::after{display:none}
  .kfaa-screen *{text-shadow:none}
}
`}</style>
      <div className="mx-auto max-w-[1450px] bg-[#f7f6f4]">

        {/* HEADER */}

        <header className="border-b-2 border-[#292957]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
            <div className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:flex sm:w-auto sm:gap-5">
              <TrackerImage
                src="/kfaa-logos/kfaa-color.webp"
                alt="K-Fed Across America"
                width={2047}
                height={1385}
                sizes="(min-width: 640px) 176px, 96px"
                className="h-auto w-24 shrink-0 sm:w-44"
                priority
              />
              <div className="contents min-w-0 flex-1 sm:block sm:text-left">
                <h1 className="text-center text-xl font-black leading-tight tracking-tight sm:text-left sm:text-3xl xl:text-4xl">
                  SKIERJON TRACKER
                </h1>
                <p className="col-span-2 whitespace-nowrap text-center text-[clamp(9px,3.1vw,14px)] font-bold leading-snug tracking-[0.02em] text-[#292957] sm:mt-1 sm:text-left sm:text-xs sm:tracking-[0.06em] xl:text-sm">
                  FIFTY RESORTS.{" "}
                  FIFTY K-FEDS.{" "}
                  <span className="text-[#c42b43]">ONE SKIERJON.</span>
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:w-auto">

              <a
                href="https://www.instagram.com/skierjon/"
                target="_blank"
                rel="noopener noreferrer"
                className="border-2 border-[#292957] bg-white px-2 py-3 text-center text-xs font-black tracking-wider shadow-[3px_3px_0_#292957] transition hover:bg-[#e9eaff] sm:px-5 sm:text-sm"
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
                  className="border-2 border-[#c42b43] bg-[#c42b43] px-2 py-3 text-center text-xs font-black tracking-wider text-white shadow-[3px_3px_0_#292957] transition hover:bg-[#a82037] sm:px-5 sm:text-sm"
                >
                  ◎ LOCATE SKIERJON
                </button>
              )}

            </div>

          </div>
          <ul aria-label="K-Fed Across America partners" className="isolate m-0 flex list-none items-center justify-center gap-5 border-t border-[#292957] bg-[#292957] px-3 py-2 sm:gap-12">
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

          <div className="relative h-[62vh] min-h-[460px] overflow-hidden border-2 border-[#292957] bg-[#24254f]">

            <div
              ref={mapContainer}
              className="h-full w-full"
            />

            {!error && (loading || introActive) && (
              <div className="kfaa-screen" role="status">
                <p className="kfaa-search">LOCATING SKIERJON...</p>
              </div>
            )}

            {error && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#292957] text-white p-6 text-center">

                <div>
                  <p className="font-black">
                    TRACKER CONNECTION ERROR
                  </p>

                  <p className="mt-2 text-sm text-[#bfc5f6]">
                    {error}
                  </p>
                </div>

              </div>
            )}

            {/* NEW SIGNAL */}

            {newSignal && (
              <div className="kfaa-screen kfaa-alert" role="status">
                <div className="kfaa-panel">
                  <p className="kfaa-acquired">SIGNAL ACQUIRED</p>
                  <p className="kfaa-title">NEW SIGNAL<br />DETECTED</p>
                  <p className="kfaa-place">
                    {newSignal.city.toUpperCase()},{" "}{newSignal.state.toUpperCase()}
                  </p>
                </div>
              </div>
            )}

            {/* LATEST LABEL */}

            {latestSighting &&
              !selectedSighting &&
              !newSignal && (
                <div className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-[75%] border-l-[6px] border-[#c42b43] bg-white text-[#292957] px-4 py-3">

                  <p className="text-[10px] font-bold tracking-[0.2em] text-[#c42b43] sm:text-xs">
                    ● LATEST SIGHTING
                  </p>

                  <p className="mt-1 font-black sm:text-xl">
                    {latestSighting.resort.toUpperCase()}
                  </p>

                </div>
              )}

            {/* RICH SIGHTING CARD */}

            {selectedSighting && (
              <div className="absolute bottom-4 left-4 right-4 z-20 max-h-[70%] overflow-y-auto border-2 border-[#292957] bg-white text-[#292957] p-5 shadow-[6px_6px_0_#292957] sm:right-auto sm:w-[390px]">

                <div className="flex items-start justify-between gap-4">

                  <div>
                    <p className="text-[10px] font-black tracking-[0.22em] text-[#525484]">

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

                    <p className="mt-1 text-sm text-[#525484]">
                      {selectedSighting.city},{" "}
                      {selectedSighting.state}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeSighting}
                    className="border border-[#292957] px-3 py-1 text-lg font-black"
                  >
                    ×
                  </button>

                </div>

                <div className="mt-4 border-t border-[#292957] pt-4">

                  <p className="text-xs font-bold tracking-[0.14em] text-[#525484]">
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
                      className="border-2 border-[#c42b43] bg-[#c42b43] px-4 py-3 text-center text-xs font-black tracking-[0.12em] text-white"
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
                    className="border-2 border-[#292957] px-4 py-3 text-xs font-black tracking-[0.12em]"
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

          <aside className="border-2 border-[#292957] bg-white">

            <button
              type="button"
              onClick={() =>
                setFeedOpen(!feedOpen)
              }
              className="flex w-full items-center justify-between border-b-2 border-[#292957] bg-[#292957] px-4 py-4 text-left text-white"
            >

              <div>
                <p className="text-xs font-black tracking-[0.22em] text-[#bfc5f6]">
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
                        className={`border-b border-[#d6d6e5] p-4 transition ${
                          String(
                            selectedSightingId
                          ) ===
                          String(
                            sighting.id
                          )
                            ? "bg-[#e5e6ff] ring-2 ring-inset ring-[#4145f5]"
                            : isLatest
                              ? "border-l-4 border-l-[#c42b43] bg-[#fff2f2] hover:bg-[#ffe7eb]"
                              : "bg-white hover:bg-[#f1f1fe]"
                        }`}
                      >

                        <div className="flex items-start justify-between gap-3">

                          <p className="text-xs font-black tracking-[0.18em] text-[#525484]">
                            #
                            {String(
                              number
                            ).padStart(
                              2,
                              "0"
                            )}
                          </p>

                          {isLatest && (
                            <span className="border border-[#c42b43] bg-[#c42b43] text-white px-2 py-1 text-[9px] font-black tracking-[0.15em]">
                              LATEST
                            </span>
                          )}

                        </div>

                        <h3 className="mt-2 text-lg font-black">
                          {sighting.resort}
                        </h3>

                        <p className="mt-1 text-xs text-[#525484]">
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
                            className="border-2 border-[#292957] bg-[#292957] text-white px-3 py-2 text-[10px] font-black tracking-[0.12em]"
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
                            className="border-2 border-[#292957] px-3 py-2 text-[10px] font-black tracking-[0.12em]"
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
                              className="border-2 border-[#292957] px-3 py-2 text-[10px] font-black tracking-[0.12em]"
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
                    <div className="p-6 text-center text-sm text-[#525484]">
                      NO SIGHTINGS DETECTED
                    </div>
                  )}

              </div>
            )}

          </aside>

        </section>

        {/* STATS */}

        <section className="grid grid-cols-3 border-t-2 border-[#292957] bg-white text-center">

          <div className="border-r border-[#d6d6e5] p-4">

            <p className="text-2xl font-black sm:text-3xl">
              {String(resortCount).padStart(
                2,
                "0"
              )}
            </p>

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#525484] sm:text-xs">
              RESORTS
            </p>

          </div>

          <div className="border-r border-[#d6d6e5] p-4">

            <p className="text-2xl font-black sm:text-3xl">
              {String(stateCount).padStart(
                2,
                "0"
              )}
            </p>

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#525484] sm:text-xs">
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

            <p className="mt-1 text-[10px] tracking-[0.18em] text-[#525484] sm:text-xs">
              K-FEDS
            </p>

          </div>

        </section>

        {/* TICKER */}

        <footer className="bg-[#c42b43] text-white px-5 py-3">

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