/* Renders text with **bold** parts. Plain React nodes only, so nothing in the text can inject HTML. */
export default function Rich({ text }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}
