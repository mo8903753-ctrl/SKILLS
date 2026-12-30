const protocol = 'superproposal.speaker.v1'

export function attachSpeaker({onGoto, onPlan, onMode}) {
  const session = performance.timeOrigin.toString(36) + Math.random().toString(36).slice(2)
  const opaque = location.protocol === 'file:' || location.origin === 'null'
  let channel, popup, state, signature, revision = 0, lockUntil = 0, desired = 0
  let disposed = false, connected = false, direct = false
  if (!opaque && !window.__SPEAKER_HTML__) {
    try { channel = new BroadcastChannel(protocol) } catch {}
  }

  function send(full = false,extra={}) {
    if (!state || disposed || !connected) return
    const {notes,index,target,days,brief} = state
    const packet = {protocol,session,type:'state',revision,target,days,brief,
      index: performance.now() < lockUntil ? desired : index,...extra}
    if (full) packet.notes = notes
    if (channel) channel.postMessage(packet)
    if (direct && popup && !popup.closed) {
      popup.postMessage(packet, opaque ? '*' : location.origin)
    }
  }

  function receive(msg) {
    if (disposed || msg?.protocol !== protocol) return
    if (msg.type === 'hello' && (!msg.session || msg.session === session)) {
      connected = true
      send(true)
      return
    }
    if (msg.session !== session || !state) return
    if (msg.type === 'mode' && typeof msg.brief==='boolean') {
      lockUntil=0
      onMode?.(msg.brief)
      send(true,{landed:true})
    }
    if (msg.type === 'goto' && Number.isInteger(msg.index) && state.notes[msg.index]) {
      desired = msg.index
      lockUntil = performance.now() + 2600
      const expected=desired
      onGoto(desired,()=>{if(expected===desired){lockUntil=0;send(false,{landed:true})}})
      send()
    }
    if (msg.type === 'plan' && [msg.target,msg.days].every(v => Number.isSafeInteger(v) && v > 0)) {
      lockUntil=0
      onPlan({target:msg.target,days:msg.days})
      send(true,{planResult:true,landed:true})
    }
  }

  function message(e) {
    if (!popup || e.source !== popup || e.origin !== (opaque ? 'null' : location.origin)) return
    if (e.data?.protocol === protocol && e.data.type === 'hello') direct = true
    receive(e.data)
  }
  window.addEventListener('message',message)
  if (channel) channel.onmessage = e => receive(e.data)
  const interval = setInterval(() => send(),400)

  function update({notes,index,target,days,brief=false}) {
    if (disposed || !Array.isArray(notes)) return
    const next = notes
    const changed = signature !== next || state?.brief !== brief
    if (changed) {
      signature = next
      revision++
      if (!notes[desired]) lockUntil = 0
    }
    index = Math.max(0,Math.min(notes.length-1,Math.trunc(index)||0))
    const moved = state?.index !== index
    state = {notes,index,target,days,brief}
    if (changed || moved) send(changed)
  }

  function open() {
    if (disposed) return null
    if (popup && !popup.closed) {
      popup.focus()
      send(true)
      return popup
    }
    const html = window.__SPEAKER_HTML__
    direct = false
    popup = window.open(html ? '' : 'presenter.html#'+session+(channel ? '' : '/direct'),
      'superproposal-speaker-'+session,'popup,width=1080,height=840,resizable=yes,scrollbars=yes')
    if (!popup) return null
    if (html) {
      popup.document.open()
      popup.document.write(html)
      popup.document.close()
    }
    return popup
  }

  function dispose() {
    disposed = true
    clearInterval(interval)
    window.removeEventListener('message',message)
    channel?.close()
    state = null
  }
  return {open,update,dispose,settle(){lockUntil=0;send(false,{landed:true})}}
}
