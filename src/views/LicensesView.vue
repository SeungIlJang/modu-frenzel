<script setup>
import {useRouter} from 'vue-router'
import lic from '../data/licenses.json' with {type:'json'}
const router=useRouter(),go=p=>router.push(p)
</script>
<template><div class="card"><h2>출처·라이선스</h2><p>{{lic.intro}}</p><ul class="lic"><li v-for="x in lic.items" :key="x.name"><strong>{{x.name}}</strong><br><small class="muted">{{x.by}} · <a :href="x.url" target="_blank" rel="noopener">{{x.license}}</a></small></li></ul><p class="muted">{{lic.anatomy}}</p></div><button class="btn" @click="go('/settings')">돌아가기</button></template>
<style scoped>.lic{padding-left:18px;margin:0 0 12px}.lic li{margin:10px 0}.lic a{color:var(--air)}</style>
