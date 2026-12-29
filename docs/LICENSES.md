# 출처와 라이선스

- Noto Sans KR: Google Fonts / SIL Open Font License 1.1. 앱에 포함한 글꼴 파일과 OFL 원문은 `public/fonts` 및 `licenses/Noto-Sans-KR-OFL.txt`에 있다.
- 해부학 위치 확인: [NCBI Bookshelf, Nasopharynx](https://www.ncbi.nlm.nih.gov/books/NBK557635/), [NCBI Bookshelf, Larynx](https://www.ncbi.nlm.nih.gov/books/NBK538202/), [미국 국립 청각·의사소통장애 연구소 안내서](https://www.govinfo.gov/content/pkg/GOVPUB-HE20_3150-PURL-gpo23615/pdf/GOVPUB-HE20_3150-PURL-gpo23615.pdf). 위치 관계만 확인했고 그림·문장을 가져오지 않았다.
- 사용자 제공 참고 그림: 코안과 입안의 구분과 전체 윤곽을 검토하는 참고에만 썼으며 앱 자산으로 포함하지 않았다.
- 해부 SVG, 아이콘, 스플래시와 자세 도식: 이 프로젝트에서 새로 제작. 외부 이미지·아이콘은 사용하지 않았다.
- 개발 도구(앱에 포함되지 않음): pixelmatch(ISC), pngjs(MIT), sharp(Apache-2.0)와 @capacitor/assets(MIT)는 아이콘·스플래시 생성에 쓴다. 화면 비교 스크린샷에 쓴다. 스크린샷은 설치된 Microsoft Edge를 headless로 실행해 찍는다.
- 해부 그림 확인 자료는 `docs/ANATOMY_REFERENCES.md`에 적었다. 위치 관계만 확인했고, 그림과 문장은 가져오지 않았다.
- 앱 라이브러리: Capacitor Android·iOS·App(@capacitor/android, @capacitor/ios, @capacitor/app, @capacitor/preferences, @capacitor/share, @capacitor/filesystem, @capacitor/local-notifications, MIT), @capacitor-community/keep-awake(MIT), @capgo/capacitor-updater(MPL-2.0, 라이브 업데이트; 고치지 않고 그대로 쓰며 원본 코드 주소를 앱의 출처 화면에 적었다). 모두 Capacitor 8용 버전을 쓴다. 앱 안의 "출처·라이선스" 화면(`src/data/licenses.json`)에 같은 목록이 있다.
- 안내 효과음과 물결 소리: `scripts/build-sounds.mjs`로 이 프로젝트에서 합성. 녹음이나 외부 소리를 쓰지 않았다.
- 안내 음성(`public/audio/voice`, 19개. 최종 호흡 3개는 2026-12-29에 추가): `scripts/build-voice.py`로 MeloTTS(MyShell.ai, MIT, 코드와 한국어 모델 myshell-ai/MeloTTS-Korean)를 이 PC에서 오프라인으로 돌려 2026-12-18에 만들었다(들이쉬기·내쉬기는 2026-12-22). 생성할 때만 쓰고 앱에는 넣지 않은 도구: PyTorch(BSD-3), python-mecab-ko(BSD-3)와 mecab-ko-dic(Apache-2.0), unidic, 한국어 문장 인코더 kykim/bert-kor-base. 앱에는 만들어진 WAV 파일만 들어간다.
- 화면 꺼짐 안내 플러그인(SessionGuide)과 알림 아이콘: 이 프로젝트에서 새로 작성.
- 라이브 업데이트 방식과 `scripts/ota-publish.mjs`, 아이콘 생성 스크립트: 같은 시리즈의 ai-human-scanner, modu-facegunghap에서 옮겨 고쳤다(파일 맨 위에 출처 주석).
