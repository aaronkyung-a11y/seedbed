# Seedbed 설치 안내 (v0.2 · BytePlus)

필요한 것은 세 가지예요. BytePlus 키, 중계 서버(Cloudflare Worker, 무료), 사이트 주소(GitHub Pages).
BytePlus 키는 중계 서버에만 넣어요. 사이트와 브라우저에는 키가 남지 않아요.

## 1. BytePlus 준비

1. console.byteplus.com 에 가입해요. 개인과 법인 모두 가입할 수 있어요.
2. ModelArk 콘솔의 모델 활성화 메뉴에서 쓸 모델을 켜요.
   - 영상: Dreamina Seedance 2.5, 2.5 Flash, 2.0, 2.0 Fast, 2.0 Mini
   - 이미지: Dola Seedream 5.5, 5.0 Pro
3. 결제 방식을 정해요.
   - 리소스 플랜: 사용량 대비 할인이 있지만 환불이 안 되고 3개월 안에 써야 해요. 다 쓰면 종량제로 넘어가요.
   - 종량제: 결제 수단을 등록하고 쓴 만큼 내요.
4. API Keys 메뉴에서 키를 만들고 복사해둬요. 리전은 ap-southeast-1이에요.

## 2. 중계 서버 만들기 (Cloudflare, 무료)

1. dash.cloudflare.com 에 가입해요.
2. Workers & Pages에서 새 Worker를 만들어요. 이름은 `seedbed`처럼 정하고 일단 배포해요.
3. 코드 편집 화면을 열어요. 원래 있던 코드를 모두 지우고 `worker.js` 내용을 붙여넣은 다음 배포해요.
4. 그 Worker의 Settings › Variables and Secrets에 두 개를 추가해요.
   - 종류 Secret, 이름 `ARK_API_KEY`, 값: BytePlus 키
   - 종류 Secret, 이름 `ACCESS_CODE`, 값: 직접 정한 긴 암호 (예: 아무 단어 4개를 이어 붙인 것)
5. 참고 '영상'을 쓸 때만 R2를 연결해요. 참고 이미지와 오디오는 R2가 없어도 돼요.
   - R2에서 버킷을 하나 만들어요. 이름 예: `seedbed-refs`
   - Worker Settings › Bindings에서 R2 버킷을 추가해요. 변수 이름은 반드시 `BUCKET`이에요.
   - 버킷의 수명 주기 규칙(Object lifecycle)에 "3일 뒤 삭제"를 넣어두면 쌓이지 않아요.
6. (선택) 변수 `ALLOWED_ORIGINS`에 사이트 주소를 넣으면 그 사이트에서 온 요청만 받아요.
   예: `https://aaronkyung-a11y.github.io`
7. Worker 주소를 확인해요. 보통 `https://seedbed.<내 계정 이름>.workers.dev` 형태예요.

## 3. 사이트 연결

1. 사이트를 열고 설정(톱니바퀴)을 눌러요.
2. 중계 서버 주소와 접속 코드를 넣고 "저장하고 연결 확인"을 눌러요.
3. "연결됐어요"가 나오면 끝이에요. 직원에게 같이 쓰게 하려면 사이트 주소와 접속 코드만 알려주면 돼요.

## 알아둘 것

- BytePlus 원본 링크는 24시간 뒤 사라져요. 사이트가 완성 즉시 기기 브라우저에 저장해요. 다른 기기에서 보려면 다운로드해두세요.
- 실제 사람 얼굴이 있는 사진·영상은 BytePlus가 참고물로 받지 않아요. 이 사이트에서 만든 결과물은 24시간 안에 참고로 쓰면 원본 링크로 보내요.
- 이미지는 결과가 올 때까지 화면을 켜둬야 해요. 중간에 닫으면 요금은 나가고 결과는 못 받을 수 있어요. 영상은 닫았다 다시 열어도 이어서 받아요.
- 화면에 나오는 비용은 BytePlus 공개 단가로 계산한 추정치예요. 리소스 플랜 할인은 반영하지 않았어요.
- BytePlus가 모델 버전을 바꾸면 설정 › 모델 ID에서 새 ID로 바꾸면 돼요.
