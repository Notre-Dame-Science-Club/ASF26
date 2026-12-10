import { useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'

/* Pick an institution by typing part of its name. value = institution id ('' = any). */
export default function InstitutionFilter({ value, onChange }) {
  const api = useAdminApi()
  const [text, setText] = useState('')
  const [options, setOptions] = useState([])
  const [picked, setPicked] = useState('')

  useEffect(() => {
    if (!text.trim() || text === picked) return undefined
    let live = true
    const t = setTimeout(() => {
      api.get('/api/admin/institutions', { q: text.trim() }).then((r) => { if (live) setOptions(r.data) }).catch(() => {})
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [api, text, picked])

  useEffect(() => { if (!value) { setText(''); setPicked(''); setOptions([]) } }, [value])

  return (
    <>
      <input value={text} placeholder="Type part of the name" onChange={(e) => { setText(e.target.value); if (value) onChange('') }} />
      {options.length > 0 && text !== picked && (
        <select size={Math.min(options.length, 6)} aria-label="Matching institutions" onChange={(e) => {
          const o = options.find((x) => x._id === e.target.value)
          if (o) { setPicked(o.name); setText(o.name); setOptions([]); onChange(o._id) }
        }}>
          {options.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
        </select>
      )}
    </>
  )
}
