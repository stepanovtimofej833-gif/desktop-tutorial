larpcode:{
  themeGet:()=>e.ipcRenderer.invoke(`larpcode:theme-get`),
  themeSet:t=>e.ipcRenderer.invoke(`larpcode:theme-set`,t),
  backdropLuminance:()=>e.ipcRenderer.invoke(`larpcode:backdrop-luminance`),
  updateStatus:async()=>{let t=await e.ipcRenderer.invoke(`larpcode:update-status`);return t?.ready?{ready:!0,version:t.version}:{ready:!1}},
  installUpdate:()=>e.ipcRenderer.invoke(`larpcode:update-install`),
  confirmUpdate:t=>e.ipcRenderer.invoke(`larpcode:update-confirm`,{version:t.version}),
  onUpdateReady:e=>(u.add(e),()=>u.delete(e)),
  appVersion:()=>e.ipcRenderer.invoke(`larpcode:app-version`),
  openWebsite:()=>e.ipcRenderer.invoke(`larpcode:open-website`),
  inputMove:(x,y)=>e.ipcRenderer.invoke(`larpcode:input-move`,{x,y}),
  inputClick:(button,count)=>e.ipcRenderer.invoke(`larpcode:input-click`,{button,count}),
  inputScroll:delta=>e.ipcRenderer.invoke(`larpcode:input-scroll`,{delta}),
  inputKey:(key,down)=>e.ipcRenderer.invoke(`larpcode:input-key`,{key,down}),
  inputType:text=>e.ipcRenderer.invoke(`larpcode:input-type`,{text}),
  inputShell:command=>e.ipcRenderer.invoke(`larpcode:input-shell`,{command}),
  onInputState:cb=>(e.ipcRenderer.on(`larpcode:input-state`,(_e,s)=>cb(s)),()=>e.ipcRenderer.removeAllListeners(`larpcode:input-state`))
}