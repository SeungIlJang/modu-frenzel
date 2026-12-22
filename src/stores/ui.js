// Screen state shared between routes. Persistent values are views onto the saved object (stores/db.js).
import {ref,computed,watch} from 'vue'
import {db} from './db.js'
const saved=(get,set)=>computed({get,set})
export const theme=saved(()=>db.settings.theme,v=>{db.settings.theme=v})
export const reduceMotion=saved(()=>db.settings.reduceMotion,v=>{db.settings.reduceMotion=v})
export const safeChecks=ref([false,false,false,false,false])
export const safetyAccepted=ref(false)
export const holdKind=ref('co2')
export const hideTime=ref(false)
export const selectedAnatomyScene=ref('overview')
watch(theme,v=>document.documentElement.dataset.theme=v,{immediate:true})
watch(reduceMotion,v=>document.documentElement.dataset.reduceMotion=String(v),{immediate:true})
