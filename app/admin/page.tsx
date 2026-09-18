"use client";

import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Mode = "submit" | "manual" | "edit";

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

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loggedIn, setLoggedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const [mode, setMode] = useState<Mode>("submit");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // NEW SIGHTING FIELDS
  const [resort, setResort] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [caption, setCaption] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [kfedLanded, setKfedLanded] = useState(true);
  const [published, setPublished] = useState(true);

  // MANUAL SIGHTING FIELDS
  const [manualLatitude, setManualLatitude] = useState("");
  const [manualLongitude, setManualLongitude] = useState("");
  const [manualVisitedAt, setManualVisitedAt] = useState("");

  // EXISTING SIGHTINGS
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [editingId, setEditingId] = useState<number | string | null>(null);

  const [editResort, setEditResort] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editState, setEditState] = useState("");
  const [editLatitude, setEditLatitude] = useState("");
  const [editLongitude, setEditLongitude] = useState("");
  const [editVisitedAt, setEditVisitedAt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editInstagramUrl, setEditInstagramUrl] = useState("");
  const [editKfedLanded, setEditKfedLanded] = useState(true);
  const [editPublished, setEditPublished] = useState(true);

  useEffect(() => {
    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setLoggedIn(Boolean(session));
      setCheckingSession(false);
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(Boolean(session));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (loggedIn) {
      loadSightings();
    }
  }, [loggedIn]);

  async function loadSightings() {
    const { data, error } = await supabase
      .from("sightings")
      .select("*")
      .order("visited_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setSightings(data || []);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setLoggedIn(true);
    setPassword("");
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();

    setLoggedIn(false);
    setMessage("");
  }

  function getCurrentPosition(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject({
          code: 0,
          message: "Geolocation not supported.",
        });

        return;
      }

      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      });
    });
  }

  function clearNewSightingForm() {
    setResort("");
    setCity("");
    setState("");
    setCaption("");
    setInstagramUrl("");
    setKfedLanded(true);
    setPublished(true);

    setManualLatitude("");
    setManualLongitude("");
    setManualVisitedAt("");
  }

  async function handleCurrentSighting(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setLoading(true);
    setMessage("LOCATING SKIERJON...");

    try {
      const position = await getCurrentPosition();

      const { error } = await supabase.from("sightings").insert({
        resort,
        city,
        state,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        visited_at: new Date().toISOString(),
        caption: caption || null,
        instagram_url: instagramUrl || null,
        kfed_landed: kfedLanded,
        published,
      });

      if (error) {
        setMessage(error.message);
        setLoading(false);
        return;
      }

      setMessage("SIGHTING PUBLISHED");
      clearNewSightingForm();
      await loadSightings();
    } catch (error: unknown) {
      const locationError = error as {
        code?: number;
      };

      if (locationError.code === 1) {
        setMessage("LOCATION ACCESS DENIED");
      } else if (locationError.code === 2) {
        setMessage("LOCATION UNAVAILABLE");
      } else if (locationError.code === 3) {
        setMessage("LOCATION REQUEST TIMED OUT");
      } else {
        setMessage("COULD NOT ACQUIRE LOCATION");
      }
    }

    setLoading(false);
  }

  async function handleManualSighting(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setLoading(true);
    setMessage("");

    const latitude = Number(manualLatitude);
    const longitude = Number(manualLongitude);

    if (
      Number.isNaN(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      setMessage("ENTER A VALID LATITUDE");
      setLoading(false);
      return;
    }

    if (
      Number.isNaN(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      setMessage("ENTER A VALID LONGITUDE");
      setLoading(false);
      return;
    }

    if (!manualVisitedAt) {
      setMessage("ENTER THE DATE AND TIME");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("sightings").insert({
      resort,
      city,
      state,
      latitude,
      longitude,
      visited_at: new Date(manualVisitedAt).toISOString(),
      caption: caption || null,
      instagram_url: instagramUrl || null,
      kfed_landed: kfedLanded,
      published,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setMessage("MANUAL SIGHTING PUBLISHED");
    clearNewSightingForm();
    await loadSightings();

    setLoading(false);
  }

  function isoToLocalInput(iso: string) {
    const date = new Date(iso);

    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offset * 60 * 1000);

    return localDate.toISOString().slice(0, 16);
  }

  function startEditing(sighting: Sighting) {
    setEditingId(sighting.id);

    setEditResort(sighting.resort);
    setEditCity(sighting.city);
    setEditState(sighting.state);

    setEditLatitude(String(sighting.latitude));
    setEditLongitude(String(sighting.longitude));

    setEditVisitedAt(
      isoToLocalInput(sighting.visited_at)
    );

    setEditCaption(sighting.caption || "");
    setEditInstagramUrl(sighting.instagram_url || "");

    setEditKfedLanded(sighting.kfed_landed);
    setEditPublished(sighting.published);

    setMessage("");
  }

  function cancelEditing() {
    setEditingId(null);
    setMessage("");
  }

  async function saveEdit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (editingId === null) return;

    setLoading(true);
    setMessage("");

    const latitude = Number(editLatitude);
    const longitude = Number(editLongitude);

    if (
      Number.isNaN(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      setMessage("ENTER A VALID LATITUDE");
      setLoading(false);
      return;
    }

    if (
      Number.isNaN(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      setMessage("ENTER A VALID LONGITUDE");
      setLoading(false);
      return;
    }

    const { error } = await supabase
      .from("sightings")
      .update({
        resort: editResort,
        city: editCity,
        state: editState,
        latitude,
        longitude,
        visited_at: new Date(editVisitedAt).toISOString(),
        caption: editCaption || null,
        instagram_url: editInstagramUrl || null,
        kfed_landed: editKfedLanded,
        published: editPublished,
      })
      .eq("id", editingId);

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setEditingId(null);
    setMessage("SIGHTING UPDATED");

    await loadSightings();

    setLoading(false);
  }

  async function deleteSighting(id: number | string) {
    const confirmed = window.confirm(
      "Delete this sighting permanently?"
    );

    if (!confirmed) return;

    setLoading(true);
    setMessage("");

    const { error } = await supabase
      .from("sightings")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setMessage("SIGHTING DELETED");

    if (editingId === id) {
      setEditingId(null);
    }

    await loadSightings();

    setLoading(false);
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#06111f] text-white">
        <p className="font-bold tracking-[0.25em]">
          CHECKING ACCESS...
        </p>
      </main>
    );
  }

  if (!loggedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#06111f] p-4 text-white">
        <div className="w-full max-w-md border-4 border-[#6d88a8] bg-[#0b1b2c] shadow-[8px_8px_0_#02070d]">

          <header className="border-b-4 border-[#6d88a8] px-6 py-5">
            <p className="text-xs tracking-[0.25em] text-[#90a9c3]">
              RESTRICTED ACCESS
            </p>

            <h1 className="mt-1 text-3xl font-black tracking-[0.12em]">
              SKIERJON ADMIN
            </h1>
          </header>

          <form
            onSubmit={handleLogin}
            className="space-y-5 p-6"
          >
            <div>
              <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                EMAIL
              </label>

              <input
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                required
                autoComplete="email"
                className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                PASSWORD
              </label>

              <input
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                required
                autoComplete="current-password"
                className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
              />
            </div>

            <button
              disabled={loading}
              className="w-full border-2 border-white bg-white px-5 py-3 font-black tracking-[0.18em] text-[#06111f]"
            >
              {loading
                ? "AUTHENTICATING..."
                : "ENTER TRACKER"}
            </button>

            {message && (
              <div className="border-2 border-[#405b78] bg-[#06111f] p-3">
                {message}
              </div>
            )}
          </form>

        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#06111f] p-4 text-white">

      <div className="mx-auto max-w-3xl border-4 border-[#6d88a8] bg-[#0b1b2c] shadow-[8px_8px_0_#02070d]">

        <header className="border-b-4 border-[#6d88a8] px-6 py-5">

          <p className="text-xs tracking-[0.25em] text-[#90a9c3]">
            PRIVATE ACCESS
          </p>

          <h1 className="mt-1 text-3xl font-black tracking-[0.12em]">
            SKIERJON ADMIN
          </h1>

        </header>

        {/* THREE MAIN OPTIONS */}

        <nav className="grid grid-cols-3 border-b-4 border-[#6d88a8]">

          <button
            onClick={() => {
              setMode("submit");
              setMessage("");
            }}
            className={`border-r-2 border-[#405b78] px-2 py-4 text-xs font-black tracking-[0.1em] sm:text-sm ${
              mode === "submit"
                ? "bg-white text-[#06111f]"
                : "bg-[#10243a]"
            }`}
          >
            SUBMIT
            <span className="hidden sm:inline"> SIGHTING</span>
          </button>

          <button
            onClick={() => {
              setMode("manual");
              setMessage("");
            }}
            className={`border-r-2 border-[#405b78] px-2 py-4 text-xs font-black tracking-[0.1em] sm:text-sm ${
              mode === "manual"
                ? "bg-white text-[#06111f]"
                : "bg-[#10243a]"
            }`}
          >
            MANUAL
            <span className="hidden sm:inline"> SIGHTING</span>
          </button>

          <button
            onClick={() => {
              setMode("edit");
              setMessage("");
            }}
            className={`px-2 py-4 text-xs font-black tracking-[0.1em] sm:text-sm ${
              mode === "edit"
                ? "bg-white text-[#06111f]"
                : "bg-[#10243a]"
            }`}
          >
            EDIT
            <span className="hidden sm:inline"> SIGHTINGS</span>
          </button>

        </nav>

        {/* CURRENT SIGHTING */}

        {mode === "submit" && (
          <form
            onSubmit={handleCurrentSighting}
            className="space-y-5 p-6"
          >
            <div className="border-2 border-[#405b78] bg-[#06111f] p-4">

              <p className="text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                LIVE SIGHTING
              </p>

              <p className="mt-2 text-sm leading-6">
                Publishing captures your current GPS location once
                and stamps the current date and time.
              </p>

            </div>

            <NewSightingFields
              resort={resort}
              setResort={setResort}
              city={city}
              setCity={setCity}
              state={state}
              setState={setState}
              caption={caption}
              setCaption={setCaption}
              instagramUrl={instagramUrl}
              setInstagramUrl={setInstagramUrl}
              kfedLanded={kfedLanded}
              setKfedLanded={setKfedLanded}
              published={published}
              setPublished={setPublished}
            />

            <button
              disabled={loading}
              className="w-full border-2 border-white bg-white px-5 py-4 font-black tracking-[0.18em] text-[#06111f] disabled:opacity-50"
            >
              {loading
                ? "LOCATING..."
                : "PUBLISH CURRENT SIGHTING"}
            </button>

            {message && <MessageBox message={message} />}

          </form>
        )}

        {/* MANUAL SIGHTING */}

        {mode === "manual" && (
          <form
            onSubmit={handleManualSighting}
            className="space-y-5 p-6"
          >
            <div className="border-2 border-[#405b78] bg-[#06111f] p-4">

              <p className="text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                MANUAL ENTRY
              </p>

              <p className="mt-2 text-sm leading-6">
                Use this if you forgot to submit while you were at
                the resort.
              </p>

            </div>

            <NewSightingFields
              resort={resort}
              setResort={setResort}
              city={city}
              setCity={setCity}
              state={state}
              setState={setState}
              caption={caption}
              setCaption={setCaption}
              instagramUrl={instagramUrl}
              setInstagramUrl={setInstagramUrl}
              kfedLanded={kfedLanded}
              setKfedLanded={setKfedLanded}
              published={published}
              setPublished={setPublished}
            />

            <div className="grid gap-4 md:grid-cols-2">

              <div>
                <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                  LATITUDE
                </label>

                <input
                  value={manualLatitude}
                  onChange={(event) =>
                    setManualLatitude(event.target.value)
                  }
                  required
                  placeholder="40.5980"
                  className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                  LONGITUDE
                </label>

                <input
                  value={manualLongitude}
                  onChange={(event) =>
                    setManualLongitude(event.target.value)
                  }
                  required
                  placeholder="-111.5828"
                  className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
                />
              </div>

            </div>

            <div>
              <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                DATE / TIME
              </label>

              <input
                type="datetime-local"
                value={manualVisitedAt}
                onChange={(event) =>
                  setManualVisitedAt(event.target.value)
                }
                required
                className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
              />
            </div>

            <button
              disabled={loading}
              className="w-full border-2 border-white bg-white px-5 py-4 font-black tracking-[0.18em] text-[#06111f] disabled:opacity-50"
            >
              {loading
                ? "TRANSMITTING..."
                : "PUBLISH MANUAL SIGHTING"}
            </button>

            {message && <MessageBox message={message} />}

          </form>
        )}

        {/* EDIT SIGHTINGS */}

        {mode === "edit" && (
          <section className="space-y-4 p-6">

            <div className="border-2 border-[#405b78] bg-[#06111f] p-4">

              <p className="text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                SIGHTING ARCHIVE
              </p>

              <p className="mt-2 text-sm">
                {sightings.length} sightings recorded.
              </p>

            </div>

            {message && <MessageBox message={message} />}

            {sightings.map((sighting) => (
              <div
                key={sighting.id}
                className="border-2 border-[#405b78] bg-[#06111f] p-4"
              >

                {editingId !== sighting.id ? (
                  <>
                    <div className="flex items-start justify-between gap-4">

                      <div>
                        <p className="text-lg font-black">
                          {sighting.resort}
                        </p>

                        <p className="mt-1 text-sm text-[#90a9c3]">
                          {sighting.city}, {sighting.state}
                        </p>

                        <p className="mt-1 text-xs text-[#90a9c3]">
                          {new Date(
                            sighting.visited_at
                          ).toLocaleString()}
                        </p>
                      </div>

                      <div className="text-right text-xs font-bold">
                        {sighting.published
                          ? "● PUBLISHED"
                          : "○ HIDDEN"}
                      </div>

                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">

                      <button
                        type="button"
                        onClick={() =>
                          startEditing(sighting)
                        }
                        className="border-2 border-white px-4 py-3 text-sm font-black tracking-[0.12em]"
                      >
                        EDIT
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          deleteSighting(sighting.id)
                        }
                        className="border-2 border-[#6d88a8] px-4 py-3 text-sm font-black tracking-[0.12em]"
                      >
                        DELETE
                      </button>

                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={saveEdit}
                    className="space-y-4"
                  >

                    <p className="font-black tracking-[0.15em]">
                      EDIT SIGHTING
                    </p>

                    <TextField
                      label="RESORT"
                      value={editResort}
                      setValue={setEditResort}
                    />

                    <div className="grid gap-4 md:grid-cols-2">

                      <TextField
                        label="CITY"
                        value={editCity}
                        setValue={setEditCity}
                      />

                      <TextField
                        label="STATE"
                        value={editState}
                        setValue={setEditState}
                      />

                    </div>

                    <div className="grid gap-4 md:grid-cols-2">

                      <TextField
                        label="LATITUDE"
                        value={editLatitude}
                        setValue={setEditLatitude}
                      />

                      <TextField
                        label="LONGITUDE"
                        value={editLongitude}
                        setValue={setEditLongitude}
                      />

                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                        DATE / TIME
                      </label>

                      <input
                        type="datetime-local"
                        value={editVisitedAt}
                        onChange={(event) =>
                          setEditVisitedAt(
                            event.target.value
                          )
                        }
                        required
                        className="w-full border-2 border-[#405b78] bg-[#0b1b2c] px-4 py-3 outline-none focus:border-white"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
                        CAPTION
                      </label>

                      <textarea
                        rows={3}
                        value={editCaption}
                        onChange={(event) =>
                          setEditCaption(
                            event.target.value
                          )
                        }
                        className="w-full border-2 border-[#405b78] bg-[#0b1b2c] px-4 py-3 outline-none focus:border-white"
                      />
                    </div>

                    <TextField
                      label="INSTAGRAM URL"
                      value={editInstagramUrl}
                      setValue={setEditInstagramUrl}
                    />

                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={editKfedLanded}
                        onChange={(event) =>
                          setEditKfedLanded(
                            event.target.checked
                          )
                        }
                      />

                      <span className="text-sm font-bold">
                        K-FED LANDED
                      </span>
                    </label>

                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={editPublished}
                        onChange={(event) =>
                          setEditPublished(
                            event.target.checked
                          )
                        }
                      />

                      <span className="text-sm font-bold">
                        PUBLISHED
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-3">

                      <button
                        disabled={loading}
                        className="border-2 border-white bg-white px-4 py-3 text-sm font-black text-[#06111f]"
                      >
                        SAVE
                      </button>

                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="border-2 border-[#405b78] px-4 py-3 text-sm font-black"
                      >
                        CANCEL
                      </button>

                    </div>

                  </form>
                )}

              </div>
            ))}

          </section>
        )}

        <div className="border-t-4 border-[#6d88a8] p-6">

          <button
            type="button"
            onClick={handleLogout}
            className="w-full border-2 border-[#405b78] px-5 py-3 text-sm font-bold tracking-[0.15em]"
          >
            LOG OUT
          </button>

        </div>

      </div>

    </main>
  );
}

function MessageBox({
  message,
}: {
  message: string;
}) {
  return (
    <div className="border-2 border-[#6d88a8] bg-[#06111f] p-4 text-center font-bold tracking-[0.1em]">
      {message}
    </div>
  );
}

function TextField({
  label,
  value,
  setValue,
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
        {label}
      </label>

      <input
        value={value}
        onChange={(event) =>
          setValue(event.target.value)
        }
        required
        className="w-full border-2 border-[#405b78] bg-[#0b1b2c] px-4 py-3 outline-none focus:border-white"
      />
    </div>
  );
}

function NewSightingFields({
  resort,
  setResort,
  city,
  setCity,
  state,
  setState,
  caption,
  setCaption,
  instagramUrl,
  setInstagramUrl,
  kfedLanded,
  setKfedLanded,
  published,
  setPublished,
}: {
  resort: string;
  setResort: (value: string) => void;
  city: string;
  setCity: (value: string) => void;
  state: string;
  setState: (value: string) => void;
  caption: string;
  setCaption: (value: string) => void;
  instagramUrl: string;
  setInstagramUrl: (value: string) => void;
  kfedLanded: boolean;
  setKfedLanded: (value: boolean) => void;
  published: boolean;
  setPublished: (value: boolean) => void;
}) {
  return (
    <>
      <TextField
        label="RESORT"
        value={resort}
        setValue={setResort}
      />

      <div className="grid gap-4 md:grid-cols-2">

        <TextField
          label="CITY"
          value={city}
          setValue={setCity}
        />

        <TextField
          label="STATE"
          value={state}
          setValue={setState}
        />

      </div>

      <div>
        <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
          CAPTION
        </label>

        <textarea
          value={caption}
          onChange={(event) =>
            setCaption(event.target.value)
          }
          rows={4}
          placeholder="K-Fed secured."
          className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
        />
      </div>

      <div>
        <label className="mb-2 block text-xs font-bold tracking-[0.2em] text-[#90a9c3]">
          INSTAGRAM URL
        </label>

        <input
          value={instagramUrl}
          onChange={(event) =>
            setInstagramUrl(event.target.value)
          }
          placeholder="https://instagram.com/..."
          className="w-full border-2 border-[#405b78] bg-[#06111f] px-4 py-3 outline-none focus:border-white"
        />
      </div>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={kfedLanded}
          onChange={(event) =>
            setKfedLanded(event.target.checked)
          }
        />

        <span className="text-sm font-bold tracking-[0.1em]">
          K-FED LANDED
        </span>
      </label>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={published}
          onChange={(event) =>
            setPublished(event.target.checked)
          }
        />

        <span className="text-sm font-bold tracking-[0.1em]">
          PUBLISH IMMEDIATELY
        </span>
      </label>
    </>
  );
}