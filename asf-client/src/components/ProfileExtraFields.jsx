import { DIVISIONS, DISTRICTS_BY_DIVISION } from '../data/bdGeo.js'

// Step 10d: the profile fields added in Step 10 (division, district, WhatsApp, Facebook).
// Shared by ProfileSetup (new profiles) and the dashboard "Complete your profile" card (old profiles).
// `value` = { division, district, whatsapp, facebookUrl }; `phone` is only used by the "same as phone" box.
export default function ProfileExtraFields({ value, onChange, phone = '', idPrefix = 'pf' }) {
  const set = (patch) => onChange({ ...value, ...patch })
  const districts = DISTRICTS_BY_DIVISION[value.division] || []
  const sameAsPhone = Boolean(phone) && value.whatsapp === phone

  return (
    <>
      <div className="grid2">
        <label htmlFor={`${idPrefix}-division`}>Division
          <select id={`${idPrefix}-division`} value={value.division} onChange={(e) => set({ division: e.target.value, district: '' })} required>
            <option value="">Choose your division</option>
            {DIVISIONS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label htmlFor={`${idPrefix}-district`}>District
          <select id={`${idPrefix}-district`} value={value.district} onChange={(e) => set({ district: e.target.value })} required disabled={!value.division}>
            <option value="">{value.division ? 'Choose your district' : 'Choose a division first'}</option>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      </div>
      <p className="muted">Where you live or study. It is used for festival statistics.</p>
      <label htmlFor={`${idPrefix}-wa`}>WhatsApp number (optional)
        <input id={`${idPrefix}-wa`} value={value.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} type="tel" inputMode="tel" autoComplete="off" placeholder="01XXXXXXXXX" />
      </label>
      <label className="fld__check">
        <input type="checkbox" checked={sameAsPhone} disabled={!phone} onChange={(e) => set({ whatsapp: e.target.checked ? phone : '' })} />
        <span>Same as my phone number</span>
      </label>
      <label htmlFor={`${idPrefix}-fb`}>Facebook profile link (optional)
        <input id={`${idPrefix}-fb`} value={value.facebookUrl} onChange={(e) => set({ facebookUrl: e.target.value })} type="url" inputMode="url" autoComplete="off" placeholder="https://facebook.com/your.name" />
      </label>
    </>
  )
}

// Client-side check that mirrors the server rules (the server stays the judge). Returns a message or ''.
export function checkExtraFields(v, { normalizeBdPhone, isFacebookUrl }) {
  if (!v.division) return 'Choose your division.'
  if (!v.district) return 'Choose your district.'
  if (v.whatsapp.trim() && !normalizeBdPhone(v.whatsapp.trim())) return 'WhatsApp number must be a Bangladesh mobile such as 01XXXXXXXXX.'
  if (v.facebookUrl.trim() && !isFacebookUrl(v.facebookUrl.trim())) return 'Facebook link must be a facebook.com or fb.com address.'
  return ''
}
