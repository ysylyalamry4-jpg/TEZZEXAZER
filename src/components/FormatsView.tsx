import { ArrowRight } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Locale } from '../types/embroidery';

interface FormatsViewProps {
  t: Translations;
  locale: Locale;
  onGoConverter: () => void;
}

const FORMAT_ROWS = [
  {
    ext: '.PES',
    machines: 'Brother · BabyLock · Bernina Deco',
    support: 'both' as const,
    colors: 'embedded' as const,
    note: {
      en: 'Popular home machine format containing both stitch blocks and embedded Brother thread color tables.',
      fr: 'Format domestique très répandu intégrant les blocs de points et la palette Brother.',
      ar: 'صيغة منزلية شهيرة تتضمن مسارات الغرز وجدول ألوان خيوط Brother المدمج.',
    },
  },
  {
    ext: '.DST',
    machines: 'Tajima · Ricoma · SWF · Commercial',
    support: 'both' as const,
    colors: 'external' as const,
    note: {
      en: 'Industry-standard ternary stitch stream. Stores stop commands without RGB thread values.',
      fr: 'Standard industriel ternaire. Enregistre les arrêts couleur sans les codes RVB.',
      ar: 'المعيار الصناعي العالمي للغرز. يحفظ توقفات تغيير اللون بدون قيم الألوان.',
    },
  },
  {
    ext: '.JEF',
    machines: 'Janome · Elna · Kenmore',
    support: 'both' as const,
    colors: 'embedded' as const,
    note: {
      en: 'Native Janome file encoding hoop sizing codes, color change table, and stitch deltas.',
      fr: 'Format natif Janome incluant les codes de cadre, la table des couleurs et les points.',
      ar: 'صيغة Janome الأصلية مع رموز الإطارات وجدول الألوان وفروق الغرز.',
    },
  },
  {
    ext: '.EXP',
    machines: 'Melco · Bernina (Artista)',
    support: 'both' as const,
    colors: 'external' as const,
    note: {
      en: 'Compact commercial format using 0x80 escape sequences for jumps, trims, and color stops.',
      fr: 'Format commercial compact utilisant les séquences 0x80 pour sauts et changements de fil.',
      ar: 'صيغة تجارية مدمجة تستخدم أوامر 0x80 للقفزات وتبديل الألوان.',
    },
  },
  {
    ext: '.VP3',
    machines: 'Husqvarna Viking · Pfaff',
    support: 'both' as const,
    colors: 'embedded' as const,
    note: {
      en: 'Structured block container storing full RGB thread colors alongside stitch coordinates.',
      fr: 'Conteneur structuré enregistrant les couleurs RVB complètes avec les coordonnées.',
      ar: 'حاوية منظمة تحفظ ألوان RGB الكاملة مع إحداثيات الغرز.',
    },
  },
  {
    ext: '.PEC',
    machines: 'Brother (raw stitch block)',
    support: 'both' as const,
    colors: 'embedded' as const,
    note: {
      en: 'Compact stitch core embedded inside PES files with 7-bit/12-bit delta compression.',
      fr: 'Bloc de points compact intégré aux fichiers PES avec compression delta.',
      ar: 'نواة الغرز المدمجة داخل ملفات PES بضغط رقمي عالي الكفاءة.',
    },
  },
  {
    ext: '.XXX',
    machines: 'Singer · Compucon',
    support: 'read' as const,
    colors: 'external' as const,
    note: {
      en: 'Supported for import so legacy Singer patterns can be inspected and exported to modern formats.',
      fr: 'Pris en charge en lecture pour convertir vos anciens motifs Singer vers des formats récents.',
      ar: 'مدعوم للقراءة لتحويل ملفات Singer القديمة إلى الصيغ الحديثة بسهولة.',
    },
  },
  {
    ext: '.SVG',
    machines: 'Web · Print · Documentation',
    support: 'vector' as const,
    colors: 'embedded' as const,
    note: {
      en: 'Exports exact millimeter-scaled polyline vector layers for proofing sheets and archives.',
      fr: 'Exporte les calques vectoriels à l’échelle millimétrique pour vos fiches techniques.',
      ar: 'يصدّر طبقات متجهة دقيقة بالمليمتر لأوراق المراجعة والأرشفة.',
    },
  },
];

export function FormatsView({ t, locale, onGoConverter }: FormatsViewProps) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      <div className="pb-6 border-b border-zinc-200">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
          {t.formats.title}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
          {t.formats.subtitle}
        </p>
      </div>

      <div className="mt-6 bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-600">
                <th className="py-3.5 px-5 text-start">{t.formats.colFormat}</th>
                <th className="py-3.5 px-5 text-start">{t.formats.colMachines}</th>
                <th className="py-3.5 px-5 text-start">{t.formats.colReadWrite}</th>
                <th className="py-3.5 px-5 text-start">{t.formats.colColors}</th>
                <th className="py-3.5 px-5 text-start">{t.formats.colNotes}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-sm">
              {FORMAT_ROWS.map((row) => (
                <tr key={row.ext} className="hover:bg-zinc-50/60">
                  <td className="py-4 px-5 font-mono font-semibold text-[#1E3A8A] whitespace-nowrap">
                    {row.ext}
                  </td>
                  <td className="py-4 px-5 text-zinc-800 whitespace-nowrap">
                    {row.machines}
                  </td>
                  <td className="py-4 px-5 text-xs font-medium whitespace-nowrap text-zinc-700">
                    {row.support === 'both'
                      ? t.formats.readWriteBoth
                      : row.support === 'vector'
                      ? t.formats.vectorOut
                      : t.formats.readOnly}
                  </td>
                  <td className="py-4 px-5 text-xs text-zinc-600 whitespace-nowrap">
                    {row.colors === 'embedded'
                      ? t.formats.yesEmbedded
                      : t.formats.noExternal}
                  </td>
                  <td className="py-4 px-5 text-xs text-zinc-600 leading-relaxed min-w-[260px]">
                    {row.note[locale]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-10 p-6 sm:p-8 bg-white border border-zinc-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-zinc-900">
            {t.formats.ctaTitle}
          </h2>
          <p className="mt-1 text-sm text-zinc-600">{t.formats.ctaBody}</p>
        </div>
        <button
          type="button"
          onClick={onGoConverter}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.formats.ctaBtn}
          <ArrowRight className="w-4 h-4 rtl:rotate-180" />
        </button>
      </div>
    </div>
  );
}
