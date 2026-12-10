import '../styles/about.css'
import PageHead from '../components/PageHead.jsx'
import MediaBlock from '../components/about/MediaBlock.jsx'
import AboutIntro from '../components/about/AboutIntro.jsx'
import Legacy from '../components/about/Legacy.jsx'
import RulesPanel from '../components/about/RulesPanel.jsx'
import ContactSection from '../components/about/ContactSection.jsx'
import PreviousFests from '../components/about/PreviousFests.jsx'

/* Sections in order: promo video and poster, description, history, rules (beside them), contacts, previous festivals. */
export default function About() {
  return (
    <>
      <PageHead kicker="About" title="About the festival" description="About the Notre Dame Annual Science Festival & GKC, organized by the Notre Dame Science Club (NDSC) at Notre Dame College, Dhaka: our history, rules and previous festivals." />
      <MediaBlock />
      <section className="wrap about">
        <div className="about__main">
          <AboutIntro />
          <Legacy />
        </div>
        <RulesPanel />
      </section>
      <ContactSection />
      <PreviousFests />
    </>
  )
}
