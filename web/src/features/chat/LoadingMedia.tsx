import { useState, type ComponentPropsWithoutRef } from 'react';
import { t } from '../../shared/i18n';

type Props = ({ kind: 'image'; placeholderColor?: string } & ComponentPropsWithoutRef<'img'>) |
  ({ kind: 'video' } & ComponentPropsWithoutRef<'video'>);

export function LoadingMedia(props: Props) {
  const [settled, setSettled] = useState(false);
  const done = () => setSettled(true);
  let element;
  if (props.kind === 'image') {
    const { kind, placeholderColor, ...media } = props;
    element = <img {...media} onLoad={done} onError={done} ref={(el) => { if (el?.complete) done(); }} />;
  } else {
    const { kind, ...media } = props;
    const ready = media.preload === 'metadata' ? 1 : 2;
    element = <video {...media} onLoadedMetadata={ready === 1 ? done : undefined} onLoadedData={done} onError={done}
      ref={(el) => { if (el && el.readyState >= ready) done(); }} />;
  }
  return (
    <>
      {element}
      {!settled && <span className="media-loading" role="status" aria-label={t('Загрузка медиа')}
        style={props.kind === 'image' ? { backgroundColor: props.placeholderColor } : undefined} />}
    </>
  );
}
