<script setup>
// How to breathe before a hold. Shown before every session that has a prep phase.
import {rules} from '../stores/breath.js'
defineProps({hold:{type:Boolean,default:true},open:{type:Boolean,default:true}})
</script>
<template><details class="card prep-guide" :open="open"><summary><h3>준비 호흡 방법</h3></summary><ol><li>앉거나 누워서 어깨, 턱, 배의 힘을 빼요.</li><li>{{rules.pace.inhaleSeconds}}초 동안 들이쉬고 {{rules.pace.exhaleSeconds}}초 동안 천천히 내쉬어요. 깊게 채우지 말고 평소만큼만 쉬세요.</li><li v-if="hold">마지막에는 편하게 내쉬고, 한 번 편하게 들이쉰 뒤 참기 시작해요. 가득 채우지 않아도 괜찮아요.</li><li>원이 커지면 들이쉬고 작아지면 내쉬어요. 박자가 답답하면 평소대로 쉬어도 돼요.</li></ol><p class="caution"><strong>빠르게, 크게 여러 번 몰아쉬지 마세요.</strong> 숨이 덜 차게 느껴질 뿐이고, 신호 없이 정신을 잃을 수 있어 위험해요. 어지럽거나 손끝이 저리면 멈추고 평소대로 숨 쉬세요.</p></details></template>
<style scoped>summary{cursor:pointer;min-height:32px}summary h3{display:inline;margin:0}ol{margin:12px 0;padding-left:22px}li{margin:6px 0}.caution{color:var(--muted);margin-bottom:0}.caution strong{color:var(--warm)}</style>
