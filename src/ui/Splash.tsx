import { useEffect, useState } from 'react';
import { asset } from '../lib/base';

export default function Splash() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setHidden(true), 900);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={`splash ${hidden ? 'hide' : ''}`} aria-hidden={hidden}>
      <div className="splash-inner">
        <img className="splash-mark" src={asset('/icons/icon-512.png')} alt="" />
        <div className="splash-name">أثر</div>
        <div className="splash-line" />
      </div>
    </div>
  );
}
