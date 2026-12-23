import {createRouter,createWebHashHistory} from 'vue-router'
import {db} from '../stores/db.js'
// [path, view, meta]. session: full-screen training without header and tabs.
const titles={home:'오늘의 고요한 연습',start:'시작하기',frenzel:'프렌젤 익히기',repeat:'반복 연습',breath:'숨참기',records:'기록',settings:'설정',safety:'안전 안내',mirror:'거울로 확인',licenses:'출처·라이선스',guide:'사용법',anatomy:'해부 그림 미리보기',missing:'길을 잃었어요'}
const table=[
 ['/onboarding','OnboardingIntroView',{title:titles.start,tabs:false}],
 ['/onboarding/intro','OnboardingIntroView',{title:titles.start,tabs:false}],
 ['/onboarding/safety','OnboardingSafetyView',{title:titles.start,tabs:false}],
 ['/onboarding/level','OnboardingLevelView',{title:titles.start,tabs:false}],
 ['/','HomeView',{title:titles.home}],
 ['/frenzel','FrenzelListView',{title:titles.frenzel}],
 ['/frenzel/about','FrenzelAboutView',{title:titles.frenzel}],
 ['/frenzel/:n(\\d+)','FrenzelStepView',{title:titles.frenzel}],
 ['/frenzel/congrats','FrenzelCongratsView',{title:titles.frenzel}],
 ['/mirror','MirrorView',{title:titles.mirror}],
 ['/mirror/result','MirrorResultView',{title:titles.mirror}],
 ['/repeat','RepeatSetupView',{title:titles.repeat}],
 ['/repeat/live','RepeatLiveView',{session:true}],
 ['/repeat/result','RepeatResultView',{title:titles.repeat}],
 ['/breath/types','BreathTypesView',{title:titles.breath}],
 ['/breath/table/:kind?','BreathTableView',{title:titles.breath}],
 ['/breath/edit/:kind?','BreathEditView',{title:titles.breath}],
 ['/breath/max','BreathMaxView',{title:titles.breath}],
 ['/breath/max-live','BreathMaxLiveView',{session:true}],
 ['/breath/max-result','BreathMaxResultView',{title:titles.breath}],
 ['/breath/live','BreathLiveView',{session:true}],
 ['/breath/result','BreathResultView',{title:titles.breath}],
 ['/records','RecordsView',{title:titles.records}],
 ['/settings','SettingsView',{title:titles.settings}],
 ['/safety/info','SafetyInfoView',{title:titles.safety,tabs:false}],
 ['/safety/start','SafetyStartView',{title:titles.safety,tabs:false}],
 ['/licenses','LicensesView',{title:titles.licenses}],
 ['/guide','GuideView',{title:titles.guide}],
 ['/:pathMatch(.*)*','NotFoundView',{title:titles.missing}],
]

// Development-only screens are not registered (or bundled) in production builds.
const devRoutes=import.meta.env.DEV?[{path:'/anatomy-preview',component:()=>import('../views/AnatomyPreviewView.vue'),meta:{title:titles.anatomy}}]:[]
const views=import.meta.glob(['../views/*.vue','!../views/AnatomyPreviewView.vue'])
export const routes=[...devRoutes,...table.map(([path,view,meta])=>({path,component:views[`../views/${view}.vue`],meta}))]
const router=createRouter({history:createWebHashHistory(),routes,scrollBehavior:()=>({top:0})})
// First run: the intro, safety confirmation and level come before anything else (licenses stay reachable).
router.beforeEach(to=>{if(!db.onboarded&&!to.path.startsWith('/onboarding')&&to.path!=='/licenses'&&to.path!=='/anatomy-preview')return '/onboarding'})
export default router
