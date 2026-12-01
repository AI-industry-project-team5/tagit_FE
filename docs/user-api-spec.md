# TAG:IT 사용자 API 명세 (원문 보관)

> 백엔드에서 전달받은 사용자 뷰용 API 명세 원문입니다. 내용은 수정하지 않고 보관합니다.
> 원문의 오타·JSON 문법 오류도 그대로 두었습니다. (프론트 적용 시 확인이 필요한 항목은 별도 계획 참고)

### **Base URL**: `/api/v1`

## 1. 이미지 업로드 및 작업 생성 (이미지 분석/ 이미지 검색)

이미지 파일을 업로드하여 백그라운드 분석 작업을 생성하고, 스트리밍 구독에 사용할 고유 작업 ID(`jobId`)를 발급받습니다.

- **URL:** `POST /api/v1/images/analyze` (이미지 분석 요청 시)

  `POST /api/v1/images/search` (이미지 검색 요청 시)

- **Content-Type:** `multipart/form-data`

### 1) 요청 (Request)

- **Headers**
  - `Content-Type: multipart/form-data`
  - `Accept: application/json`
- **Body (Form-data)**
  - `image`: 파일 (JPG, PNG 형식의 원본 이미지)

### 2) 응답 (Response: `202 Accepted`)

JSON

```json
{
  "success": true,
  "message": "이미지 분석 작업이 등록되었습니다.",
  "jobId": "a1b2c3d4-e5f6-7890-abcd-ef0123456789"
}
```

## 2. 이미지 분석(A) - 실시간 진행 상황 및 결과 스트리밍 (SSE)

발급받은 `jobId`를 이용해 서버와 SSE 연결을 맺고, 각 처리 단계별 진행 상황과 최종 완료 데이터를 실시간으로 수신합니다.

- **URL:** `GET /api/v1/images/analyze/stream/{jobId}`
- **Accept:** `text/event-stream`

### 1) 요청 (Request)

- **Path Parameters**
  - `jobId`: 1단계(이미지 업로드 및 작업 생성 과정)에서 발급받은 작업 고유 ID (String)
- **Headers**
  - `Accept: text/event-stream`

### 2) 응답 (Response: `200 OK`)

- **Headers**
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache`
  - `Connection: keep-alive`

### 3) 스트리밍 데이터 구조

작업 진행에 따라 서버가 순차적으로 전송하는 이벤트 메시지 포맷입니다.

#### **[단계 1, 2, 3] 메모 탐지 진행 중, OCR 진행 중, AI 합성 판별 진행 중**

JSON

```json
{
  "step": "DETECTION",
  "status": "IN_PROGRESS",
  "message": "메모 영역을 탐지하는 중입니다."
}
```

#### **[단계 4] 모든 작업 완료 (최종 결과 전달 및 스트림 종료)**

모든 파이프라인이 완료되면 최종 데이터 구조를 함께 담아 전송하고 연결이 종료됩니다.

JSON

```json
{
  "success": true,
  "step": "OCR",
  "status": "COMPLETED",
  "message": "이미지 분석 및 합성 여부 판별이 완료되었습니다.",
  "data": {
    "completedAt": "2026-11-13 22:50 분석",
    "originalImageUrl": "https://storage.example.com/uploads/orig_abc123.jpg",
    "metadata": {
      "device": "Apple iPhone 15 Pro",
      "capturedAt": "2026-11-12 14:30",
      "editStatus": "NOT_EDITED"
    },
    "boundingBox": {
      "left": 0.123,
      "top": 0.456,
      "width": 0.2,
      "height": 0.3
    },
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

#### **[단계 4-1] 판단 보류 (메모 미탐지 / 사진 품질 불량)**

메모 영역을 찾지 못했거나 사진 품질이 불량하여 판별할 수 없는 경우, 에러가 아닌 **정상 완료(`COMPLETED`)** 이벤트로 전달하며 `riskLevel`을 `HOLD`로 내려줍니다. 이 경우 `boundingBox`, `ocrText`, `probability`는 `null`이며, 판단 보류 사유는 `reason`으로 구분합니다. 이후 연결이 종료됩니다.

| reason      | 조건                                                                   | 화면 안내                                     |
| ----------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| NO_MEMO     | 메모 후보가 없거나 탐지 점수가 기준에 미달                             | 상품과 메모가 함께 보이는 사진을 올려 주세요. |
| LOW_QUALITY | 해상도가 낮거나 심하게 흐려 전체 사진 또는 메모 영역을 분석하기 어려움 | 메모가 선명하게 보이도록 다시 촬영해 주세요.  |

JSON

```json
{
  "success": true,
  "step": "DETECTION",
  "status": "COMPLETED",
  "message": "이미지 내에서 메모 영역을 인식할 수 없어 판단을 보류합니다.",
  "data": {
    "completedAt": "2026-11-13 22:50 분석",
    "originalImageUrl": "https://storage.example.com/uploads/orig_abc123.jpg",
    "metadata": {
      "device": null,
      "capturedAt": null,
      "editStatus": "UNKNOWN"
    },
    "boundingBox": null,
    "ocrText": null,
    "result": {
      "riskLevel": "HOLD",
      "probability": null,
      "overlayImageUrl": null,
      "reason": "NO_MEMO"
    },
    "ocrStatus": "SKIPPED"
  }
}
```

\* 하위 항목의 필수 여부는 상위 객체가 null이 아닐 때를 기준으로 합니다.

| **필드명**         | **타입** | **필수 여부** | **설명**                                                                                                             |
| ------------------ | -------- | ------------- | -------------------------------------------------------------------------------------------------------------------- |
| success            | Boolean  | O             | 판별 성공 여부 (true/false)                                                                                          |
| step               | String   | O             | 현재 진행 단계 (DETECTION, OCR, CLASSIFICATION) 판단 보류 시 판정이 확정된 단계 (DETECTION)                          |
| status             | String   | O             | 현재 진행 상태 (IN_PROGRESS, COMPLETED)                                                                              |
| message            | String   | O             | 전달할 상세 메세지                                                                                                   |
| **data**           | Object   | O             | 분석 결과 데이터를 담는 객체Stus                                                                                     |
| completedAt        | String   | O             | 분석 완료 시각                                                                                                       |
| originalImageUrl   | String   | O             | 원본 이미지 SAS URL                                                                                                  |
| **metadata**       | Object   | O             | 메타데이터 분석 결과 객체                                                                                            |
| ㄴ device          | String   | X             | 촬영 기기 모델명, 정보가 없으면 null                                                                                 |
| ㄴ capturedAt      | String   | X             | 촬영 일시, 정보가 없으면 null                                                                                        |
| ㄴ editStatus      | String   | O             | 편집 프로그램 사용 상태 (EDITED / NOT_EDITED / UNKNOWN)                                                              |
| **boundingBox**    | Object   | X             | Azure 객체 탐지 결과로 얻은 메모 영역 좌표 판단 보류 시 null 반환                                                    |
| ㄴ left/top        | Float    | O             | 이미지의 좌측 상단을 기준(0,0)으로 바운딩 박스의 좌측 상단 x, y 좌표 (0~1 사이의 실수)                               |
| ㄴ width/height    | Float    | O             | 바운딩 박스 너비와 높이 (0~1 사이의 실수)                                                                            |
| ocrText            | String   | X             | ocr 탐지 실패시 null 반환                                                                                            |
| **result**         | Object   | O             | 합성 여부 판별 결과를 담는 객체                                                                                      |
| ㄴ riskLevel       | String   | O             | 최종 합성 여부 판별 결과 (LOW, MEDIUM, HIGH, HOLD)                                                                   |
| ㄴ probability     | Float    | X             | 최종 합성 의심 확률 (0~1 사이의 실수) 판단 보류(HOLD) 시 null 반환                                                   |
| ㄴ overlayImageUrl | String   | X             | 오버레이할 Grad-CAM 히트맵 이미지 url 판단 보류 혹은 생성 실패 시 null 반환                                          |
| ㄴ reason          | String   | X             | 판단 보류 사유 (NO_MEMO: 메모 미탐지, LOW_QUALITY: 사진 품질 불량) riskLevel이 HOLD일 때만 값이 있고, 그 외에는 null |
| ocrStatus          | String   | O             | ocr 탐지 상태(COMPLETED, NO_TEXT, FAILED, SKIPPED)                                                                   |

- 이벤트별 필수 필드 정리

| 상태        | 필수 필드                                                   | 의미                               |
| ----------- | ----------------------------------------------------------- | ---------------------------------- |
| IN_PROGRESS | `step`, `status`, `message`                                 | 현재 단계 진행 중                  |
| COMPLETED   | `success: true`, `step`, `status`, `message`, `data`        | 일반 판정 또는 판단 보류 결과 반환 |
| FAILED      | `success: false`, `step`, `status`, `message`, `error_code` | 분석 실패                          |

- boundingBox 계산방법
  - `실제_X좌표 (Left) = left * 이미지_전체_너비(Width)`
  - `실제_Y좌표 (Top) = top * 이미지_전체_높이(Height)`
  - `실제_너비 (Box Width) = width * 이미지_전체_너비(Width)`
  - `실제_높이 (Box Height) = height * 이미지_전체_높이(Height)`

## 3. 분석 결과 재조회

SSE 연결이 끊겼거나 새로고침으로 스트림을 놓친 경우, `jobId`로 현재 작업 상태와 결과를 다시 조회합니다. 완료된 작업의 `data` 구조는 2번 스트리밍의 최종 이벤트와 동일합니다.

- **URL:** `GET /api/v1/images/analyze/{jobId}`
- **Accept:** `application/json`

### 1) 요청 (Request)

**Path Parameters**

- `jobId`: 1단계에서 발급받은 작업 고유 ID (String)

### 2) 응답 (Response: `200 OK`)

작업 상태(`status`)에 따라 응답이 달라집니다. 존재하지 않는 `jobId`는 `404 Not Found`(`DATA_NOT_FOUND`)를 반환합니다.

**완료 (COMPLETED):** 2번 스트리밍의 [단계 4] 또는 단계 4-1과 동일한 구조로 반환합니다.

**진행 중 (IN_PROGRESS)**

```json
{
  "success": true,
  "step": "OCR",
  "status": "IN_PROGRESS",
  "message": "OCR을 진행하는 중입니다."
}
```

**실패 (FAILED)**

```json
{
  "success": false,
  "step": "CLASSIFICATION",
  "status": "FAILED",
  "message": "이미지 분석 서버와의 통신 중 오류가 발생했습니다.",
  "error_code": "EXTERNAL_API_ERROR"
}
```

- 재조회 결과가 진행 중(`IN_PROGRESS`)이면 클라이언트는 `GET /api/v1/images/analyze/stream/{jobId}`로 SSE를 다시 연결할 수 있습니다.

## 4. 이미지 검색(B) - 실시간 진행 상황 및 결과 스트리밍 (SSE)

이미지 도용 확인 화면에서 사용하는 API입니다. 업로드한 이미지가 웹에 이미 게시되어 있는지 검색하여, 해당 페이지의 링크와 미리보기 정보를 반환합니다. AI 인증 이미지 진위 검증(1~3번)과는 완전히 별개의 기능이므로 AI 분석 결과와 무관하게 이미지를 직접 업로드하여 사용합니다.

서버는 업로드된 이미지를 저장소에 올린 뒤, 해당 이미지의 SAS URL로 SerpApi의 Google Lens API를 호출합니다. 유사도 점수는 계산하거나 제공하지 않으며, 클라이언트는 응답의 링크와 미리보기 정보를 그대로 노출합니다.

- **URL:** `GET /api/v1/images/search/stream/{jobId}`
- **Content-Type:** `text/event-stream`

### 1) 요청 (Request)

- **Path Parameters**
  - `jobId`: 1단계(이미지 업로드 및 작업 생성 과정)에서 발급받은 작업 고유 ID (String)
- **Headers**
  - `Accept: text/event-stream`

### 2) 응답 (Response: `200 OK`)

- **Headers**
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache`
  - `Connection: keep-alive`

### 3) 스트리밍 데이터 구조

작업 진행에 따라 서버가 순차적으로 전송하는 이벤트 메시지 포맷입니다.

#### **[단계 1, 2, 3] 이미지 가져오는 중, 이미지 검색 중, 검색 결과 정리하는 중**

```json
{
  "step": "FETCH",
  "status": "IN_PROGRESS",
  "message": "이미지를 가져오는 중입니다."
}
```

#### **[단계 4] 모든 작업 완료 (최종 결과 전달 및 스트림 종료)**

**JSON**

```json
{
  "success": true,
  "step": "SELECTION",
  "status": "COMPLETED",
  "message": "이미지 검색을 완료하였습니다.",
  "data": {
    "completedAt": "2026-11-13 22:50 검색",
    "imageUrl": "https://storage.example.com/searches/query_abc123.jpg",
    "exactMatchesCount": 1,
    "visualMatchesCount": 1,
    "exactMatches": [
      {
        "pageUrl": "https://example.com/original-post/123",
        "pageTitle": "원본 게시글 제목",
        "source": "example.com",
        "thumbnailUrl": "https://example.com/thumb/123.jpg"
      }
    ],
    "visualMatches": [
      {
        "pageUrl": "https://example.com/similar-post/456",
        "pageTitle": "유사 게시글 제목",
        "source": "example.com",
        "thumbnailUrl": "https://example.com/thumb/456.jpg"
      }
    ]
  }
}
```

검색 결과가 없는 경우 에러가 아닌 정상 응답으로, 두 배열을 빈 배열(`[]`)로 반환합니다.

| **필드명**         | **타입** | **필수 여부** | **설명**                                                                                                 |
| ------------------ | -------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| success            | Boolean  | O             | 검색 성공 여부 (true/false)                                                                              |
| step               | String   | O             | 현재 진행 단계 (FETCH, SEARCH, SELECTION)                                                                |
| status             | String   | O             | 현재 진행 상태 (IN_PROGRESS, COMPLETED)                                                                  |
| message            | String   | O             | 전달할 상세 메세지                                                                                       |
| data               | Object   | O             | 검색 결과 데이터를 담는 객체                                                                             |
| completedAt        | String   | O             | 분석 완료 시각                                                                                           |
| imageUrl           | String   | O             | 검색에 사용한 업로드 이미지 SAS URL                                                                      |
| exactMatchesCount  | Integer  | O             | 탐지된 동일 이미지의 개수 (0~3)                                                                          |
| visualMatchesCount | Integer  | O             | 탐지된 유사 이미지의 개수(0~3)                                                                           |
| exactMatches       | Array    | O             | 동일 이미지가 포함된 웹 페이지 목록 (Google Lens 정확히 일치), 미탐지 시 빈 배열 (최대 3개)              |
| visualMatches      | Array    | O             | 시각적으로 유사한 이미지가 포함된 웹 페이지 목록 (Google Lens 시각적 일치), 미탐지 시 빈 배열 (최대 3개) |
| ㄴ pageUrl         | String   | O             | 탐지된 웹 페이지 링크 (링크 이동 및 임베드 미리보기에 사용)                                              |
| ㄴ pageTitle       | String   | X             | 탐지된 웹 페이지 제목, 정보가 없으면 null                                                                |
| ㄴ source          | String   | X             | 탐지된 웹 페이지의 출처(사이트명), 정보가 없으면 null                                                    |
| ㄴ thumbnailUrl    | String   | X             | 미리보기용 썸네일 이미지 url, 정보가 없으면 null                                                         |

**서버 동작**

- 하나의 검색 요청에서 SerpApi Google Lens API를 두 번 호출합니다. (`type=exact_matches` → `exactMatchImages`, `type=visual_matches` → `similarImages`)
- 둘 중 하나라도 SerpApi 호출에 실패하면 `502 Bad Gateway`(`EXTERNAL_API_ERROR`), 시간이 초과되면 `504 Gateway Timeout`(`EXTERNAL_API_TIMEOUT`)을 반환합니다.
- SerpApi는 이미지 파일이 아니라 공개 접근이 가능한 이미지 URL을 입력으로 받으므로, 업로드된 이미지는 외부에서 접근 가능한 URL로 저장합니다.
- 동일한 이미지(해시 기준)를 다시 검색하면 SerpApi를 재호출하지 않고 저장된 검색 결과를 반환합니다. (SerpApi 호출 횟수 절약)
- 유사도(similarity) 값은 제공하지 않습니다. → 만약 유사도 값이 필요하다면, 높음 / 중간 / 낮음의 범위값으로 제공합니다.

## **5. 공유 링크**

- **별도의 공유 ID를 발급 X → jobId를 shareId(공유 링크 식별자)로 간주**

### 1) 공유 링크 생성

- URL: `POST /api/v1/shares/analysis` (이미지 분석 결과)

  `POST /api/v1/shares/search` (이미지 검색 결과)

- 요청 (Request): { "jobId": "a1b2c3d4-..." }
- 동작:
  1. DB에서 jobId에 해당하는 결과 데이터 조회
  2. 데이터가 없으면 **404 Not Found** 반환
  3. 결과의 riskLevel이 `HOLD`라면 공유 링크를 생성하지 않고 **403 Forbidden** 반환
  4. 정상 결과라면 공유 링크 생성 후 **200 OK** 반환
- 응답 (Response): `200 OK`

```json
{
  "success": true,
  "data": {
    "shareUrl": "https://your-service.com/share/analysis/a1b2c3d4-...",
    "expiresAt": "2026-11-20T23:59:59Z"
  }
}
```

### 2) 공유된 결과 조회

- URL: `GET /api/v1/shares/analysis/{jobId}` (이미지 분석 결과)

  `GET /api/v1/shares/search/{jobId}` (이미지 검색 결과)

- 동작:
  1. DB에서 jobId에 해당하는 결과 데이터 조회
  2. 데이터가 없으면 404 Not Found 반환
  3. 현재 시각이 expiresAt을 초과했는지 검사 → 초과했다면 410 Gone(만료된 페이지)응답
  4. 정상 유효 기간 내라면 최종 분석 결과 JSON 반환. 200 OK

  ```json
  {
    "success": true,
    "data": {
      "completedAt": "2026-11-13 22:50 분석",
      "originalImageUrl": "https://storage.example.com/uploads/orig_abc123.jpg",
      "metadata": {
        "device": "Apple iPhone 15 Pro",
        "capturedAt": "2026-11-12 14:30",
        "editStatus": "NOT_EDITED",
      },
      "boundingBox": {
        "left": 0.123,
        "top": 0.456,
        "width": 0.200,
        "height": 0.300
      },
      "ocrText": "텍스트 탐지",
      "result": {
        "riskLevel": "HIGH",
        "probability": 0.9423,
        "overlayImageUrl": "https://storage.example.com/results/gradcam_overlay_abc123.png"
        "reason": null,
      },
      "ocrStatus": "COMPLETED"
    }
  }
  ```

## 6. 예외 응답

- **예시 : 이미지 파일 형식이 잘못된 경우**

JSON

```json
{
  "success": false,
  "error_code": "INVALID_IMAGE_EXTENSION",
  "message": "지원하지 않는 이미지 형식입니다."
}
```

| **필드명** | **타입** | **필수 여부** | **설명**                    |
| ---------- | -------- | ------------- | --------------------------- |
| success    | Boolean  | O             | 판별 성공 여부 (true/false) |
| error_code | String   | O             | 예외 발생 원인              |
| message    | String   | O             | 전달할 상세 메시지          |

- **에러 코드 목록**

| **HTTP 상태**              | **에러 발생 원인(error_code)** | **전달할 상세 메시지 (message)**                  | 상황                              |
| -------------------------- | ------------------------------ | ------------------------------------------------- | --------------------------------- |
| 403 Forbidden              | SHARE_NOT_ALLOWED              | 판단 보류 결과는 공유할 수 없습니다.              | 공유 링크 생성                    |
| 404 Not Found              | DATA_NOT_FOUND                 | 해당 데이터를 찾을 수 없습니다.                   | 공유 링크                         |
| 410 Gone                   | DATA_EXPIRED                   | 데이터의 유효 기간이 만료되었습니다.              | 공유 링크                         |
| 413 Payload Too Large      | IMAGE_SIZE_EXCEEDED            | 업로드 가능한 최대 용량을 초과했습니다.           | 이미지 업로드 및 작업 생성        |
| 415 Unsupported Media Type | INVALID_IMAGE_EXTENSION        | 지원하지 않는 이미지 형식입니다.                  | 이미지 업로드 및 작업 생성        |
| 500 Internal Server Error  | INTERNAL_SERVER_ERROR          | 서버 내부 오류가 발생했습니다.                    |                                   |
| 502 Bad Gateway            | EXTERNAL_API_ERROR             | 이미지 분석 서버와의 통신 중 오류가 발생했습니다. | 실시간 진행 상황 및 결과 스트리밍 |
| 504 Gateway Timeout        | EXTERNAL_API_TIMEOUT           | 이미지 분석 요청 시간이 초과되었습니다.           | 실시간 진행 상황 및 결과 스트리밍 |

## 7. 백엔드 폴더 구조 예시

```
tagit_BE/
├── main.py                    # FastAPI 앱 실행 진입점
├── routers/                   # API 엔드포인트(주소) 담당 폴더
│   └── image_router.py        # POST /api/v1/images/analyze 정의
│   └── search_router.py       # POST /api/v1/images/search (이미지 도용 확인) 정의
│   └── share_router.py        # POST/GET /api/v1/shares 관련 엔드포인트
└── services/                  # 라우터 밖의 핵심 비즈니스 로직 폴더
    ├── azure_service.py       # Azure Custom Vision 및 OCR API 호출 담당
    └── image_processor.py     # 이미지 크롭 및 전처리 담당
    └── web_search_service.py  # SerpApi Google Lens API 호출 및 검색 결과 가공·캐싱 담당
    └── share_service.py       # 공유 데이터 저장, 7일 만료기한 검증 로직 담당
```
