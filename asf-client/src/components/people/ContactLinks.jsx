import { I } from '../Icons.jsx'

const digits = (n) => `88${String(n).replace(/\D/g, '').replace(/^88/, '')}`

/* Call, WhatsApp, email and Facebook buttons for one person. Anything missing is skipped. */
export default function ContactLinks({ person: p }) {
  const links = [
    p.phone && { href: `tel:+${digits(p.phone)}`, label: p.phone, icon: I.phone },
    p.whatsapp && { href: `https://wa.me/${digits(p.whatsapp)}`, label: 'WhatsApp', icon: I.whatsapp, external: true },
    ...(p.emails || []).map((m) => ({ href: `mailto:${m}`, label: m, icon: I.mail })),
    p.facebook && { href: p.facebook, label: 'Facebook', icon: I.facebook, external: true },
  ].filter(Boolean)
  return (
    <ul className="plinks">
      {links.map((l) => (
        <li key={l.href}>
          <a href={l.href} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            <span className="foot__ic">{l.icon}</span><span>{l.label}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
