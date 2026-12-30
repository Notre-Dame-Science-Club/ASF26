import {useState} from 'react'
import TicketArt from './portal/TicketArt.jsx'

// A group can have artwork on a published subject instead of the parent.
// Uploaded artwork always takes priority over the illustrated cover.
export default function EventCover({event,detail=false}){
 const track=Object.values(event.liveTracks||{}).find(t=>t?.imageUrl&&t.isVisible!==false&&!t.deletedAt)
 const source=event.imageUrl||track?.imageUrl
 const [failed,setFailed]=useState('')
 const style=detail?'evp__pic':'af-event-photo'
 if(source&&failed!==source)return <img className={style} src={source} alt={detail?event.name:''}
   loading={detail?'eager':'lazy'} onError={()=>setFailed(source)}/>
 return <div className={style+' event-illustration'} aria-hidden="true">
  {event.tracks?<TicketArt index={2}/>:<img alt="" loading="lazy" src="/img/fest-logo.svg"/>}
 </div>
}
