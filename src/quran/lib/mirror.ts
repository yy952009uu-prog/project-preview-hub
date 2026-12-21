/**
 * The online books (tafsir, hadith, translations, history) are GitHub repositories of other people.
 * The owner keeps their own copy (a fork with the same repository name) under this account, and the
 * app reads from it whenever the original address stops answering.
 */
export const MIRROR_OWNER = "hamza11289080-del";

/** The address itself, then the same file in the owner's copy. */
export function mirrorsOf(url: string): string[] {
  const out = [url];
  const cdn = /^https:\/\/(?:cdn|fastly)\.jsdelivr\.net\/gh\/([^/]+)\/([^@/]+)@([^/]+)\/(.+)$/.exec(url);
  if (cdn && cdn[1] !== MIRROR_OWNER) {
    out.push(`https://cdn.jsdelivr.net/gh/${MIRROR_OWNER}/${cdn[2]}@${cdn[3]}/${cdn[4]}`);
    out.push(`https://raw.githubusercontent.com/${MIRROR_OWNER}/${cdn[2]}/${cdn[3]}/${cdn[4]}`);
  }
  const raw = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/(.+)$/.exec(url);
  if (raw && raw[1] !== MIRROR_OWNER) out.push(`https://raw.githubusercontent.com/${MIRROR_OWNER}/${raw[2]}`);
  return [...new Set(out)];
}

/** Fetches the first address that answers; throws only when none does. */
export async function fetchMirrored(url: string, init?: RequestInit): Promise<Response> {
  let last: Response | null = null;
  for (const address of mirrorsOf(url)) {
    try {
      const response = await fetch(address, init);
      if (response.ok) return response;
      last = response;
    } catch (error) {
      if (init?.signal?.aborted) throw error;
    }
  }
  if (last) return last;
  throw new Error("source unavailable");
}
