<script setup>
import {computed,onMounted} from 'vue'
import {useRouter} from 'vue-router'
import BreathDisplay from '../components/BreathDisplay.vue'
import {holdKind} from '../stores/ui.js'
import {db} from '../stores/db.js'
import {rules,tableFor,lastResult,keepSession} from '../stores/breath.js'
import {useBreathSession} from '../composables/useBreathSession.js'
import {displayState} from '../utils/breath.js'
const router=useRouter()
// An unfinished table session saved before the app closed continues here (paused); otherwise start the chosen table.
const saved=db.breath.active&&db.breath.active.kind!=='max'?db.breath.active:null
const kind=saved?saved.kind:holdKind.value
const table=saved?saved.plan:kind==='prep'?{kind:'prep',title:rules.prep.title,rounds:[]}:tableFor(kind)
const persist=state=>{db.breath.active=state&&{kind,plan:JSON.parse(JSON.stringify(table)),...state}}
const session=table&&useBreathSession(table,rules,{persist,restore:saved,onEnd(result,{leaving}){lastResult.value={...result,title:table.title,rounds:table.rounds};keepSession(result);if(!leaving)router.replace('/breath/result')}})
const state=computed(()=>session&&{...displayState(session.snap.value,table.title),dim:session.dim.value})
onMounted(()=>{if(!session)router.replace('/breath/table/'+kind);else session.start()})
</script>
<template><BreathDisplay v-if="state" :state="state" @touch="session.touch()" @contraction="session.contraction()" @stop="session.stop()" @pause="session.pause()" @resume="session.resume()" @skip="session.skip()"/></template>
