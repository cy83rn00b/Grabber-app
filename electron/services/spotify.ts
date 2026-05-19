/**
 * spotify.ts — Spotify metadata extraction and track resolution.
 * Handles playlists, albums, and single tracks with full pagination
 * and per-track unique album art via the Spotify Web API.
 * Direct TypeScript port of backend/spotify.py.
 */

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' +
    'AppleWebKit/537.36 (KHTML, like Gecko) ' +
    'Chrome/120.0.0.0 Safari/537.36',
};

interface SpotifyTrack {
  name: string;
  thumbnail?: string | null;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Get display metadata (title + thumbnail) for any Spotify URL. */
export async function getSpotifyMetadata(
  url: string
): Promise<{ title: string; thumbnail: string | null }> {
  let title = 'Spotify Track';
  let thumbnail: string | null = null;

  try {
    const resp = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (resp.ok) {
      const data = await resp.json();
      if (data.title) title = data.title;
      if (data.thumbnail_url) thumbnail = data.thumbnail_url;
    }
  } catch {
    // Ignore
  }

  if (title === 'Spotify Track' || !thumbnail) {
    const { type, id } = extractSpotifyId(url);
    if (type && id) {
      try {
        const embedUrl = `https://open.spotify.com/embed/${type}/${id}`;
        const resp = await fetch(embedUrl, {
          headers: HEADERS,
          signal: AbortSignal.timeout(10_000),
        });
        if (resp.ok) {
          const text = await resp.text();
          const match = text.match(
            /<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/
          );
          if (match) {
            const data = JSON.parse(match[1]);
            const entity = data?.props?.pageProps?.state?.data?.entity || {};
            if (entity.name) title = entity.name;
            const coverSources = entity?.coverArt?.sources || [];
            if (coverSources.length > 0) thumbnail = coverSources[0].url;
          }
        }
      } catch {
        // Ignore
      }
    }
  }

  return { title, thumbnail };
}

/**
 * Get ALL tracks from a Spotify playlist/album with unique album art.
 *
 * Strategy (in order of preference):
 *   1. Spotify Web API  — paginated, gives unique album art per track
 *   2. Embed + spclient — fallback if Web API fails
 *   3. oembed per-track — last resort
 */
export async function getSpotifyPlaylistTracks(url: string): Promise<SpotifyTrack[]> {
  const { type: itemType, id: itemId } = extractSpotifyId(url);
  if (!itemId) return fallbackOembed(url);

  // Try to get an access token from the embed page
  const { token, coverArt } = await getTokenAndCover(itemId, itemType!);

  if (token) {
    // Strategy 1: Spotify Web API with pagination
    const tracks = await fetchViaWebApi(token, itemId, itemType!);
    if (tracks.length > 0) {
      console.log(`Web API: got ${tracks.length} tracks with unique art`);
      return tracks;
    }
  }

  // Strategy 2: Embed trackList + spclient
  const tracks = await fetchViaEmbedAndSpclient(token, itemId, itemType!, coverArt);
  if (tracks.length > 0) {
    console.log(`Embed+spclient: got ${tracks.length} tracks`);
    return tracks;
  }

  // Strategy 3: oembed fallback
  return fallbackOembed(url);
}

/** Build YouTube search queries from Spotify track names. */
export async function getSpotifySearchQueries(url: string): Promise<SpotifyTrack[]> {
  if (url.includes('/track/')) {
    try {
      const resp = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
        { signal: AbortSignal.timeout(10_000) }
      );
      if (resp.ok) {
        const data = await resp.json();
        return [{ name: data.title || '', thumbnail: data.thumbnail_url || null }];
      }
    } catch {
      // Ignore
    }
    return [];
  }

  if (url.includes('/playlist/') || url.includes('/album/')) {
    return getSpotifyPlaylistTracks(url);
  }

  // Generic fallback
  try {
    const resp = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (resp.ok) {
      const data = await resp.json();
      return [{ name: data.title || '', thumbnail: data.thumbnail_url || null }];
    }
  } catch {
    // Ignore
  }
  return [];
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/** Parse a Spotify URL into { type, id }. */
function extractSpotifyId(url: string): { type: string | null; id: string | null } {
  try {
    const parts = url.replace(/\/+$/, '').split('?')[0].split('/');
    return { type: parts[parts.length - 2], id: parts[parts.length - 1] };
  } catch {
    return { type: null, id: null };
  }
}

/** Fetch the embed page and extract the access token + cover art URL. */
async function getTokenAndCover(
  itemId: string,
  itemType: string
): Promise<{ token: string | null; coverArt: string | null }> {
  try {
    const embedUrl = `https://open.spotify.com/embed/${itemType}/${itemId}`;
    const resp = await fetch(embedUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) return { token: null, coverArt: null };

    const text = await resp.text();
    const match = text.match(
      /<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/
    );
    if (!match) return { token: null, coverArt: null };

    const data = JSON.parse(match[1]);
    const pageProps = data?.props?.pageProps || {};

    const token =
      pageProps?.state?.settings?.session?.accessToken || null;

    const entity = pageProps?.state?.data?.entity || {};
    const coverSources = entity?.coverArt?.sources || [];
    const coverArt = coverSources.length > 0 ? coverSources[0].url : null;

    return { token, coverArt };
  } catch (e) {
    console.error(`Token extraction failed: ${e}`);
    return { token: null, coverArt: null };
  }
}

/**
 * Use the Spotify Web API to get all tracks with unique album art.
 * Paginates through results 100 at a time.
 */
async function fetchViaWebApi(
  token: string,
  itemId: string,
  itemType: string
): Promise<SpotifyTrack[]> {
  if (itemType === 'album') {
    return fetchAlbumViaWebApi(token, itemId);
  }
  if (itemType !== 'playlist') return [];

  const tracks: SpotifyTrack[] = [];
  const authHeader = { Authorization: `Bearer ${token}` };
  const endpoint = `https://api.spotify.com/v1/playlists/${itemId}/tracks`;
  let offset = 0;
  const limit = 100;

  while (true) {
    try {
      const resp = await fetch(
        `${endpoint}?limit=${limit}&offset=${offset}&fields=` +
          'items(track(name,artists(name),album(images))),next,total',
        { headers: authHeader, signal: AbortSignal.timeout(15_000) }
      );
      if (!resp.ok) {
        console.error(`Web API returned ${resp.status} at offset ${offset}`);
        break;
      }

      const data = await resp.json();
      const items = data.items || [];

      for (const item of items) {
        const track = item?.track;
        if (!track) continue;

        const name = track.name || 'Unknown';
        const artists = (track.artists || [])
          .map((a: any) => a.name || '')
          .join(', ');
        const images = track?.album?.images || [];
        const thumbnail = images.length > 0 ? images[0].url : null;

        tracks.push({
          name: artists ? `${name} - ${artists}` : name,
          thumbnail,
        });
      }

      if (!data.next) break;
      offset += limit;
    } catch (e) {
      console.error(`Web API pagination error at offset ${offset}: ${e}`);
      break;
    }
  }

  return tracks;
}

/** Fetch all tracks from an album. All tracks share the album's art. */
async function fetchAlbumViaWebApi(
  token: string,
  albumId: string
): Promise<SpotifyTrack[]> {
  try {
    const resp = await fetch(
      `https://api.spotify.com/v1/albums/${albumId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!resp.ok) return [];

    const data = await resp.json();
    const images = data.images || [];
    const albumArt = images.length > 0 ? images[0].url : null;

    const tracks: SpotifyTrack[] = [];
    for (const t of data?.tracks?.items || []) {
      const name = t.name || 'Unknown';
      const artists = (t.artists || [])
        .map((a: any) => a.name || '')
        .join(', ');
      tracks.push({
        name: artists ? `${name} - ${artists}` : name,
        thumbnail: albumArt,
      });
    }
    return tracks;
  } catch (e) {
    console.error(`Album API error: ${e}`);
    return [];
  }
}

/** Fallback: use embed trackList + spclient for full URIs + oembed names. */
async function fetchViaEmbedAndSpclient(
  token: string | null,
  itemId: string,
  itemType: string,
  coverArt: string | null
): Promise<SpotifyTrack[]> {
  try {
    const embedUrl = `https://open.spotify.com/embed/${itemType}/${itemId}`;
    const resp = await fetch(embedUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) return [];

    const text = await resp.text();
    const match = text.match(
      /<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/
    );
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const entity =
      data?.props?.pageProps?.state?.data?.entity || {};

    const embedTracks = entity?.trackList || [];
    const tracks: SpotifyTrack[] = [];
    for (const t of embedTracks) {
      const title = t.title || '';
      const subtitle = t.subtitle || '';
      if (title) {
        tracks.push({
          name: `${title} ${subtitle}`.trim(),
          thumbnail: coverArt,
        });
      }
    }

    // Try spclient for remaining tracks beyond embed's ~100 cap
    if (token && itemType === 'playlist') {
      try {
        const scResp = await fetch(
          `https://spclient.wg.spotify.com/playlist/v2/playlist/${itemId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(15_000),
          }
        );
        if (scResp.ok) {
          const scData = await scResp.json();
          const allUris = (scData?.contents?.items || [])
            .filter((i: any) => i?.uri?.startsWith('spotify:track:'))
            .map((i: any) => i.uri);

          if (allUris.length > tracks.length) {
            const remaining = allUris
              .slice(tracks.length)
              .map((u: string) => u.split(':').pop()!);
            console.log(
              `Resolving ${remaining.length} extra tracks via oembed...`
            );
            const extra = await batchOembed(remaining, coverArt);
            tracks.push(...extra);
          }
        }
      } catch (e) {
        console.error(`spclient fallback failed: ${e}`);
      }
    }

    return tracks;
  } catch (e) {
    console.error(`Embed+spclient failed: ${e}`);
    return [];
  }
}

/** Resolve track names + thumbnails via oembed in parallel. */
async function batchOembed(
  trackIds: string[],
  fallbackThumb: string | null
): Promise<SpotifyTrack[]> {
  const fetchOne = async (tid: string): Promise<SpotifyTrack> => {
    try {
      const resp = await fetch(
        `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${tid}`,
        { signal: AbortSignal.timeout(5_000) }
      );
      if (resp.ok) {
        const d = await resp.json();
        return {
          name: d.title || `Track ${tid}`,
          thumbnail: d.thumbnail_url || fallbackThumb,
        };
      }
    } catch {
      // Ignore
    }
    return { name: `Track ${tid}`, thumbnail: fallbackThumb };
  };

  // Process in batches of 10 for concurrency
  const results: SpotifyTrack[] = [];
  const batchSize = 10;
  for (let i = 0; i < trackIds.length; i += batchSize) {
    const batch = trackIds.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(fetchOne));
    results.push(...batchResults);
  }
  return results;
}

/** Last resort: return the playlist/album title as a single entry. */
async function fallbackOembed(url: string): Promise<SpotifyTrack[]> {
  try {
    const resp = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (resp.ok) {
      const data = await resp.json();
      return [{ name: data.title || '', thumbnail: data.thumbnail_url || null }];
    }
  } catch {
    // Ignore
  }
  return [];
}
