// Live update rules. Adapted from ai-human-scanner (src/utils/liveUpdate.js): the store app compares its own
// bundle version file with ota/latest.json on the site, and every outcome has words so a stuck app can be diagnosed.

// `own` is ota-version.json inside the running bundle; `latest` is ota/latest.json on the site.
export function updateDecision(own, latest) {
  if (!own?.version) return { update: false, reason: 'no-own' }
  if (!latest?.version || !latest.url) return { update: false, reason: 'no-latest' }
  // The updater plugin rejects a download that comes without a checksum.
  if (!latest.checksum) return { update: false, reason: 'no-checksum' }
  // A bundle built for a different native shell may call plugins this app does not have.
  if (own.nativeApi !== latest.nativeApi) return { update: false, reason: 'native-mismatch' }
  if (own.version === latest.version) return { update: false, reason: 'same' }
  return { update: true, reason: 'newer' }
}

/**
 * Swapping the bundle reloads the app, so it happens at once only when nothing is going on: on the home screen,
 * with no unfinished breath-hold. Otherwise the new bundle waits for the next launch.
 */
export const safeToApply = ({ path, activeSession }) => path === '/' && !activeSession

// `name` is the readable version (package.json); the short hash tells two builds of the same version apart.
export function versionLabel({ name, version, built, native }) {
  if (!version) return ''
  const parts = [name ? `버전 ${name} (${version.slice(0, 8)})` : `버전 ${version.slice(0, 8)}`]
  const date = built ? new Date(built) : null
  if (date && !Number.isNaN(date.getTime())) {
    const two = n => String(n).padStart(2, '0')
    parts.push(`${date.getMonth() + 1}월 ${date.getDate()}일 ${two(date.getHours())}:${two(date.getMinutes())} 빌드`)
  }
  if (native) parts.push(`앱 ${native}`)
  return parts.join(' · ')
}

const BLOCKED = {
  'no-own': '이 앱에 버전 파일이 없어 업데이트를 확인할 수 없어요',
  'no-latest': '최신 버전 정보를 받지 못했어요',
  'no-checksum': '게시된 버전에 검증 값이 없어요',
  'native-mismatch': '새 버전은 스토어에서 앱을 업데이트해야 받을 수 있어요',
}

/**
 * What the home screen shows about the update: null when there is nothing to say (website, or up to date).
 * {tone:'busy'|'ready'|'problem', title, detail, action:'apply'|'retry'|null}
 */
export function updateBanner(u) {
  const to = u.latest ? ` (버전 ${u.latest})` : ''
  if (u.status === 'checking') return { tone: 'busy', title: '업데이트 확인 중입니다', detail: '', action: null }
  if (u.status === 'downloading' || u.status === 'applying') return { tone: 'busy', title: '업데이트 중입니다', detail: `${updateNote(u)}${u.status === 'downloading' ? to : ''}`, action: null }
  if (u.status === 'ready') return { tone: 'ready', title: `새 버전을 받았어요${to}`, detail: '지금 적용하면 앱이 한 번 새로 열려요. 그냥 두면 다음에 앱을 열 때 적용돼요.', action: 'apply' }
  if (u.status === 'failed' || u.status === 'blocked') return { tone: 'problem', title: '업데이트하지 못했어요', detail: updateNote(u), action: u.error === 'native-mismatch' ? null : 'retry' }
  return null
}

export function updateNote({ status, error, percent }) {
  if (status === 'checking') return '업데이트 확인 중…'
  if (status === 'current') return '최신 버전이에요'
  if (status === 'downloading') return Number.isFinite(percent) && percent >= 0 && percent <= 100 ? `새 버전 받는 중… ${Math.round(percent)}%` : '새 버전 받는 중…'
  if (status === 'applying') return '업데이트 중입니다. 잠시만 기다려 주세요.'
  if (status === 'ready') return '새 버전을 받았어요. 다음에 앱을 열 때 적용돼요.'
  if (status === 'blocked') return BLOCKED[error] ?? '업데이트를 확인할 수 없어요'
  if (status === 'failed') return error ? `업데이트 실패: ${error}` : '업데이트 실패'
  return ''
}
