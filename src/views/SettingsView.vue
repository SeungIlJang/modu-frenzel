<script setup>
import {useRouter} from 'vue-router'
import {Capacitor} from '@capacitor/core'
import {theme,reduceMotion} from '../stores/ui.js'
import {guideSettings} from '../stores/settings.js'
import {previewCue} from '../services/guide.js'
import {SessionGuide,hasNativeGuide} from '../plugins/sessionGuide.js'
import {ref} from 'vue'
import {resetDb,db} from '../stores/db.js'
import {applyReminder,reminderPermission,remindersSupported} from '../services/reminder.js'
import {formatTime,parseTime,timeValue} from '../domain/reminder.js'
import {update} from '../stores/update.js'
import {updateNote,versionLabel} from '../domain/liveUpdate.js'
import {checkNow} from '../services/liveUpdate.js'
const router=useRouter(),go=p=>router.push(p)
const ways=[['voice','음성','"참기 시작", "숨 쉬세요"처럼 말로 알려요'],['sound','소리','음성을 끄면 짧은 종소리로 알려요'],['vibrate','진동','숨 쉴 때와 참기 시작에 진동해요'],['ambient','물결 소리','훈련 내내 작게 들려요. iPhone에서는 이 소리가 있어야 화면을 꺼도 안내가 이어져요']]
const android=hasNativeGuide()&&Capacitor.getPlatform()==='android'
const confirmReset=ref(false)
async function reset(){await resetDb();confirmReset.value=false;go('/onboarding')}
// Bedtime reminder: the notification permission is asked only at the moment the user turns it on.
const reminder=db.settings.reminder,reminderNote=ref(''),reminderBusy=ref(false)
const reminderText={on:'',off:'',denied:'알림 권한이 꺼져 있어요. 기기 설정 → 앱 → 모두의 프다-프렌젤연습 → 알림에서 켜 주세요.',unsupported:'알림은 앱으로 설치했을 때만 와요.'}
async function setReminder(next,box=null){
  reminderBusy.value=true
  const r=await applyReminder({...reminder,...next},{ask:next.enabled===true})
  Object.assign(reminder,next)
  if(r==='denied'||r==='unsupported'){reminder.enabled=false;if(box)box.checked=false} // same value before and after: Vue would not redraw the box
  reminderNote.value=reminderText[r]
  reminderBusy.value=false
}
const onTime=e=>{const t=parseTime(e.target.value);if(t)setReminder(t)}
if(reminder.enabled&&remindersSupported())reminderPermission().then(p=>{if(p!=='granted')reminderNote.value=reminderText.denied})
const openBattery=()=>SessionGuide.openBatterySettings().catch(()=>{})
</script>
<template><div class="card"><h3>안내 방식</h3><label v-for="[k,x,sub] in ways" :key="k" class="check"><input v-model="guideSettings[k]" type="checkbox"><span>{{x}}<br><small class="muted">{{sub}}</small></span></label><p class="muted">무음 모드에서도 안내 소리가 나요. 소리를 원하지 않으면 진동만 켜세요. 다른 앱의 음악은 멈추지 않아요.</p><button class="btn" @click="previewCue('breathe')">들어 보기</button></div><div class="card"><h3>훈련 중 화면</h3><div class="choice"><button class="btn" :class="{selected:guideSettings.screen==='auto'}" @click="guideSettings.screen='auto'">꺼도 안내</button><button class="btn" :class="{selected:guideSettings.screen==='dim'}" @click="guideSettings.screen='dim'">켜 두고 어둡게</button></div><p class="muted">"꺼도 안내"는 앱으로 설치했을 때만 돼요. 안 되는 경우에는 화면을 켠 채 어둡게 진행해요.</p><button v-if="android" class="btn ghost" @click="openBattery">배터리 최적화 예외 설정</button></div><div class="card"><h3>화면 모드</h3><div class="choice"><button class="btn" :class="{selected:theme==='dark'}" @click="theme='dark'">어둡게</button><button class="btn" :class="{selected:theme==='light'}" @click="theme='light'">밝게</button></div></div><div class="card"><label class="check"><input v-model="reduceMotion" type="checkbox"><span>동작 줄이기</span></label><p class="muted">움직이는 연출을 끕니다.</p></div><div class="card"><h3>자기 전 알림</h3><label class="check"><input type="checkbox" :checked="reminder.enabled" :disabled="reminderBusy" @change="setReminder({enabled:$event.target.checked},$event.target)"><span>매일 자기 전 프렌젤 알림<br><small class="muted">{{reminder.enabled?formatTime(reminder.hour,reminder.minute)+'에 한 번 알려요':'켜면 그때 알림 권한을 물어요'}}</small></span></label><label v-if="reminder.enabled" class="time-row"><span>알림 시각</span><input type="time" :value="timeValue(reminder.hour,reminder.minute)" :disabled="reminderBusy" @change="onTime"></label><p v-if="reminderNote" class="muted" role="status">{{reminderNote}}</p><p class="muted">기기 안에서만 예약해요. 몇 분 늦게 올 수 있어요. 숨참기는 알림으로 권하지 않아요.</p></div><div class="card"><h3>기록</h3><p class="muted">기록과 설정은 이 기기에만 있어요. 서버로 보내지 않아요.</p><button v-if="!confirmReset" class="btn ghost" @click="confirmReset=true">기록 모두 지우기</button><template v-else><p><strong>프렌젤 진행, 반복 횟수, 숨참기 기록, 설정을 모두 지워요. 되돌릴 수 없어요.</strong></p><div class="grid2"><button class="btn" @click="confirmReset=false">취소</button><button class="btn primary" @click="reset">지우기</button></div></template></div><button class="btn" @click="go('/guide')">사용법 보기</button><button class="btn" style="margin-top:10px" @click="go('/safety/info')">안전 안내 다시 보기</button><button class="btn ghost" style="margin-top:10px" @click="go('/licenses')">출처·라이선스</button><a class="btn ghost" style="margin-top:10px" href="./privacy.html" target="_blank" rel="noopener">개인정보처리방침</a><p class="muted version-line">{{[versionLabel(update),updateNote(update)].filter(Boolean).join(' · ')||'개발 빌드'}}</p><p v-if="update.readyError" class="muted version-line">시작 확인 실패: {{update.readyError}}</p><button v-if="update.name" class="btn ghost" @click="checkNow">업데이트 다시 확인</button></template>
<style scoped>.version-line{font-size:12px;text-align:center;margin-top:18px}.time-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0}.time-row input{font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:6px 10px}</style>
