# RoomPlanner

벽을 그리고 치수를 입력해 방 도면을 만들고, 가구를 배치해 보는 2D 평면도 웹앱.

배포 주소: https://liquidskr.github.io/RoomPlanner/

## 기능

- 템플릿 코드: 코드를 입력하면 실제 도면을 옮긴 집이 그대로 불러와짐 (빈 화면, 도면 패널, 파일 메뉴)
  - `401`: 상도동 SH매입임대 102동 401호 (원룸, 다용도실, 욕실, 주방, 현관, 붙박이장)
- 크기로 방 만들기: 가로, 세로(방 안쪽 치수)를 입력하면 사각형 방이 생성됨
- 벽 그리기: 클릭으로 이어 그리기, 그리는 중 숫자 입력 후 Enter로 정확한 길이 지정, 시작점을 다시 누르면 방이 닫힘
- 벽 편집: 길이, 두께, 각도, 두께 방향 수치 입력, 끝점과 벽 전체 드래그(이어진 벽이 따라옴)
- 문과 창문: 벽에 달기, 폭과 위치 입력, 문 열리는 방향과 경첩 바꾸기
- 가구: 침실, 거실, 주방, 작업, 욕실 카탈로그 + 직접 만들기, 드래그 이동, 회전 핸들, 크기와 색 변경, 복제
- 배치 보조: 격자 스냅, 가구를 벽면에 붙이는 자석, 가구끼리 또는 벽과 겹치면 빨간 표시
- 방 넓이 자동 계산 (㎡, 평), 방 이름 글자 추가와 수정
- 줄자 도구, 벽 치수 표시
- 실행 취소 / 다시 실행
- 브라우저 자동 저장, 도면 파일(.json) 저장과 불러오기, 이미지(.png) 저장
- 휴대폰 대응: 하단 도구 막대와 패널, 두 손가락 확대와 이동

## 단축키

| 키 | 동작 |
| --- | --- |
| V W R D F M | 선택, 벽, 사각형 방, 문, 창문, 줄자 |
| 숫자 + Enter | 벽 그리는 중 길이 지정 |
| Esc | 그리기 끝내기, 선택 해제 |
| Q / E | 가구 90도 회전 (Shift는 15도) |
| 방향키 | 가구 1cm 이동 (Shift는 10cm) |
| Ctrl+D | 가구 복제 |
| Delete | 선택한 것 삭제 |
| Ctrl+Z / Ctrl+Shift+Z | 실행 취소 / 다시 실행 |
| Space + 끌기 | 화면 이동 |
| Alt + 끌기 | 스냅 없이 자유롭게 |

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm run build    # 타입 검사 + 빌드 (dist/)
```

React 19 + Vite + TypeScript. 외부 라이브러리 없이 SVG로 그림.

## 구조

```
src/
  types.ts          도면 데이터 타입 (단위: cm)
  geometry.ts       벡터 계산, 벽 모서리 처리, 방 찾기, 겹침 판정, 벽 자석
  ops.ts            도면 편집 함수 (벽, 문, 가구)
  history.ts        실행 취소 기록
  storage.ts        자동 저장, 파일 저장과 불러오기
  catalog.ts        가구 목록과 기본 크기
  templates.ts      템플릿 코드와 도면 데이터 (401 = 102동 401호)
  exportImage.tsx   PNG 내보내기
  components/
    Canvas.tsx      캔버스 조작 (포인터, 확대, 스냅, 미리보기)
    PlanDrawing.tsx 도면 그리기 (방 바닥, 벽, 문, 치수, 가구)
    FurnitureGlyph.tsx 가구 평면 기호
    Inspector.tsx   속성 패널
    Library.tsx     가구 목록
```

## 배포

`main`에 푸시하면 GitHub Actions가 빌드해서 GitHub Pages에 올림 (`.github/workflows/deploy.yml`).
