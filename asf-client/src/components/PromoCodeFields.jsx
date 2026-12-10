/* Step 9a: the two promo code fields of the participant profile (plan 7.1). `value` = { crdrCode, clubCode }. */
export default function PromoCodeFields({ value, onChange, disabled = false, idPrefix = 'promo' }) {
  const set = (patch) => onChange({ ...value, ...patch })
  return (
    <>
      <div className="grid2">
        <label htmlFor={`${idPrefix}-crdr`}>CR/DR promo code (optional)
          <input id={`${idPrefix}-crdr`} value={value.crdrCode} disabled={disabled} onChange={(e) => set({ crdrCode: e.target.value.toUpperCase() })} autoComplete="off" autoCapitalize="characters" placeholder="ASF-XXXXXXXX" />
        </label>
        <label htmlFor={`${idPrefix}-club`}>Club Partner promo code (optional)
          <input id={`${idPrefix}-club`} value={value.clubCode} disabled={disabled} onChange={(e) => set({ clubCode: e.target.value.toUpperCase() })} autoComplete="off" autoCapitalize="characters" placeholder="ASF-XXXXXXXX" />
        </label>
      </div>
      <p className="muted">{disabled ? 'Your promo codes are locked because you have registered for an event.' : 'A code from a Campus or Divisional Representative goes in the first box, a code from a Club Partner in the second. You can change them until your first registration.'}</p>
    </>
  )
}
