<script setup>
import {useRouter} from 'vue-router'
const router=useRouter(),go=p=>router.push(p)
import safety from '../data/safety.json'
import {safeChecks,safetyAccepted} from '../stores/ui.js'
import {db} from '../stores/db.js'
import {localDate} from '../utils/date.js'
function finishSafety(){safetyAccepted.value=true;db.safetyAcceptedAt=localDate();go('/onboarding/level')}
</script>
<template><div class="card warning"><strong>먼저 안전을 확인해 주세요</strong><p>각 항목을 읽고 확인해야 다음으로 넘어갈 수 있습니다.</p></div><label v-for="(item,i) in safety" :key="i" class="check"><input v-model="safeChecks[i]" type="checkbox"><span>{{item}}</span></label><button class="btn primary" :disabled="!safeChecks.every(Boolean)" @click="finishSafety">모두 확인했어요</button></template>
