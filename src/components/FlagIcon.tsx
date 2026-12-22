import React from 'react';

export function extractCountryName(raw: string): string {
  if (!raw) return 'Internasional';
  const cleaned = raw
    .replace(/[\u{1F1E0}-\u{1F1FF}]/gu, '')
    .replace(/[\u{1F3F4}\u{E0020}-\u{E007F}]/gu, '')
    .replace(/[\u2600-\u27BF\uFE0F]/gu, '')
    .replace(/^[🌐☘️🏴]+\s*/gu, '')
    .trim();
  return cleaned || raw.trim();
}

export const WORLD_COUNTRIES: string[] = [
  'Indonesia',
  ...[
    'Afrika Selatan',
    'Albania',
    'Aljazair',
    'Amerika Serikat',
    'Angola',
    'Arab Saudi',
    'Argentina',
    'Australia',
    'Austria',
    'Bahrain',
    'Bangladesh',
    'Belanda',
    'Belgia',
    'Bolivia',
    'Bosnia dan Herzegovina',
    'Brasil',
    'Brunei Darussalam',
    'Bulgaria',
    'Burkina Faso',
    'Ceko',
    'Chili',
    'China',
    'Denmark',
    'DR Kongo',
    'Ekuador',
    'El Salvador',
    'Estonia',
    'Filipina',
    'Finlandia',
    'Georgia',
    'Ghana',
    'Guatemala',
    'Guinea',
    'Haiti',
    'Honduras',
    'Hungaria',
    'India',
    'Inggris',
    'Irak',
    'Iran',
    'Irlandia',
    'Irlandia Utara',
    'Islandia',
    'Italia',
    'Jamaika',
    'Jepang',
    'Jerman',
    'Kamboja',
    'Kamerun',
    'Kanada',
    'Kenya',
    'Kolombia',
    'Korea Selatan',
    'Korea Utara',
    'Kosta Rika',
    'Kroasia',
    'Kuba',
    'Kuwait',
    'Laos',
    'Latvia',
    'Lituania',
    'Luksemburg',
    'Makedonia Utara',
    'Malaysia',
    'Mali',
    'Malta',
    'Maroko',
    'Meksiko',
    'Mesir',
    'Montenegro',
    'Myanmar',
    'Nigeria',
    'Norwegia',
    'Oman',
    'Pakistan',
    'Panama',
    'Pantai Gading',
    'Paraguay',
    'Peru',
    'Polandia',
    'Portugal',
    'Prancis',
    'Qatar',
    'Rumania',
    'Rusia',
    'Selandia Baru',
    'Senegal',
    'Serbia',
    'Singapura',
    'Siprus',
    'Skotlandia',
    'Slovakia',
    'Slovenia',
    'Spanyol',
    'Swedia',
    'Swiss',
    'Tanzania',
    'Thailand',
    'Timor-Leste',
    'Tunisia',
    'Turki',
    'Ukraina',
    'Uni Emirat Arab',
    'Uruguay',
    'Uzbekistan',
    'Venezuela',
    'Vietnam',
    'Wales',
    'Yordania',
    'Yunani',
    'Zambia',
    'Zimbabwe',
  ].sort((a, b) => a.localeCompare(b, 'id')),
];

interface FlagIconProps {
  country: string;
  size?: number;
  className?: string;
}

export const FlagIcon: React.FC<FlagIconProps> = ({
  country,
  size = 18,
  className = '',
}) => {
  const name = extractCountryName(country).toLowerCase();
  const h = Math.round((size * 2) / 3);

  const renderFlagGraphic = () => {
    switch (name) {
      case 'indonesia':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#dc2626" />
            <rect width="24" height="8" y="8" fill="#ffffff" />
          </>
        );
      case 'spanyol':
        return (
          <>
            <rect width="24" height="16" fill="#dc2626" />
            <rect width="24" height="8" y="4" fill="#facc15" />
            <rect width="3" height="4" x="6" y="6" fill="#b91c1c" rx="0.5" />
          </>
        );
      case 'inggris':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="3.2" y="6.4" fill="#dc2626" />
            <rect width="3.2" height="16" x="10.4" fill="#dc2626" />
          </>
        );
      case 'skotlandia':
        return (
          <>
            <rect width="24" height="16" fill="#005eb8" />
            <line x1="0" y1="0" x2="24" y2="16" stroke="#ffffff" strokeWidth="3" />
            <line x1="24" y1="0" x2="0" y2="16" stroke="#ffffff" strokeWidth="3" />
          </>
        );
      case 'irlandia utara':
      case 'irlandia':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#16a34a" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#f97316" />
          </>
        );
      case 'jerman':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#111827" />
            <rect width="24" height="5.4" y="5.3" fill="#dc2626" />
            <rect width="24" height="5.4" y="10.6" fill="#facc15" />
          </>
        );
      case 'italia':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#16a34a" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#dc2626" />
          </>
        );
      case 'prancis':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#1d4ed8" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#dc2626" />
          </>
        );
      case 'belanda':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#dc2626" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#1d4ed8" />
          </>
        );
      case 'belgia':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#111827" />
            <rect width="8" height="16" x="8" fill="#facc15" />
            <rect width="8" height="16" x="16" fill="#dc2626" />
          </>
        );
      case 'portugal':
        return (
          <>
            <rect width="9" height="16" x="0" fill="#15803d" />
            <rect width="15" height="16" x="9" fill="#dc2626" />
            <circle cx="9" cy="8" r="3" fill="#facc15" />
          </>
        );
      case 'brasil':
        return (
          <>
            <rect width="24" height="16" fill="#16a34a" />
            <polygon points="12,2 21,8 12,14 3,8" fill="#facc15" />
            <circle cx="12" cy="8" r="3.2" fill="#1d4ed8" />
          </>
        );
      case 'argentina':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#38bdf8" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#38bdf8" />
            <circle cx="12" cy="8" r="2" fill="#f59e0b" />
          </>
        );
      case 'uruguay':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="2.4" y="3" fill="#2563eb" />
            <rect width="24" height="2.4" y="8" fill="#2563eb" />
            <rect width="24" height="2.4" y="13" fill="#2563eb" />
            <rect width="9" height="8" fill="#ffffff" />
            <circle cx="4.5" cy="4" r="2.2" fill="#f59e0b" />
          </>
        );
      case 'kolombia':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#facc15" />
            <rect width="24" height="4" y="8" fill="#1d4ed8" />
            <rect width="24" height="4" y="12" fill="#dc2626" />
          </>
        );
      case 'ekuador':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#facc15" />
            <rect width="24" height="4" y="8" fill="#1d4ed8" />
            <rect width="24" height="4" y="12" fill="#dc2626" />
            <circle cx="12" cy="8" r="1.8" fill="#78350f" />
          </>
        );
      case 'venezuela':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#facc15" />
            <rect width="24" height="5.4" y="5.3" fill="#1d4ed8" />
            <rect width="24" height="5.4" y="10.6" fill="#dc2626" />
            <circle cx="12" cy="8" r="1.2" fill="#ffffff" />
          </>
        );
      case 'jepang':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <circle cx="12" cy="8" r="4.5" fill="#dc2626" />
          </>
        );
      case 'korea selatan':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <path d="M12 4.2 A3.8 3.8 0 0 1 12 11.8 Z" fill="#dc2626" />
            <path d="M12 4.2 A3.8 3.8 0 0 0 12 11.8 Z" fill="#1d4ed8" />
            <rect x="3" y="3" width="3" height="1" fill="#111827" />
            <rect x="18" y="12" width="3" height="1" fill="#111827" />
          </>
        );
      case 'thailand':
        return (
          <>
            <rect width="24" height="2.6" y="0" fill="#dc2626" />
            <rect width="24" height="2.6" y="2.6" fill="#ffffff" />
            <rect width="24" height="5.6" y="5.2" fill="#1e3a8a" />
            <rect width="24" height="2.6" y="10.8" fill="#ffffff" />
            <rect width="24" height="2.6" y="13.4" fill="#dc2626" />
          </>
        );
      case 'arab saudi':
        return (
          <>
            <rect width="24" height="16" fill="#15803d" />
            <rect x="6" y="6" width="12" height="1.8" fill="#ffffff" rx="0.9" />
            <rect x="7" y="10" width="10" height="1.2" fill="#ffffff" rx="0.6" />
          </>
        );
      case 'amerika serikat':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="2.5" y="0" fill="#dc2626" />
            <rect width="24" height="2.5" y="4.5" fill="#dc2626" />
            <rect width="24" height="2.5" y="9" fill="#dc2626" />
            <rect width="24" height="2.5" y="13.5" fill="#dc2626" />
            <rect width="10.5" height="8.5" fill="#1e3a8a" />
            <circle cx="3.5" cy="3" r="0.8" fill="#ffffff" />
            <circle cx="7" cy="3" r="0.8" fill="#ffffff" />
            <circle cx="5.2" cy="5.5" r="0.8" fill="#ffffff" />
          </>
        );
      case 'kanada':
        return (
          <>
            <rect width="6" height="16" x="0" fill="#dc2626" />
            <rect width="12" height="16" x="6" fill="#ffffff" />
            <rect width="6" height="16" x="18" fill="#dc2626" />
            <polygon points="12,4 14,9 11,9 11,12 13,12 12,12 10,9" fill="#dc2626" />
            <circle cx="12" cy="8" r="2.2" fill="#dc2626" />
          </>
        );
      case 'meksiko':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#15803d" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#dc2626" />
            <circle cx="12" cy="8" r="1.8" fill="#92400e" />
          </>
        );
      case 'kroasia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#dc2626" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#1d4ed8" />
            <rect x="9.5" y="5.5" width="5" height="5" fill="#dc2626" stroke="#ffffff" strokeWidth="0.7" />
          </>
        );
      case 'norwegia':
        return (
          <>
            <rect width="24" height="16" fill="#dc2626" />
            <rect width="4.4" height="16" x="6.5" fill="#ffffff" />
            <rect width="24" height="4.4" y="5.8" fill="#ffffff" />
            <rect width="2.4" height="16" x="7.5" fill="#1e3a8a" />
            <rect width="24" height="2.4" y="6.8" fill="#1e3a8a" />
          </>
        );
      case 'swedia':
        return (
          <>
            <rect width="24" height="16" fill="#006aa7" />
            <rect width="3.5" height="16" x="7" fill="#fecc02" />
            <rect width="24" height="3.5" y="6.2" fill="#fecc02" />
          </>
        );
      case 'swiss':
        return (
          <>
            <rect width="24" height="16" fill="#dc2626" />
            <rect width="3.5" height="9" x="10.25" y="3.5" fill="#ffffff" />
            <rect width="9" height="3.5" x="7.5" y="6.25" fill="#ffffff" />
          </>
        );
      case 'maroko':
        return (
          <>
            <rect width="24" height="16" fill="#c1272d" />
            <polygon points="12,4 13.8,10.5 8.5,6.8 15.5,6.8 10.2,10.5" fill="none" stroke="#15803d" strokeWidth="1.4" />
          </>
        );
      case 'mesir':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#dc2626" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#111827" />
            <circle cx="12" cy="8" r="1.4" fill="#d97706" />
          </>
        );
      case 'turki':
        return (
          <>
            <rect width="24" height="16" fill="#dc2626" />
            <circle cx="10.5" cy="8" r="3.6" fill="#ffffff" />
            <circle cx="11.7" cy="8" r="2.9" fill="#dc2626" />
            <circle cx="15.5" cy="8" r="1.2" fill="#ffffff" />
          </>
        );
      case 'polandia':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#ffffff" />
            <rect width="24" height="8" y="8" fill="#dc2626" />
          </>
        );
      case 'ukraina':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#0057b7" />
            <rect width="24" height="8" y="8" fill="#ffd700" />
          </>
        );
      case 'georgia':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="3.5" height="16" x="10.25" fill="#dc2626" />
            <rect width="24" height="3.5" y="6.25" fill="#dc2626" />
            <rect x="4" y="2" width="2" height="2" fill="#dc2626" />
            <rect x="18" y="2" width="2" height="2" fill="#dc2626" />
          </>
        );
      case 'slovenia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ffffff" />
            <rect width="24" height="5.4" y="5.3" fill="#1d4ed8" />
            <rect width="24" height="5.4" y="10.6" fill="#dc2626" />
            <rect x="4.5" y="3.5" width="3" height="3.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="0.6" />
          </>
        );
      case 'senegal':
      case 'ghana':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#15803d" />
            <rect width="8" height="16" x="8" fill="#facc15" />
            <rect width="8" height="16" x="16" fill="#dc2626" />
            <circle cx="12" cy="8" r="1.8" fill={name === 'senegal' ? '#15803d' : '#111827'} />
          </>
        );
      case 'serbia':
      case 'rusia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill={name === 'serbia' ? '#dc2626' : '#ffffff'} />
            <rect width="24" height="5.4" y="5.3" fill="#1d4ed8" />
            <rect width="24" height="5.4" y="10.6" fill={name === 'serbia' ? '#ffffff' : '#dc2626'} />
          </>
        );
      case 'ceko':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#ffffff" />
            <rect width="24" height="8" y="8" fill="#dc2626" />
            <polygon points="0,0 11,8 0,16" fill="#1d4ed8" />
          </>
        );
      case 'hungaria':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#dc2626" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#15803d" />
          </>
        );
      case 'austria':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#dc2626" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#dc2626" />
          </>
        );
      case 'filipina':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#1d4ed8" />
            <rect width="24" height="8" y="8" fill="#dc2626" />
            <polygon points="0,0 10,8 0,16" fill="#ffffff" />
            <circle cx="3.8" cy="8" r="1.8" fill="#facc15" />
          </>
        );
      case 'yunani':
        return (
          <>
            <rect width="24" height="16" fill="#0d5eaf" />
            <rect width="24" height="2.6" y="3" fill="#ffffff" />
            <rect width="24" height="2.6" y="8.2" fill="#ffffff" />
            <rect width="24" height="2.6" y="13.4" fill="#ffffff" />
            <rect width="9" height="8.5" fill="#0d5eaf" />
            <rect width="9" height="2" y="3.2" fill="#ffffff" />
            <rect width="2" height="8.5" x="3.5" fill="#ffffff" />
          </>
        );
      case 'iran':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#16a34a" />
            <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#dc2626" />
            <circle cx="12" cy="8" r="1.5" fill="#dc2626" />
          </>
        );
      case 'albania':
        return (
          <>
            <rect width="24" height="16" fill="#dc2626" />
            <circle cx="12" cy="8" r="3" fill="#111827" />
          </>
        );
      case 'haiti':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#1d4ed8" />
            <rect width="24" height="8" y="8" fill="#dc2626" />
            <rect x="9" y="5.5" width="6" height="5" fill="#ffffff" />
          </>
        );
      case 'denmark':
        return (
          <>
            <rect width="24" height="16" fill="#c8102e" />
            <rect width="3" height="16" x="7" fill="#ffffff" />
            <rect width="24" height="3" y="6.5" fill="#ffffff" />
          </>
        );
      case 'malaysia':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="2" y="0" fill="#dc2626" />
            <rect width="24" height="2" y="4" fill="#dc2626" />
            <rect width="24" height="2" y="8" fill="#dc2626" />
            <rect width="24" height="2" y="12" fill="#dc2626" />
            <rect width="12" height="8" fill="#1e3a8a" />
            <circle cx="5.2" cy="4" r="2.4" fill="#facc15" />
            <circle cx="6" cy="4" r="2" fill="#1e3a8a" />
            <circle cx="8.4" cy="4" r="1.2" fill="#facc15" />
          </>
        );
      case 'singapura':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#dc2626" />
            <rect width="24" height="8" y="8" fill="#ffffff" />
            <circle cx="5.5" cy="4" r="2.4" fill="#ffffff" />
            <circle cx="6.5" cy="4" r="2" fill="#dc2626" />
          </>
        );
      case 'vietnam':
        return (
          <>
            <rect width="24" height="16" fill="#da251d" />
            <polygon points="12,3.5 13.4,7.5 17.6,7.5 14.2,9.9 15.5,13.8 12,11.4 8.5,13.8 9.8,9.9 6.4,7.5 10.6,7.5" fill="#ffff00" />
          </>
        );
      case 'brunei darussalam':
        return (
          <>
            <rect width="24" height="16" fill="#f7e017" />
            <polygon points="0,3 24,10 24,12.5 0,5.5" fill="#ffffff" />
            <polygon points="0,5.5 24,12.5 24,15 0,8" fill="#111827" />
            <circle cx="12" cy="8" r="2.4" fill="#cf1126" />
          </>
        );
      case 'kamboja':
        return (
          <>
            <rect width="24" height="4" y="0" fill="#032ea1" />
            <rect width="24" height="8" y="4" fill="#e00025" />
            <rect width="24" height="4" y="12" fill="#032ea1" />
            <rect x="8" y="6.5" width="8" height="3.5" fill="#ffffff" />
            <rect x="10.8" y="4.8" width="2.4" height="2" fill="#ffffff" />
          </>
        );
      case 'laos':
        return (
          <>
            <rect width="24" height="4" y="0" fill="#ce1126" />
            <rect width="24" height="8" y="4" fill="#002868" />
            <rect width="24" height="4" y="12" fill="#ce1126" />
            <circle cx="12" cy="8" r="3" fill="#ffffff" />
          </>
        );
      case 'myanmar':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#fecb00" />
            <rect width="24" height="5.3" y="5.3" fill="#34b233" />
            <rect width="24" height="5.4" y="10.6" fill="#ea2839" />
            <polygon points="12,3.2 13.5,7.4 17.8,7.4 14.3,9.9 15.6,14 12,11.4 8.4,14 9.7,9.9 6.2,7.4 10.5,7.4" fill="#ffffff" />
          </>
        );
      case 'timor-leste':
        return (
          <>
            <rect width="24" height="16" fill="#dc241f" />
            <polygon points="0,0 13,8 0,16" fill="#ffc726" />
            <polygon points="0,0 8.5,8 0,16" fill="#111827" />
            <circle cx="3.2" cy="8" r="1.5" fill="#ffffff" />
          </>
        );
      case 'australia':
      case 'selandia baru':
        return (
          <>
            <rect width="24" height="16" fill="#00008b" />
            <rect width="10" height="7" fill="#00247d" />
            <line x1="0" y1="0" x2="10" y2="7" stroke="#ffffff" strokeWidth="1.4" />
            <line x1="10" y1="0" x2="0" y2="7" stroke="#ffffff" strokeWidth="1.4" />
            <rect width="10" height="1.6" y="2.7" fill="#dc2626" />
            <rect width="1.6" height="7" x="4.2" fill="#dc2626" />
            <circle cx="17.5" cy="4.2" r="1" fill={name === 'australia' ? '#ffffff' : '#dc2626'} />
            <circle cx="20" cy="8" r="1" fill={name === 'australia' ? '#ffffff' : '#dc2626'} />
            <circle cx="17.5" cy="12" r="1" fill={name === 'australia' ? '#ffffff' : '#dc2626'} />
            <circle cx="15" cy="8.5" r="0.9" fill={name === 'australia' ? '#ffffff' : '#dc2626'} />
          </>
        );
      case 'china':
        return (
          <>
            <rect width="24" height="16" fill="#de2910" />
            <polygon points="5,2.5 5.8,5 8.4,5 6.3,6.5 7.1,9 5,7.4 2.9,9 3.7,6.5 1.6,5 4.2,5" fill="#ffde00" />
            <circle cx="10" cy="2.8" r="0.8" fill="#ffde00" />
            <circle cx="11.2" cy="4.6" r="0.8" fill="#ffde00" />
            <circle cx="11" cy="6.8" r="0.8" fill="#ffde00" />
            <circle cx="9.6" cy="8.4" r="0.8" fill="#ffde00" />
          </>
        );
      case 'india':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ff9933" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#138808" />
            <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.8" />
          </>
        );
      case 'irak':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ce1126" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#111827" />
            <rect x="8.5" y="7.1" width="7" height="1.8" fill="#007a3d" rx="0.5" />
          </>
        );
      case 'qatar':
        return (
          <>
            <rect width="24" height="16" fill="#8d1b3d" />
            <polygon points="0,0 7,0 9.5,1.6 7,3.2 9.5,4.8 7,6.4 9.5,8 7,9.6 9.5,11.2 7,12.8 9.5,14.4 7,16 0,16" fill="#ffffff" />
          </>
        );
      case 'uni emirat arab':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#00732f" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#111827" />
            <rect width="6.5" height="16" fill="#ff0000" />
          </>
        );
      case 'uzbekistan':
        return (
          <>
            <rect width="24" height="5" y="0" fill="#0099b5" />
            <rect width="24" height="0.8" y="5" fill="#ce1126" />
            <rect width="24" height="4.4" y="5.8" fill="#ffffff" />
            <rect width="24" height="0.8" y="10.2" fill="#ce1126" />
            <rect width="24" height="5" y="11" fill="#1eb53a" />
            <circle cx="4" cy="2.6" r="1.4" fill="#ffffff" />
            <circle cx="4.6" cy="2.6" r="1.2" fill="#0099b5" />
          </>
        );
      case 'yordania':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#111827" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#007a3d" />
            <polygon points="0,0 11,8 0,16" fill="#ce1126" />
            <circle cx="3.8" cy="8" r="1.2" fill="#ffffff" />
          </>
        );
      case 'bahrain':
        return (
          <>
            <rect width="24" height="16" fill="#ce1126" />
            <polygon points="0,0 7,0 10,2 7,4 10,6 7,8 10,10 7,12 10,14 7,16 0,16" fill="#ffffff" />
          </>
        );
      case 'oman':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ffffff" />
            <rect width="24" height="5.3" y="5.3" fill="#db161b" />
            <rect width="24" height="5.4" y="10.6" fill="#008000" />
            <rect width="7" height="16" fill="#db161b" />
            <circle cx="3.5" cy="3.5" r="1.4" fill="#ffffff" />
          </>
        );
      case 'kuwait':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#007a3d" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#ce1126" />
            <polygon points="0,0 7,5.3 7,10.7 0,16" fill="#111827" />
          </>
        );
      case 'korea utara':
        return (
          <>
            <rect width="24" height="3" y="0" fill="#024fa2" />
            <rect width="24" height="10" y="3" fill="#ed1c27" stroke="#ffffff" strokeWidth="1" />
            <rect width="24" height="3" y="13" fill="#024fa2" />
            <circle cx="8.5" cy="8" r="2.8" fill="#ffffff" />
            <circle cx="8.5" cy="8" r="1.5" fill="#ed1c27" />
          </>
        );
      case 'pakistan':
        return (
          <>
            <rect width="6" height="16" fill="#ffffff" />
            <rect width="18" height="16" x="6" fill="#01411c" />
            <circle cx="15" cy="8" r="3.4" fill="#ffffff" />
            <circle cx="16.2" cy="7.2" r="2.9" fill="#01411c" />
          </>
        );
      case 'bangladesh':
        return (
          <>
            <rect width="24" height="16" fill="#006a4e" />
            <circle cx="10.8" cy="8" r="4.2" fill="#f42a41" />
          </>
        );
      case 'wales':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#ffffff" />
            <rect width="24" height="8" y="8" fill="#00ab39" />
            <ellipse cx="12" cy="8.2" rx="5.2" ry="3.2" fill="#d30731" />
          </>
        );
      case 'slovakia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ffffff" />
            <rect width="24" height="5.3" y="5.3" fill="#0b4ea2" />
            <rect width="24" height="5.4" y="10.6" fill="#ee1c25" />
            <rect x="4.5" y="4.5" width="4" height="5.5" fill="#ee1c25" stroke="#ffffff" strokeWidth="0.7" rx="1" />
          </>
        );
      case 'rumania':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#002b7f" />
            <rect width="8" height="16" x="8" fill="#fcd116" />
            <rect width="8" height="16" x="16" fill="#ce1126" />
          </>
        );
      case 'bulgaria':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ffffff" />
            <rect width="24" height="5.3" y="5.3" fill="#00966e" />
            <rect width="24" height="5.4" y="10.6" fill="#d62612" />
          </>
        );
      case 'bosnia dan herzegovina':
        return (
          <>
            <rect width="24" height="16" fill="#002395" />
            <polygon points="7,0 20,0 20,16" fill="#fecb00" />
            <line x1="6.5" y1="1.5" x2="17" y2="14.5" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="1.5 2" />
          </>
        );
      case 'finlandia':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="3.6" height="16" x="7" fill="#003580" />
            <rect width="24" height="3.6" y="6.2" fill="#003580" />
          </>
        );
      case 'islandia':
        return (
          <>
            <rect width="24" height="16" fill="#02529c" />
            <rect width="4.4" height="16" x="6.5" fill="#ffffff" />
            <rect width="24" height="4.4" y="5.8" fill="#ffffff" />
            <rect width="2.4" height="16" x="7.5" fill="#dc1e35" />
            <rect width="24" height="2.4" y="6.8" fill="#dc1e35" />
          </>
        );
      case 'montenegro':
        return (
          <>
            <rect width="24" height="16" fill="#c40308" stroke="#d4af37" strokeWidth="2" />
            <circle cx="12" cy="8" r="2.8" fill="#d4af37" />
          </>
        );
      case 'makedonia utara':
        return (
          <>
            <rect width="24" height="16" fill="#d20000" />
            <line x1="0" y1="0" x2="24" y2="16" stroke="#ffe600" strokeWidth="2" />
            <line x1="24" y1="0" x2="0" y2="16" stroke="#ffe600" strokeWidth="2" />
            <line x1="12" y1="0" x2="12" y2="16" stroke="#ffe600" strokeWidth="1.6" />
            <line x1="0" y1="8" x2="24" y2="8" stroke="#ffe600" strokeWidth="1.6" />
            <circle cx="12" cy="8" r="2.8" fill="#ffe600" stroke="#d20000" strokeWidth="0.9" />
          </>
        );
      case 'luksemburg':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#ed2939" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#00a1de" />
          </>
        );
      case 'siprus':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <ellipse cx="12" cy="7.5" rx="4.5" ry="2.2" fill="#d57800" />
            <rect x="8.5" y="11" width="7" height="1.2" fill="#4e5b31" rx="0.6" />
          </>
        );
      case 'malta':
        return (
          <>
            <rect width="12" height="16" x="0" fill="#ffffff" />
            <rect width="12" height="16" x="12" fill="#cf142b" />
            <rect x="2.2" y="2" width="2.4" height="2.4" fill="#cbd5e1" />
          </>
        );
      case 'estonia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#0072ce" />
            <rect width="24" height="5.3" y="5.3" fill="#111827" />
            <rect width="24" height="5.4" y="10.6" fill="#ffffff" />
          </>
        );
      case 'latvia':
        return (
          <>
            <rect width="24" height="6.2" y="0" fill="#9e3039" />
            <rect width="24" height="3.6" y="6.2" fill="#ffffff" />
            <rect width="24" height="6.2" y="9.8" fill="#9e3039" />
          </>
        );
      case 'lituania':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#fdb913" />
            <rect width="24" height="5.3" y="5.3" fill="#006a44" />
            <rect width="24" height="5.4" y="10.6" fill="#c1272d" />
          </>
        );
      case 'chili':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#ffffff" />
            <rect width="24" height="8" y="8" fill="#d52b1e" />
            <rect width="8" height="8" fill="#0039a6" />
            <circle cx="4" cy="4" r="1.5" fill="#ffffff" />
          </>
        );
      case 'paraguay':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#d52b1e" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#0038a8" />
            <circle cx="12" cy="8" r="1.6" fill="#facc15" />
          </>
        );
      case 'peru':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#d91023" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#d91023" />
          </>
        );
      case 'bolivia':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#d52b1e" />
            <rect width="24" height="5.3" y="5.3" fill="#f9e300" />
            <rect width="24" height="5.4" y="10.6" fill="#007934" />
          </>
        );
      case 'kosta rika':
        return (
          <>
            <rect width="24" height="2.7" y="0" fill="#002b7f" />
            <rect width="24" height="2.6" y="2.7" fill="#ffffff" />
            <rect width="24" height="5.4" y="5.3" fill="#ce1126" />
            <rect width="24" height="2.6" y="10.7" fill="#ffffff" />
            <rect width="24" height="2.7" y="13.3" fill="#002b7f" />
          </>
        );
      case 'panama':
        return (
          <>
            <rect width="12" height="8" x="0" y="0" fill="#ffffff" />
            <rect width="12" height="8" x="12" y="0" fill="#da121a" />
            <rect width="12" height="8" x="0" y="8" fill="#072357" />
            <rect width="12" height="8" x="12" y="8" fill="#ffffff" />
            <circle cx="6" cy="4" r="1.5" fill="#072357" />
            <circle cx="18" cy="12" r="1.5" fill="#da121a" />
          </>
        );
      case 'jamaika':
        return (
          <>
            <rect width="24" height="16" fill="#009b3a" />
            <polygon points="0,0 12,8 0,16" fill="#111827" />
            <polygon points="24,0 12,8 24,16" fill="#111827" />
            <line x1="0" y1="0" x2="24" y2="16" stroke="#fed100" strokeWidth="2.8" />
            <line x1="24" y1="0" x2="0" y2="16" stroke="#fed100" strokeWidth="2.8" />
          </>
        );
      case 'honduras':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#0073cf" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#0073cf" />
            <circle cx="12" cy="8" r="1" fill="#0073cf" />
            <circle cx="9.6" cy="7.2" r="0.8" fill="#0073cf" />
            <circle cx="14.4" cy="7.2" r="0.8" fill="#0073cf" />
          </>
        );
      case 'el salvador':
        return (
          <>
            <rect width="24" height="5.4" y="0" fill="#0f47af" />
            <rect width="24" height="5.3" y="5.3" fill="#ffffff" />
            <rect width="24" height="5.4" y="10.6" fill="#0f47af" />
            <circle cx="12" cy="8" r="1.5" fill="#facc15" />
          </>
        );
      case 'guatemala':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#4997d0" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#4997d0" />
            <circle cx="12" cy="8" r="1.6" fill="#15803d" />
          </>
        );
      case 'kuba':
        return (
          <>
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="3.2" y="0" fill="#002a8f" />
            <rect width="24" height="3.2" y="6.4" fill="#002a8f" />
            <rect width="24" height="3.2" y="12.8" fill="#002a8f" />
            <polygon points="0,0 11,8 0,16" fill="#cf142b" />
            <circle cx="3.8" cy="8" r="1.4" fill="#ffffff" />
          </>
        );
      case 'nigeria':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#008751" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#008751" />
          </>
        );
      case 'pantai gading':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#f77f00" />
            <rect width="8" height="16" x="8" fill="#ffffff" />
            <rect width="8" height="16" x="16" fill="#009e60" />
          </>
        );
      case 'kamerun':
        return (
          <>
            <rect width="8" height="16" x="0" fill="#007a5e" />
            <rect width="8" height="16" x="8" fill="#ce1126" />
            <rect width="8" height="16" x="16" fill="#fcd116" />
            <circle cx="12" cy="8" r="1.6" fill="#fcd116" />
          </>
        );
      case 'aljazair':
        return (
          <>
            <rect width="12" height="16" x="0" fill="#006233" />
            <rect width="12" height="16" x="12" fill="#ffffff" />
            <circle cx="12" cy="8" r="3.4" fill="#d21034" />
            <circle cx="13" cy="8" r="2.7" fill="#ffffff" />
            <circle cx="13.8" cy="8" r="1.2" fill="#d21034" />
          </>
        );
      case 'tunisia':
        return (
          <>
            <rect width="24" height="16" fill="#e70013" />
            <circle cx="12" cy="8" r="4" fill="#ffffff" />
            <circle cx="12" cy="8" r="2.7" fill="#e70013" />
            <circle cx="12.9" cy="8" r="2.1" fill="#ffffff" />
          </>
        );
      case 'afrika selatan':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#e03c31" />
            <rect width="24" height="8" y="8" fill="#001489" />
            <polygon points="0,0 12,8 0,16" fill="#111827" stroke="#ffb81c" strokeWidth="1.5" />
            <path d="M0,0 L10,8 L0,16 M10,8 L24,8" stroke="#007749" strokeWidth="3" fill="none" />
          </>
        );
      case 'mali':
      case 'guinea':
        return (
          <>
            <rect width="8" height="16" x="0" fill={name === 'mali' ? '#14b53a' : '#ce1126'} />
            <rect width="8" height="16" x="8" fill="#fcd116" />
            <rect width="8" height="16" x="16" fill={name === 'mali' ? '#ce1126' : '#009460'} />
          </>
        );
      case 'burkina faso':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#ef2b2d" />
            <rect width="24" height="8" y="8" fill="#009e49" />
            <circle cx="12" cy="8" r="1.8" fill="#fcd116" />
          </>
        );
      case 'dr kongo':
        return (
          <>
            <rect width="24" height="16" fill="#007fff" />
            <line x1="0" y1="16" x2="24" y2="0" stroke="#f7d618" strokeWidth="4.4" />
            <line x1="0" y1="16" x2="24" y2="0" stroke="#ce1021" strokeWidth="2.8" />
            <circle cx="4.5" cy="4.2" r="1.6" fill="#f7d618" />
          </>
        );
      case 'angola':
        return (
          <>
            <rect width="24" height="8" y="0" fill="#cc092f" />
            <rect width="24" height="8" y="8" fill="#111827" />
            <circle cx="12" cy="8" r="2.6" fill="none" stroke="#ffcb00" strokeWidth="1.2" />
          </>
        );
      case 'zambia':
        return (
          <>
            <rect width="24" height="16" fill="#198a00" />
            <rect x="16" y="8" width="2.6" height="8" fill="#de2010" />
            <rect x="18.6" y="8" width="2.6" height="8" fill="#111827" />
            <rect x="21.2" y="8" width="2.8" height="8" fill="#ef7d00" />
          </>
        );
      case 'zimbabwe':
        return (
          <>
            <rect width="24" height="2.6" y="0" fill="#319208" />
            <rect width="24" height="2.6" y="2.6" fill="#ffd200" />
            <rect width="24" height="2.8" y="5.2" fill="#de2010" />
            <rect width="24" height="2.8" y="8" fill="#111827" />
            <rect width="24" height="2.6" y="10.8" fill="#de2010" />
            <rect width="24" height="2.6" y="13.4" fill="#319208" />
            <polygon points="0,0 10,8 0,16" fill="#ffffff" stroke="#111827" strokeWidth="1" />
          </>
        );
      case 'kenya':
        return (
          <>
            <rect width="24" height="4.8" y="0" fill="#111827" />
            <rect width="24" height="1.2" y="4.8" fill="#ffffff" />
            <rect width="24" height="4" y="6" fill="#bb0000" />
            <rect width="24" height="1.2" y="10" fill="#ffffff" />
            <rect width="24" height="4.8" y="11.2" fill="#006600" />
            <ellipse cx="12" cy="8" rx="1.8" ry="3.2" fill="#bb0000" stroke="#ffffff" strokeWidth="0.6" />
          </>
        );
      case 'tanzania':
        return (
          <>
            <rect width="24" height="16" fill="#1eb53a" />
            <polygon points="0,16 24,0 24,16" fill="#00a3dd" />
            <line x1="0" y1="16" x2="24" y2="0" stroke="#fcd116" strokeWidth="4.6" />
            <line x1="0" y1="16" x2="24" y2="0" stroke="#111827" strokeWidth="2.8" />
          </>
        );
      default: {
        const hash = Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0);
        const colors = ['#10b981', '#0ea5e9', '#f59e0b', '#ef4444', '#8b5cf6'];
        const c1 = colors[hash % colors.length];
        const c2 = colors[(hash + 2) % colors.length];
        return (
          <>
            <rect width="24" height="8" y="0" fill={c1} />
            <rect width="24" height="8" y="8" fill={c2} />
          </>
        );
      }
    }
  };

  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 24 16"
      className={`inline-block shrink-0 rounded-[3px] border border-slate-700/80 shadow-xs ${className}`}
      aria-label={`Bendera ${extractCountryName(country)}`}
    >
      {renderFlagGraphic()}
    </svg>
  );
};

export const CountryBadge: React.FC<{
  nationality: string;
  secondaryNationality?: string;
  size?: number;
  className?: string;
}> = ({ nationality, secondaryNationality, size = 16, className = '' }) => {
  const label = extractCountryName(nationality);
  const secondLabel = secondaryNationality ? extractCountryName(secondaryNationality) : null;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <FlagIcon country={label} size={size} />
      {secondLabel && secondLabel.toLowerCase() !== label.toLowerCase() && (
        <FlagIcon country={secondLabel} size={size} />
      )}
      <span>
        {label}
        {secondLabel && secondLabel.toLowerCase() !== label.toLowerCase() ? ` / ${secondLabel}` : ''}
      </span>
    </span>
  );
};
