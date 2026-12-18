// Configuration for the DropBall (dropball.app) official-tournaments import.
// API docs: https://dropball.app/developers

// Fixed upstream — the server route never takes a URL from the client.
export const DROPBALL_API = "https://gateway.dropball.app/api/v1/actions"

// Feed paths of DropBall tournaments look like "dropball:ot_…"; the platform
// sub-feed is "dropball:tournaments". dy-client routes these to /api/dropball.
export const DROPBALL_FEED_PREFIX = "dropball:"
export const DROPBALL_TOURNAMENTS_FEED = `${DROPBALL_FEED_PREFIX}tournaments`

export const DROPBALL_PLATFORM_KEY = "dropball.official"

// Official tournament key, e.g. ot_aha5pd4eqsyp9bkkwfx4.
export const DROPBALL_KEY_RE = /^ot_[0-9a-z]{6,40}$/
