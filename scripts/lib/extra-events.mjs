import { formatEt } from "./time.mjs";

function slugify(value) {
  const slug = String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "extra";
}

function broadcastOf(item) {
  const name = String(item.broadcast ?? "FloRacing").trim() || "FloRacing";
  const kind = item.broadcastKind === "tv" ? "tv" : "streaming";
  return {
    name,
    kind,
    market: "national",
    region: "us",
    lang: "en",
    origin: "listed",
  };
}

export function listingsFromExtra(extra, { start, end } = {}) {
  const rows = Array.isArray(extra) ? extra : (extra?.events ?? []);
  const listings = [];
  const leagues = [];
  const pins = new Map();
  const seenLeagues = new Set();
  const warnings = [];

  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id ?? "").trim();
    const name = String(item.name ?? "").trim();
    if (!id || !name || !item.start) {
      warnings.push(`extra event skipped: id, name, and start are required (${id || name || "blank"})`);
      continue;
    }
    let when;
    try {
      when = formatEt(item.start);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnings.push(`extra event ${id}: ${message}`);
      continue;
    }
    if (start && when.date < start) continue;
    if (end && when.date > end) continue;

    const league = String(item.league ?? "Short Track").trim() || "Short Track";
    const leagueSlug = String(item.leagueSlug ?? slugify(league)).trim() || slugify(league);
    const sportSlug = String(item.sportSlug ?? "racing").trim() || "racing";
    const sport = String(item.sport ?? "Auto Racing").trim() || "Auto Racing";
    const competition = String(item.competition ?? league).trim() || league;
    const emoji = item.emoji || "🏎️";
    const color = item.color || "#c5e4ff";
    const note = String(item.note ?? "").trim();
    const broadcast = broadcastOf(item);
    const where = broadcast.name;
    const stage = note || null;
    const listing = {
      id,
      date: when.date,
      start: new Date(item.start).toISOString(),
      timeEt: when.timeEt,
      timeTbd: false,
      timeZoneAbbr: when.timeZoneAbbr,
      weekday: when.weekday,
      dateLabel: when.dateLabel,
      sport,
      sportSlug,
      emoji,
      league,
      leagueSlug,
      competition,
      stage,
      season: null,
      week: null,
      name,
      shortName: name,
      format: "race",
      status: "scheduled",
      statusDetail: note || "Scheduled",
      venue: item.venue ? String(item.venue) : null,
      teams: [],
      broadcasts: [broadcast],
      channels: broadcast.kind === "tv" ? [broadcast.name] : [],
      streaming: broadcast.kind === "streaming" ? [broadcast.name] : [],
      broadcastSummary: broadcast.name,
      odds: null,
      favorite: false,
      favoriteIds: [],
      favoriteNames: [],
      color,
      headline: `${when.dateLabel} · ${when.timeEt} ET · ${name} · ${league}${stage ? ` · ${stage}` : ""} · ${where}`,
      link: item.link ? String(item.link) : null,
      session: null,
    };
    listings.push(listing);
    if (item.mustWatch) {
      pins.set(`${leagueSlug}:${id}`, {
        id: String(item.mustWatchReasonId ?? "family-pick"),
        label: String(item.mustWatchReason ?? "Family pick"),
      });
    }
    if (!seenLeagues.has(leagueSlug)) {
      seenLeagues.add(leagueSlug);
      leagues.push({
        slug: leagueSlug,
        label: league,
        sport: sportSlug,
        sportLabel: sport,
        emoji,
        competition,
        color,
      });
    }
  }

  return { listings, leagues, pins, warnings };
}

export function applyWatchPins(event, pins) {
  const pin = pins.get(`${event.leagueSlug}:${event.id}`);
  if (!pin) return;
  const reasons = event.mustWatchReasons ?? [];
  event.mustWatch = true;
  event.mustWatchReasons = reasons.some((reason) => reason.id === pin.id) ? reasons : [pin, ...reasons];
}
