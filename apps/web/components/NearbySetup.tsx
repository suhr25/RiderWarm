'use client';
import { ArrowRight, Coffee, Map, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function NearbySetup({
  onExplore,
  onAbout,
}: {
  onExplore: () => void;
  onAbout: () => void;
}) {
  const t = useTranslations();
  return (
    <div className="nearby-setup" role="status">
      <div className="warmth-illustration" aria-hidden="true">
        <div className="warmth-orbit" />
        <Coffee size={30} strokeWidth={1.5} />
      </div>
      <span className="setup-eyebrow">{t('setupEyebrow')}</span>
      <h3>{t('disconnected')}</h3>
      <p>{t('disconnectedText')}</p>
      <button className="button primary full setup-explore" onClick={onExplore}>
        <Map size={18} />
        {t('map')}
        <ArrowRight size={17} />
      </button>
      <button className="setup-source" onClick={onAbout}>
        <ShieldCheck size={16} />
        {t('sourceExplainer')}
        <ArrowRight size={15} />
      </button>
      <div className="setup-footnote">
        <span />
        {t('setupFootnote')}
      </div>
    </div>
  );
}
