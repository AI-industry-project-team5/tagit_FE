import { useState } from 'react';
import type { ReactNode } from 'react';

/**
 * 결과 화면 사진 영역 (Figma Photo, 가로 기준)
 * 사진은 잘라내지 않고 원본 비율 그대로 보여주며, 프레임 높이는 사진 비율에 맞춰
 * 늘어나고 줄어듭니다. (위아래 여백 없음) 아주 세로로 긴 사진만 최대 높이에서 멈추고
 * 좌우에 여백이 생깁니다.
 * 바운딩 박스·히트맵 같은 오버레이(children)는 사진 위에 얹히며, 좌표는 사진 크기 대비
 * 비율(0~1)로 계산합니다. (서버 명세: 실제 좌표 = 비율 × 이미지 전체 크기)
 */
interface PhotoFrameProps {
  imageUrl: string;
  alt?: string;
  children?: ReactNode;
  className?: string;
}

/** 사진이 로드되기 전에 쓰는 기본 비율 (Figma 600×470) */
const DEFAULT_RATIO = 600 / 470;
/** 세로로 긴 사진이 화면을 과하게 차지하지 않도록 하는 최대 높이(px) */
const MAX_HEIGHT_PX = 720;

const PhotoFrame = ({
  imageUrl,
  alt = '업로드한 인증 사진',
  children,
  className = '',
}: PhotoFrameProps) => {
  // 사진이 로드되면 원본 비율을 읽어 프레임에 맞춥니다.
  const [ratio, setRatio] = useState(DEFAULT_RATIO);

  return (
    <div
      className={`flex w-full items-center justify-center overflow-hidden rounded-[24px] bg-placeholder-photo-bg ${className}`}
    >
      <div
        className="relative"
        style={{
          aspectRatio: ratio,
          width: `min(100%, ${MAX_HEIGHT_PX * ratio}px)`,
        }}
      >
        {imageUrl && (
          <img
            src={imageUrl}
            alt={alt}
            className="block size-full"
            onLoad={(event) => {
              const { naturalWidth, naturalHeight } = event.currentTarget;
              if (naturalWidth > 0 && naturalHeight > 0) {
                setRatio(naturalWidth / naturalHeight);
              }
            }}
          />
        )}
        {children}
      </div>
    </div>
  );
};

export default PhotoFrame;
