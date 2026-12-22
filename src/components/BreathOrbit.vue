<script setup>
// The circle on the session screens. With a pace ({step, seconds}) it grows and shrinks with the breath and says which way to breathe.
import {computed} from 'vue'
import rules from '../data/table-rules.json'
import {PACE_LABEL} from '../utils/breath.js'
const props=defineProps({label:{type:String,required:true},pace:{type:Object,default:null}})
const motion=computed(()=>props.pace&&{animation:'none',transform:`scale(${props.pace.step==='inhale'?1.1:.88})`,transition:`transform ${props.pace.step==='inhale'?rules.pace.inhaleSeconds:rules.pace.exhaleSeconds}s ease-in-out`})
</script>
<template><div class="orbit" :style="motion"><div v-if="pace" class="pace"><small>{{label}}</small><span>{{PACE_LABEL[pace.step]}}</span><b>{{pace.seconds}}</b></div><span v-else>{{label}}</span></div></template>
<style scoped>.pace{display:grid;gap:2px;justify-items:center}.pace small{color:var(--muted);font-size:var(--font-small)}.pace b{font-size:29px;line-height:1.1;color:var(--air);font-variant-numeric:tabular-nums}</style>
