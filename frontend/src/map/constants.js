export const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || '';

export const initialCenter = [139.6917, 35.6895];

export const emotionColorMap = {
  楽しい: '#facc15',
  喜び: '#22c55e',
  '不安・心配': '#a855f7',
  '怖い・恐怖': '#ef4444',
  '悲しい・寂しい': '#3b82f6',
};

export const emotionOptions = [
  { label: '楽しい', value: 'happy', color: emotionColorMap['楽しい'] },
  { label: '喜び', value: 'joy', color: emotionColorMap['喜び'] },
  { label: '不安・心配', value: 'worry', color: emotionColorMap['不安・心配'] },
  { label: '怖い・恐怖', value: 'fear', color: emotionColorMap['怖い・恐怖'] },
  { label: '悲しい・寂しい', value: 'sad', color: emotionColorMap['悲しい・寂しい'] },
];

export const areaEmotionOptions = [
  { label: '安心', value: 'safe', color: '#1dc9a8' },
  { label: '楽しい', value: 'happy', color: '#f4c95d' },
  { label: '不安', value: 'worry', color: '#9f7aea' },
  { label: '悲しい', value: 'sad', color: '#60a5fa' },
  { label: '怒り', value: 'angry', color: '#fb7185' },
];

export const emotionPinAssetMap = {
  楽しい: '/images/emotions/happy_yellow.png',
  喜び: '/images/emotions/joy_green.png',
  '怖い・恐怖': '/images/emotions/anger_red.png',
  '不安・心配': '/images/emotions/fear_purple.png',
  '悲しい・寂しい': '/images/emotions/sad_blue.png',
  other_plusN: '/images/emotions/other_plusN.png',
  default: '/images/emotions/other_plusN.png',
};

export const districtEmotionMap = {
  A区: { 安心: 41, 楽しい: 24, 不安: 12, 悲しい: 8, 怒り: 15 },
  B区: { 安心: 37, 楽しい: 26, 不安: 18, 悲しい: 10, 怒り: 9 },
  C区: { 安心: 31, 楽しい: 39, 不安: 14, 悲しい: 6, 怒り: 10 },
  D区: { 安心: 28, 楽しい: 21, 不安: 36, 悲しい: 9, 怒り: 6 },
  E区: { 安心: 22, 楽しい: 18, 不安: 42, 悲しい: 11, 怒り: 7 },
};

export const regionAnalysisCatalog = {
  東京都: {
    level: '県',
    children: [
      { area: 'A市', share: 31, count: 852 },
      { area: 'B市', share: 26, count: 801 },
      { area: 'C市', share: 23, count: 774 },
      { area: 'D市', share: 19, count: 632 },
      { area: 'E市', share: 17, count: 501 },
    ],
  },
  A市: {
    level: '市',
    children: [
      { area: 'A区', share: 41, count: 1284 },
      { area: 'B区', share: 37, count: 1105 },
      { area: 'C区', share: 31, count: 994 },
      { area: 'D区', share: 28, count: 880 },
      { area: 'E区', share: 22, count: 517 },
    ],
  },
  B市: {
    level: '市',
    children: [
      { area: 'A区', share: 35, count: 1200 },
      { area: 'B区', share: 29, count: 1015 },
      { area: 'C区', share: 25, count: 890 },
      { area: 'D区', share: 21, count: 710 },
      { area: 'E区', share: 18, count: 600 },
    ],
  },
  A区: {
    level: '区',
    children: [
      { area: 'A地点', share: 42, count: 410 },
      { area: 'B地点', share: 35, count: 380 },
      { area: 'C地点', share: 28, count: 340 },
      { area: 'D地点', share: 23, count: 300 },
      { area: 'E地点', share: 19, count: 260 },
    ],
  },
  B区: {
    level: '区',
    children: [
      { area: 'A地点', share: 38, count: 390 },
      { area: 'B地点', share: 32, count: 360 },
      { area: 'C地点', share: 27, count: 320 },
      { area: 'D地点', share: 22, count: 280 },
      { area: 'E地点', share: 18, count: 240 },
    ],
  },
};

export const scaleSteps = [
  { label: '5km', radius: 5000, zoom: 10.5 },
  { label: '1.5km', radius: 1500, zoom: 12.5 },
  { label: '100m', radius: 100, zoom: 15.5 },
  { label: '20m', radius: 20, zoom: 17.5 },
];

export const myPosts = [
  { id: 1, emotion: '不安', place: 'サンプル駅前広場', comment: '夜は帰り道が少し不安になる。', date: '2026/10/12 18:40', color: '#ef4444' },
  { id: 2, emotion: '安心', place: '川沿いの遊歩道', comment: '朝の散歩が気持ちよく、少し安心した。', date: '2026/10/11 07:55', color: '#22c55e' },
  { id: 3, emotion: '楽しい', place: '中央公園', comment: '子どもたちの笑い声が良い気分にさせる。', date: '2026/10/06 13:20', color: '#facc15' },
  { id: 4, emotion: '感動', place: '星屑デッキ', comment: '夕景がきれいで胸が熱くなった。', date: '2026/10/30 17:45', color: '#f97316' },
  { id: 5, emotion: '悲しい', place: '旧商店街', comment: '店が閉まっていて少し寂しさを感じた。', date: '2026/09/22 15:10', color: '#3b82f6' },
];
