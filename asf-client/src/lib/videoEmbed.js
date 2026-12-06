/* Turns a YouTube or Facebook video link into an embeddable address. Returns null for any other link. */
export function toEmbed(url) {
  if (!url) return null
  let u
  try { u = new URL(url) } catch { return null }
  const host = u.hostname.replace(/^www\./, '')
  let id = null
  if (host === 'youtu.be') id = u.pathname.slice(1)
  else if (host === 'youtube.com' || host === 'm.youtube.com') {
    id = u.searchParams.get('v') || (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : null)
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`
  if (host === 'facebook.com' || host === 'fb.watch' || host === 'm.facebook.com') {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`
  }
  return null
}
