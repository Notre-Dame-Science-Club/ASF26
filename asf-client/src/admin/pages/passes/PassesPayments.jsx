import { useState } from 'react'
import { useAdminTitle } from '../../layout/useAdminPageChrome.js'
import PassesTab from './PassesTab.jsx'
import OrdersTab from './OrdersTab.jsx'
import OffersTab from './OffersTab.jsx'
import PaymentSystemTab from './PaymentSystemTab.jsx'

const TABS = [['orders', 'Payment orders'], ['passes', 'Passes'], ['offers', 'Offers'], ['payment', 'Payment system']]

/*
  Step 14A: "Passes and Payments". Tabs: Passes, Offers. The Payment system tab is added by Step 14B
  (payment mode, the bKash number, the gateway switch and the payment orders).
*/
export default function PassesPayments() {
  useAdminTitle('Passes and Payments')
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'passes')
  return (
    <>
      <header className="adm-head">
        <h1 className="adm-h1">Passes and Payments</h1>
        <p className="muted">The Full Pass and the free Limited Pass: what each includes, the fee, when sales run, and who holds which pass. Public pages pick up changes within a minute.</p>
      </header>
      <div className="tabs" role="tablist" aria-label="Passes and Payments">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`pp-tab-${k}`} aria-selected={tab === k} aria-controls={`pp-panel-${k}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`pp-panel-${tab}`} aria-labelledby={`pp-tab-${tab}`}>
        {tab === 'passes' ? <PassesTab /> : tab === 'offers' ? <OffersTab /> : tab === 'payment' ? <PaymentSystemTab /> : <OrdersTab />}
      </div>
    </>
  )
}
