# TAG:IT 사용자 API 명세 (v2 + 실측)

> 백엔드 API 명세서 v2(Notion)를 기준으로 정리하고, 실서버를 호출해 확인한 내용을 덧붙인 문서입니다.
> 사용자 뷰(분석 / 검색 / 공유)만 다룹니다. 관리자 API는 포함하지 않습니다.

## 표기 규칙

| 표시                    | 의미                                                                   |
| ----------------------- | ---------------------------------------------------------------------- |
| 📝 **v2 명세**          | 명세서 v2에 적힌 내용 (실서버로 확인하지 않음)                         |
| ✅ **실측 확인**        | 2026-12-01에 실서버를 호출해 확인한 내용                               |
| ⚠️ **백엔드 확인 필요** | 명세에 없거나 애매하거나, 실측 결과가 명세와 달라서 확인이 필요한 내용 |

- 실측 범위(2026-12-01): 읽기(GET) 전반과 POST — 업로드 에러 3종, 분석 4건(1차 배포 2건 실패 / 재배포 후 2건 정상), 검색 2건, 공유 생성(검색 2회·분석 1회) 외 이전 배포의 3건. 이 범위 밖은 확인하지 않았습니다.
- 실측에 쓴 테스트 이미지는 프론트 Mock용 합성 이미지(포스트잇 그림)입니다. 실제 인증샷이 아니어서 판정 결과 자체는 대표성이 없습니다.
- 응답 원문(헤더 포함)은 작업 폴더에만 보관하고, 이 문서에는 SAS 서명 등 토큰성 값을 넣지 않았습니다.

## 0. 서버와 공통 사항

| 항목           | 내용                                                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 서버           | `https://tagit-api.proudglacier-8c3f27af.koreacentral.azurecontainerapps.io`                                                                                                                                                        |
| Base URL       | `/api/v1` (헬스체크 `GET /` 는 Base 밖)                                                                                                                                                                                             |
| Swagger        | `/docs`, `/openapi.json` — ✅ 경로·메서드·파라미터만 확인 가능. **응답 스키마가 모두 `{}` 로 비어 있음**                                                                                                                            |
| 콜드스타트     | ✅ 서버가 min replica 0 이라(비용 절감 목적) 유휴·재배포 후 첫 요청이 느림. 실측 첫 요청 **34~37초**, 이후 0.05~0.5초. Azure 설정: `tagit-api` 리소스 → 앱 → 스케일링에서 최소 복제본 변경 가능                                     |
| CORS           | ✅ 허용 origin: `http://localhost:5173`, `http://127.0.0.1:5173` 만. 허용 메서드 `GET, POST, OPTIONS`, 요청 헤더는 요청한 값을 허용. 다른 포트(예: 5199)와 Vercel 도메인은 프리플라이트 400. ⚠️ Vercel 운영·프리뷰 도메인 추가 필요 |
| 헬스체크       | ✅ `GET /` → `200 {"success":true,"message":"TAG:IT API is running."}`                                                                                                                                                              |
| jobId 형식     | ✅ UUID 형태 문자열 (예: `01a23058-8762-7083-ac23-293a12996457`)                                                                                                                                                                    |
| 에러 응답 형식 | ✅ `{"success":false,"error_code":"...","message":"..."}` (v2와 동일)                                                                                                                                                               |

### 엔드포인트 요약

| 엔드포인트                                               | v2       | Swagger | 실측                                               |
| -------------------------------------------------------- | -------- | ------- | -------------------------------------------------- |
| `POST /images/analyze`                                   | O        | O       | ✅ 202, 정상 완료 (약 4~7초)                       |
| `GET /images/analyze/stream/{jobId}`                     | O        | O       | ✅ SSE 확인                                        |
| `GET /images/analyze/{jobId}`                            | O        | O       | ✅ 진행 중 / 완료 / (이전 배포에서) 실패 응답 확인 |
| `POST /images/search`                                    | O        | O       | ✅ 202, 정상 완료                                  |
| `GET /images/search/stream/{jobId}`                      | O        | O       | ✅ SSE 확인                                        |
| **`GET /images/search/{jobId}`**                         | **없음** | **O**   | ✅ 진행 중 / 완료 응답 확인 ⚠️ 명세 반영 필요      |
| `POST /shares/analysis`, `/shares/search`                | O        | O       | ✅ 200 (재배포 후). 이전 배포에서는 500            |
| `GET /shares/analysis/{jobId}`, `/shares/search/{jobId}` | O        | O       | ✅ 200 (공유 생성 후). 공유 생성 전에는 404        |

## 1. 이미지 업로드 및 작업 생성

- `POST /api/v1/images/analyze` (이미지 분석), `POST /api/v1/images/search` (이미지 검색)
- `Content-Type: multipart/form-data`, 필드명 **`image`** (JPG, PNG)

### 응답 (202 Accepted)

```json
{
  "success": true,
  "message": "이미지 분석 작업이 등록되었습니다.",
  "jobId": "a1b2c3d4-e5f6-7890-abcd-ef0123456789"
}
```

- ✅ **실측 확인:** 키 이름은 `jobId`(camelCase), `Content-Type: application/json`. 메시지는 분석 "이미지 분석 작업이 등록되었습니다.", 검색 "이미지 검색 작업이 등록되었습니다."
- 업로드는 요청 직후 202를 반환하고 실제 처리는 백그라운드에서 진행합니다. (응답 약 0.1~0.2초)

### 업로드 에러 (✅ 실측 확인)

| 상황                      | 응답                                                                  | 비고                                       |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------------ |
| `image` 필드 없음         | `400` `EMPTY_FILE` "이미지 파일이 필요합니다."                        | ⚠️ v2에 없는 코드. FastAPI 기본 422가 아님 |
| 텍스트 파일(`text/plain`) | `415` `INVALID_IMAGE_EXTENSION` "JPG 또는 PNG 사진만 지원함"          | 코드는 v2와 일치, 메시지 문구는 다름       |
| 11MB 파일                 | `413` `IMAGE_SIZE_EXCEEDED` "업로드 가능한 최대 용량을 초과했습니다." | 정확한 상한(10MB 여부)은 미확인            |

- ⚠️ **백엔드 확인 필요:** 손상된 이미지(확장자는 정상이지만 열 수 없는 파일)의 에러 코드. 이번 실측에서는 작업이 생성될 위험이 있어 확인하지 않았습니다.

## 2. 이미지 분석 — 진행 상황 스트리밍 (SSE)

- `GET /api/v1/images/analyze/stream/{jobId}`, `Accept: text/event-stream`

### ✅ 실측: SSE 프레이밍 (분석·검색 공통)

```text
event: progress
data: {"step": "DETECTION", "status": "IN_PROGRESS", "message": "메모 영역을 탐지하는 중입니다."}

event: failed
data: {"success": false, "step": "DETECTION", "status": "FAILED", "message": "서버 내부 오류가 발생했습니다.", "error_code": "INTERNAL_SERVER_ERROR"}

```

| 항목               | 실측                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 응답 헤더          | `200`, `content-type: text/event-stream; charset=utf-8`, `cache-control: no-cache`, `x-accel-buffering: no` (HTTP/2라 `connection` 헤더 없음)                                  |
| **이벤트 이름**    | **`event:` 이름이 붙어 옴: `progress`, `completed`, `failed`** → 브라우저 `EventSource.onmessage`로는 받을 수 없고 이름별 `addEventListener`가 필요                            |
| 데이터             | 각 이벤트의 `data:` 는 한 줄 JSON. 이벤트 사이는 빈 줄                                                                                                                         |
| 첫 이벤트          | 연결 직후(약 0.05초)에 현재 단계의 `progress` 가 즉시 옴. 검색은 `FETCH`, `SEARCH` 두 개가 연달아 옴                                                                           |
| 하트비트           | 확인한 약 11초 동안 주석(`:`) 형태의 하트비트 없음                                                                                                                             |
| 종료               | `completed` 또는 `failed` 전송 직후 서버가 연결을 닫음 (스트림 종료)                                                                                                           |
| 끝난 작업에 재연결 | 연결 즉시(약 0.05초) 이벤트를 다시 보내고 닫음. 분석(실패 작업): `progress(DETECTION)` + `failed`. 검색(완료 작업): `progress` 3개(`FETCH`,`SEARCH`,`SELECTION`) + `completed` |
| 없는 jobId         | **SSE가 아니라 HTTP 404 JSON** (`DATA_NOT_FOUND`)                                                                                                                              |

- ⚠️ **백엔드 확인 필요:** 실패가 항상 `failed` 이벤트로 오는지(실측은 이벤트로 옴), 502/504가 스트림 시작 전 HTTP 상태로도 올 수 있는지.

### 📝 v2 명세: 진행 단계 / 완료 이벤트

- 분석 진행 단계: `DETECTION`(메모 탐지) → `OCR` → `CLASSIFICATION`(AI 합성 판별)
- ✅ 이벤트의 `status` 값: `IN_PROGRESS`, `COMPLETED`, `FAILED`

#### 완료 (정상 판정)

```json
{
  "success": true,
  "step": "OCR",
  "status": "COMPLETED",
  "message": "이미지 분석 및 합성 여부 판별이 완료되었습니다.",
  "data": {
    "completedAt": "2026-11-29T08:24:05Z",
    "originalImageUrl": "https://storage.example.com/uploads/orig_abc123.jpg",
    "metadata": {
      "device": "Apple iPhone 15 Pro",
      "capturedAt": "2026-11-12 14:30",
      "editStatus": "NOT_EDITED"
    },
    "boundingBox": { "left": 0.123, "top": 0.456, "width": 0.2, "height": 0.3 },
    "ocrText": "텍스트 탐지",
    "result": {
      "riskLevel": "HIGH",
      "probability": 0.9423,
      "overlayImageUrl": "https://storage.example.com/results/gradcam_overlay_abc123.png",
      "reason": null
    },
    "ocrStatus": "COMPLETED"
  }
}
```

- ✅ **실측 확인 (재배포 후):** 정상 완료 응답을 받았고 구조가 v2와 일치합니다. 진행 이벤트는 `DETECTION`(연결 직후) → `OCR`(약 2~3초) → `CLASSIFICATION`(약 3~4초) → `completed`(약 4~7초) 순서였고, **완료 이벤트의 `step` 은 `CLASSIFICATION`** 입니다. (v2 예시의 `OCR` 아님)
- ✅ 실측 값 예 (일부 생략): `metadata: {"device": null, "capturedAt": null, "editStatus": "NO_METADATA"}`, `ocrText: "중 고 왕 123\n11.20"` (OCR이 글자 사이에 공백을 넣음), `result: {"riskLevel": "HIGH", "probability": 0.9993, "overlayImageUrl": ".../heatmap.png?se=...", "reason": null}`, `ocrStatus: "COMPLETED"`.
- ✅ 메모 없는 합성 이미지(회색 사각형만 있는 그림)는 `HOLD` 가 아니라 **회색 사각형을 메모로 탐지해 `HIGH`** 로 판정됐고 `ocrText: null`, `ocrStatus: "NO_TEXT"` 였습니다. ⚠️ `HOLD`(`NO_MEMO` / `LOW_QUALITY`) 응답은 아직 재현하지 못했습니다.

#### 판단 보류 (HOLD)

`riskLevel: "HOLD"` + `reason`, `boundingBox` / `ocrText` / `probability` / `overlayImageUrl` 은 `null`, `ocrStatus: "SKIPPED"`, `step: "DETECTION"`. (📝 v2 명세)

| reason        | 조건 (📝 v2)                              |
| ------------- | ----------------------------------------- |
| `NO_MEMO`     | 메모 후보가 없거나 탐지 점수가 기준 미달  |
| `LOW_QUALITY` | 해상도가 낮거나 심하게 흐려 분석이 어려움 |

### 필드 정리

| 필드                             | v2 명세                                                                           | 상태                                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `completedAt`                    | **UTC ISO 8601** (`2026-11-29T08:24:05Z`). v1에서는 표시 문자열(`"… 분석"`)이었음 | ✅ 분석·검색 모두 ISO(`…Z`) 확인                                                                                                                                 |
| `originalImageUrl`               | 원본 이미지 SAS URL                                                               | ✅ Azure Blob SAS URL, **유효 1시간**. 입력 PNG를 **JPEG로 재저장**하되 크기는 그대로(1200×940 → 1200×940)                                                       |
| `metadata.device` / `capturedAt` | 문자열 또는 null. `capturedAt` 예시 `"2026-11-12 14:30"`                          | 📝 ⚠️ 시간대 표기 없음                                                                                                                                           |
| `metadata.editStatus`            | `EDITED` / `NOT_EDITED` / `NO_METADATA` / `UNKNOWN`                               | ✅ **`NO_METADATA` 확인** (메타데이터 없는 이미지). ⚠️ 명세 표는 훼손된 채이고 `UNKNOWN` / `EDITED` / `NOT_EDITED` 는 아직 관찰하지 못함                         |
| `boundingBox`                    | `left/top/width/height` 0~1 비율, 보류 시 null                                    | ✅ 확인 (소수점 8자리 이상의 긴 실수, 키 순서는 `top, left, width, height`)                                                                                      |
| `ocrText`                        | OCR 실패 시 null                                                                  | ✅ 텍스트가 있으면 문자열, 없으면 null(`ocrStatus: NO_TEXT`)                                                                                                     |
| `result.riskLevel`               | `LOW` / `MEDIUM` / `HIGH` / `HOLD`                                                | 📝                                                                                                                                                               |
| `result.probability`             | 0~1 실수, HOLD 시 null                                                            | ✅ 0~1 실수 (소수 4자리, 예 `0.9993`)                                                                                                                            |
| `result.overlayImageUrl`         | Grad-CAM 히트맵 이미지 URL, 보류·생성 실패 시 null                                | ✅ SAS URL(유효 1시간), **원본과 같은 크기(1200×940)의 RGBA PNG**. 메모 영역 주변(박스 + 여백)만 색이 있고 나머지는 투명 → 사진 전체를 덮는 오버레이로 사용 가능 |
| `result.reason`                  | HOLD일 때만 값                                                                    | ✅ 정상 판정에서는 `null` (키는 존재). HOLD 값은 ⚠️ 미확인                                                                                                       |
| `ocrStatus`                      | `COMPLETED` / `NO_TEXT` / `FAILED` / `SKIPPED`                                    | ✅ `COMPLETED`, `NO_TEXT` 확인 (`FAILED`, `SKIPPED` 는 미확인)                                                                                                   |

- ✅ 완료 이벤트의 `step` 은 실측에서 `CLASSIFICATION` 입니다. (v2 예시 `OCR` 은 오타로 보임 — 명세 정정 필요) 프론트는 `step` 이 아니라 `status` 와 `data` 로 완료를 판정합니다.

### 분석 파이프라인 실패 이력 (재배포로 해결 확인)

- 1차 배포에서는 합성 이미지 2장 모두 1.7~4.4초 만에 `DETECTION` 단계에서 `FAILED` / `INTERNAL_SERVER_ERROR` 로 끝났습니다.
- 백엔드 재배포 후(2026-12-01) 같은 이미지 2장이 모두 정상 완료됐습니다. (실측: 약 4~7초)

## 3. 분석 결과 재조회

- `GET /api/v1/images/analyze/{jobId}` — SSE를 놓쳤거나 새로고침한 경우

| 상태       | ✅ 실측 응답 (모두 HTTP 200)                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 진행 중    | `{"success":true,"step":"DETECTION","status":"IN_PROGRESS","message":"메모 영역을 탐지하는 중입니다."}`                                                                               |
| 실패       | `{"success":false,"step":"DETECTION","status":"FAILED","message":"서버 내부 오류가 발생했습니다.","error_code":"INTERNAL_SERVER_ERROR"}` — **HTTP 에러가 아니라 200** 으로 옴         |
| 완료       | ✅ SSE `completed` 와 **같은 봉투 구조**(`success`, `step`, `status`, `message`, `data`). 조회할 때마다 `originalImageUrl` / `overlayImageUrl` 의 SAS 서명이 새로 발급됨(만료 +1시간) |
| 없는 jobId | `404` `DATA_NOT_FOUND` "해당 데이터를 찾을 수 없습니다."                                                                                                                              |

## 4. 이미지 검색 — 진행 스트리밍 (SSE) 과 재조회

- 진행 단계: `FETCH` → `SEARCH` → `SELECTION` (✅ 실측 확인)
- `GET /api/v1/images/search/stream/{jobId}` — 프레이밍은 위 2번의 실측과 같음 (✅ `progress` ×3 → `completed`)
- ✅ 실측 소요: 첫 검색 약 10.9초, 같은 이미지 재검색 약 8.8초 (새 jobId가 발급되고 속도 차이가 작아 ⚠️ 해시 캐시 효과는 확인되지 않음)

### ✅ 완료 이벤트 (실측, 값은 일부 생략)

```json
{
  "success": true,
  "step": "SELECTION",
  "status": "COMPLETED",
  "message": "이미지 검색을 완료하였습니다.",
  "data": {
    "completedAt": "2026-12-01T06:44:49Z",
    "imageUrl": "https://tagitstorage.blob.core.windows.net/tagit-images/search/<jobId>/original.jpg?se=...&sp=r&sig=...",
    "exactMatchesCount": 0,
    "visualMatchesCount": 3,
    "exactMatches": [],
    "visualMatches": [
      {
        "source": "Amazon.com",
        "pageUrl": "https://www.amazon.com/...",
        "pageTitle": "Pantone TPG 8.5X11 Sheet 15-0318 Sage Green: Amazon.com ...",
        "thumbnailUrl": "https://encrypted-tbn0.gstatic.com/images?q=tbn:..."
      }
    ]
  }
}
```

- ✅ `completedAt` 은 UTC ISO. `imageUrl` 은 Azure Blob SAS URL이며 `se`(만료) 가 완료 시각 + **1시간**.
- ✅ `visualMatches` 안에 같은 `pageUrl` 이 중복될 수 있음 (LEGO 2건).
- ✅ 게시일 필드는 없음 (프론트는 게시일 표시를 생략).
- ⚠️ **백엔드 확인 필요:** SAS URL 1시간 만료 후 결과 화면·공유 링크의 이미지 처리 (공유 조회 시 새로 서명되는지).

### ✅ 검색 재조회 `GET /api/v1/images/search/{jobId}` (v2 명세에 없음, Swagger에만 있음)

| 상태       | ✅ 실측 응답 (HTTP 200)                                                                       |
| ---------- | --------------------------------------------------------------------------------------------- |
| 진행 중    | `{"success":true,"step":"SEARCH","status":"IN_PROGRESS","message":"이미지를 검색 중입니다."}` |
| 완료       | SSE `completed` 와 **같은 봉투 구조** (`success`, `step`, `status`, `message`, `data`)        |
| 없는 jobId | `404` `DATA_NOT_FOUND`                                                                        |

- ⚠️ 명세서에 반영 필요.
- 📝 v2: 검색 실패는 502 `EXTERNAL_API_ERROR`, 504 `EXTERNAL_API_TIMEOUT`. ⚠️ 실측 미확인 (실패한 검색 작업을 만나지 못함).

## 5. 공유 링크

- 📝 v2: jobId를 shareId로 간주. `POST /shares/analysis`, `POST /shares/search` (body `{"jobId": "..."}`) → `{ "success": true, "data": { "shareUrl": "...", "expiresAt": "2026-11-20T23:59:59Z" } }`
- 📝 v2: 조회 `GET /shares/analysis/{jobId}`, `/shares/search/{jobId}` → 404(없음), 410(만료), 200(결과 `data`)

### ✅ 실측 (재배포 후)

| 요청                                       | 결과                                                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /shares/search` (완료된 검색 작업)   | `200` `{"success":true,"data":{"shareUrl":"http://localhost:5173/user/share/search/{jobId}","expiresAt":"2026-12-08T11:02:21Z"}}`                                         |
| `POST /shares/analysis` (완료된 분석 작업) | `200` `shareUrl` = `http://localhost:5173/user/share/analysis/{jobId}`, `expiresAt` = 생성 후 7일                                                                         |
| 같은 jobId로 재공유                        | 같은 `expiresAt` 반환 (만료가 갱신되지 않고 기존 공유가 그대로 반환됨)                                                                                                    |
| `GET /shares/{analysis,search}/{jobId}`    | `200` `{"success": true, "data": {...}}`. **`expiresAt` 이 최상위가 아니라 `data` 안에 포함**. 결과 데이터는 SSE 완료 `data` 와 같고 이미지 SAS URL은 조회 시 새로 서명됨 |
| 공유 생성 전 조회                          | `404` `DATA_NOT_FOUND` "공유 링크를 찾을 수 없습니다."                                                                                                                    |

- `shareUrl` 의 기본 주소는 서버 환경변수(현재 `http://localhost:5173/user`)로 설정되며, 서버가 `/share/{type}/{jobId}` 를 이어 붙입니다. (초기에는 환경변수가 `.../user/share` 라서 `share` 가 두 번 붙는 문제가 있었고 수정됨)
- Vercel 배포 후에는 환경변수와 CORS에 배포 도메인을 추가해야 합니다. (⚠️ 백엔드 작업)
- ⚠️ **백엔드 확인 필요:**
  - HOLD 공유 시 `403 SHARE_NOT_ALLOWED` — 판단 보류 결과를 만들지 못해 확인하지 못함
  - 410 만료 동작 (7일 대기 필요)
  - 환경변수가 비어 있을 때의 기본값 동작

## 6. 예외 응답

- 📝 v2 형식: `{"success": false, "error_code": "...", "message": "..."}`

| HTTP | error_code                | 출처                   | 상황                                                                                                                  |
| ---- | ------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 400  | `EMPTY_FILE`              | ✅ 실측 (⚠️ v2에 없음) | 업로드 `image` 누락                                                                                                   |
| 403  | `SHARE_NOT_ALLOWED`       | 📝 v2                  | 판단 보류 결과 공유                                                                                                   |
| 404  | `DATA_NOT_FOUND`          | ✅ 실측                | 사용자 API 전 엔드포인트의 없는 jobId (재조회·스트림·공유 조회). 공유 조회의 메시지는 "공유 링크를 찾을 수 없습니다." |
| 410  | `DATA_EXPIRED`            | 📝 v2                  | 공유 링크 만료 (실측 불가: 7일 대기 필요)                                                                             |
| 413  | `IMAGE_SIZE_EXCEEDED`     | ✅ 실측                | 용량 초과                                                                                                             |
| 415  | `INVALID_IMAGE_EXTENSION` | ✅ 실측                | 이미지 형식 오류                                                                                                      |
| 500  | `INTERNAL_SERVER_ERROR`   | ✅ 실측 (1차 배포)     | 분석 파이프라인(`DETECTION`) 실패, 공유 생성 실패 — 재배포 후 해결                                                    |
| 502  | `EXTERNAL_API_ERROR`      | 📝 v2                  | 외부 API 통신 오류                                                                                                    |
| 504  | `EXTERNAL_API_TIMEOUT`    | 📝 v2                  | 외부 API 시간 초과                                                                                                    |

- ✅ 사용자 엔드포인트는 형식이 이상한 jobId(공백 등)도 422가 아니라 404 `DATA_NOT_FOUND` 로 응답합니다. (`JOB_NOT_FOUND` 는 관리자 상세 전용)
- Swagger는 모든 엔드포인트에 FastAPI 기본 422 `{detail: [...]}` 를 표시하지만, 실측한 범위에서는 `image` 누락이 422가 아니라 400 `EMPTY_FILE` 이었습니다.

## 7. 백엔드 확인이 필요한 항목 (재배포 후 갱신본)

**해결 확인**

- 분석 `DETECTION` 500 → 해결 (정상 완료 응답 확인)
- 공유 생성 500 → 해결, `shareUrl` 경로 중복 → 해결, 공유 조회 `expiresAt` → 추가됨(`data` 안)
- 완료 이벤트 `step` 은 `CLASSIFICATION` 으로 확인

**남은 확인**

1. 판단 보류(`HOLD`, `NO_MEMO` / `LOW_QUALITY`) 응답과 공유 403(`SHARE_NOT_ALLOWED`) — 테스트에 쓴 합성 이미지는 회색 사각형도 메모로 탐지되어 재현하지 못함
2. `editStatus` 값 목록 확정 (`NO_METADATA` 확인, `UNKNOWN` 사용 여부)
3. `capturedAt` 시간대, `ocrStatus` 의 `FAILED` / `SKIPPED` 발생 조건
4. `GET /images/search/{jobId}` 를 명세에 반영, 업로드 `image` 누락 시 `400 EMPTY_FILE` 반영, 손상 이미지의 에러 코드, 용량 상한
5. 공유 조회 응답의 `expiresAt` 위치(`data` 안)를 명세에 반영, 검색 공유 응답 예시, 410 만료 동작
6. 이미지·히트맵 SAS URL 유효시간(1시간) 이후 처리 (조회 시 재서명되는 것은 확인)
7. SSE: 실패가 항상 `failed` 이벤트인지, 하트비트 필요 여부 (프록시 유휴 연결)
8. 검색 결과에 같은 페이지가 중복될 수 있음 (의도된 동작인지), 검색 해시 캐시 동작
9. CORS에 Vercel 운영·프리뷰 도메인 추가 (현재 `localhost:5173`, `127.0.0.1:5173` 만 허용), 공유 URL 환경변수도 배포 도메인으로 변경
10. 콜드스타트(첫 요청 34~37초): 시연·발표 전에 최소 복제본 상향 또는 `GET /` 워밍업. (프론트는 업로드 화면에서 워밍업을 호출함)
11. Swagger 응답 모델(`response_model`) 추가, 명세서 JSON 샘플 문법 오류(쉼표)와 오타(`객체Stus`) 정정

## 8. 프론트 처리 방침 (참고)

- `completedAt` 이 UTC ISO면 한국 시간 `YYYY.MM.DD HH:mm 분석/검색` 으로 변환해 표시합니다.
- `editStatus` 의 모르는 값과 `riskLevel` 의 모르는 값은 각각 `UNKNOWN`, 판단 보류로 처리해 화면이 깨지지 않게 합니다.
- SSE는 `progress` / `completed` / `failed` 이름별 수신과 이름 없는 이벤트 수신을 함께 처리하고, 분기는 이벤트 이름이 아니라 `data.status` 로 합니다. 완료·실패를 받으면 직접 연결을 닫고, 연결이 끊기면 재조회로 복구합니다.
- 업로드 POST는 자동으로 다시 보내지 않습니다. (중복 작업·비용 방지) 오래 걸리면 안내 문구만 바꿉니다.
