import { useState } from 'react';
import type { ReactNode } from 'react';

/**
 * 결과 화면 사진 영역 (Figma Photo, 600×470 비율의 회색 프레임)
 * 사진은 잘라내지 않고 원본 비율 그대로 프레임 안에 맞춰 넣습니다.
 * 바운딩 박스·히트맵 같은 오버레이(children)는 사진 위에 얹히며, 좌표는 사진 크기 대비
 * 비율(0~1)로 계산합니다. (서버 명세: 실제 좌표 = 비율 × 이미지 전체 크기)
 */
interface PhotoFrameProps {
  imageUrl: string;
  alt?: string;
  children?: ReactNode;
  className?: string;
}

const FRAME_RATIO = 600 / 470;

const PhotoFrame = ({
  imageUrl,
  alt = '업로드한 인증 사진',
  children,
  className = '',
}: PhotoFrameProps) => {
  // 사진이 로드되면 원본 비율을 읽어 프레임 안에 맞춥니다. (로드 전에는 프레임 비율)
  const [ratio, setRatio] = useState(FRAME_RATIO);

  return (
    <div
      className={`flex aspect-[600/470] w-full items-center justify-center overflow-hidden rounded-[24px] bg-placeholder-photo-bg ${className}`}
      style={{ containerType: 'size' }}
    >
      <div
        className="relative"
        style={{
          aspectRatio: ratio,
          width: `min(100cqw, calc(${ratio} * 100cqh))`,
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
