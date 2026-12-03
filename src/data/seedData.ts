// CATATAN: Data psikolog, jadwal, mood, taman, jurnal, dan pesan sekarang disimpan
// di PostgreSQL (lihat server/src/db/). Isi file ini masih dipakai untuk konten
// statis UI (pilihan mood, topik perasaan, pertanyaan skrining, rumah sakit) dan
// sebagai fixture unit test di src/utils/logic.test.ts.
import type {
  Booking,
  FeelingTopic,
  GardenElement,
  HospitalItem,
  InboxConversation,
  JournalMessage,
  MoodCheckIn,
  MoodType,
  Psychologist,
  ScreeningQuestion,
  SehatJiwaState,
} from '../types/sehatjiwa';

export function formatIsoDateOffset(offsetDays: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const MOOD_OPTIONS: Array<{
  id: MoodType;
  label: string;
  shortDesc: string;
  tint: string;
  accent: string;
}> = [
  {
    id: 'tenang',
    label: 'Tenang',
    shortDesc: 'Hati terasa cukup lapang',
    tint: '#E3F0EC',
    accent: '#2E7D6E',
  },
  {
    id: 'biasa',
    label: 'Biasa saja',
    shortDesc: 'Hari berjalan normal',
    tint: '#E8F2F0',
    accent: '#4D9E8E',
  },
  {
    id: 'cemas',
    label: 'Cemas',
    shortDesc: 'Pikiran agak ramai & gelisah',
    tint: '#FDECE4',
    accent: '#D9825B',
  },
  {
    id: 'sedih',
    label: 'Sedih',
    shortDesc: 'Lagi terasa melankolis',
    tint: '#EFEAF8',
    accent: '#8B74BD',
  },
  {
    id: 'kewalahan',
    label: 'Kewalahan',
    shortDesc: 'Terlalu banyak tuntutan',
    tint: '#FCE9EE',
    accent: '#C4687E',
  },
];

export const FEELING_TOPICS: FeelingTopic[] = [
  {
    id: 'sulit-tidur',
    title: 'Sulit tidur karena kepikiran',
    shortTitle: 'Sulit tidur',
    description: 'Mata sudah ngantuk, tapi pikiran masih muter terus sampai larut.',
    pastelBg: '#EFEAF8',
    iconColor: '#6C56A3',
    iconName: 'moon',
    featuredOnHome: true,
  },
  {
    id: 'panik-presentasi',
    title: 'Panik sebelum presentasi',
    shortTitle: 'Panik presentasi',
    description: 'Jantung deg-degan, tangan dingin, dan takut blank di depan banyak orang.',
    pastelBg: '#FDECE4',
    iconColor: '#C26A43',
    iconName: 'mic',
    featuredOnHome: true,
  },
  {
    id: 'capek-kerja',
    title: 'Capek kerja terus',
    shortTitle: 'Capek kerja',
    description: 'Energi habis buat kerjaan atau tugas, rasanya nggak ada waktu buat diri sendiri.',
    pastelBg: '#E6F0FA',
    iconColor: '#3B72A6',
    iconName: 'coffee',
    featuredOnHome: true,
  },
  {
    id: 'takut-skripsi',
    title: 'Takut gagal skripsi',
    shortTitle: 'Takut skripsi',
    description: 'Minder lihat progres teman lain dan bingung mulai nulis dari mana.',
    pastelBg: '#FDF5DC',
    iconColor: '#A88022',
    iconName: 'book',
    featuredOnHome: true,
  },
  {
    id: 'canggung-sosial',
    title: 'Deg-degan ketemu orang',
    shortTitle: 'Canggung sosial',
    description: 'Khawatir dinilai negatif atau kehabisan bahan obrolan saat kumpul.',
    pastelBg: '#FCE9EE',
    iconColor: '#B5516B',
    iconName: 'users',
  },
  {
    id: 'bingung-arah',
    title: 'Bingung arah hidup',
    shortTitle: 'Quarter-life',
    description: 'Ngerasa ketinggalan atau ragu sama pilihan karier dan masa depan.',
    pastelBg: '#E3F0EC',
    iconColor: '#2E7D6E',
    iconName: 'compass',
  },
];

export const PSYCHOLOGISTS: Psychologist[] = [
  {
    id: 'nadia',
    name: 'Nadia Kusuma',
    degree: 'M.Psi., Psikolog',
    specialization: 'Kecemasan Sosial & Presentasi',
    topics: ['Panik presentasi', 'Deg-degan sosial', 'Kepercayaan diri'],
    feelingIds: ['panik-presentasi', 'canggung-sosial'],
    rating: 4.9,
    reviewCount: 184,
    experienceYears: 6,
    sessionCount: 920,
    price: 75000,
    online: true,
    formats: ['chat', 'video'],
    photo: '/src/assets/images/psych_nadia_1796224798068.jpg',
    bio: 'Nadia sering mendampingi mahasiswa dan pekerja muda yang merasa gugup saat tampil di depan umum atau cemas dinilai orang lain. Pendekatannya hangat, santai, dan praktis buat dicoba sehari-hari.',
    nextSlot: 'Hari ini, 19:30',
  },
  {
    id: 'raka',
    name: 'Raka Pratama',
    degree: 'M.Psi., Psikolog',
    specialization: 'Overthinking & Kualitas Tidur',
    topics: ['Sulit tidur', 'Pikiran berulang', 'Rasa cemas malam'],
    feelingIds: ['sulit-tidur', 'capek-kerja'],
    rating: 4.8,
    reviewCount: 152,
    experienceYears: 5,
    sessionCount: 740,
    price: 75000,
    online: true,
    formats: ['chat', 'video'],
    photo: '/src/assets/images/psych_raka_1796224798444.jpg',
    bio: 'Raka membantu kamu mengurai pikiran yang menumpuk sebelum tidur agar malam terasa lebih tenang. Sesi bersamanya terasa seperti ngobrol dengan teman yang benar-benar mendengarkan.',
    nextSlot: 'Hari ini, 20:00',
  },
  {
    id: 'sinta',
    name: 'Sinta Maharani',
    degree: 'M.Psi., Psikolog',
    specialization: 'Lelah Kerja & Batasan Diri',
    topics: ['Capek kerja terus', 'Sulit bilang tidak', 'Keseimbangan hidup'],
    feelingIds: ['capek-kerja', 'takut-skripsi', 'bingung-arah'],
    rating: 4.9,
    reviewCount: 230,
    experienceYears: 7,
    sessionCount: 1180,
    price: 0,
    originalPrice: 110000,
    campusCovered: true,
    campusLabel: 'Ditanggung kampus kamu',
    online: false,
    formats: ['chat', 'video'],
    photo: '/src/assets/images/psych_sinta_1796224799361.jpg',
    bio: 'Sinta bermitra dengan layanan konseling kampus untuk membantu mahasiswa tingkat akhir dan fresh graduate menata ulang ritme belajar, kerja, dan istirahat tanpa rasa bersalah.',
    nextSlot: 'Besok, 10:00',
  },
  {
    id: 'bagas',
    name: 'Bagas Wijaya',
    degree: 'M.Psi., Psikolog',
    specialization: 'Kecemasan Akademik & Skripsi',
    topics: ['Takut gagal skripsi', 'Prokrastinasi', 'Tekanan nilai'],
    feelingIds: ['takut-skripsi', 'sulit-tidur', 'panik-presentasi'],
    rating: 4.7,
    reviewCount: 98,
    experienceYears: 4,
    sessionCount: 510,
    price: 65000,
    online: false,
    formats: ['chat', 'video'],
    photo: '/src/assets/images/psych_bagas_1796224799504.jpg',
    bio: 'Bagas memahami betul rasanya macet di bab skripsi atau takut mengecewakan keluarga. Bersama Bagas, kamu diajak memecah target besar menjadi langkah kecil yang masuk akal.',
    nextSlot: 'Besok, 13:30',
  },
  {
    id: 'tania',
    name: 'Tania Putri',
    degree: 'M.Psi., Psikolog',
    specialization: 'Gelombang Panik & Manajemen Stres',
    topics: ['Panik tiba-tiba', 'Napas pendek', 'Ketegangan fisik'],
    feelingIds: ['panik-presentasi', 'sulit-tidur', 'canggung-sosial'],
    rating: 5.0,
    reviewCount: 310,
    experienceYears: 8,
    sessionCount: 1460,
    price: 125000,
    online: true,
    formats: ['video'],
    photo: '/src/assets/images/psych_tania_1796224801244.jpg',
    bio: 'Tania berpengalaman mendampingi klien menghadapi serangan panik mendadak dengan teknik grounding tubuh yang sederhana dan lembut. Cocok untuk kamu yang mencari ruang aman penuh ketenangan.',
    nextSlot: 'Hari ini, 21:00',
  },
  {
    id: 'dimas',
    name: 'Dimas Santoso',
    degree: 'M.Psi., Psikolog',
    specialization: 'Transisi Karier & Quarter-Life',
    topics: ['Bingung arah hidup', 'Overthinking masa depan', 'Adaptasi kerja'],
    feelingIds: ['bingung-arah', 'capek-kerja', 'canggung-sosial'],
    rating: 4.8,
    reviewCount: 142,
    experienceYears: 6,
    sessionCount: 830,
    price: 90000,
    online: false,
    formats: ['chat', 'video'],
    photo: '/src/assets/images/psych_dimas_1796224800556.jpg',
    bio: 'Dimas mendampingi profesional muda usia 20-an yang sedang ragu soal arah karier, baru pindah kerja, atau merasa tertinggal dibanding teman sebaya.',
    nextSlot: 'Besok, 16:00',
  },
];

export const SCREENING_QUESTIONS: ScreeningQuestion[] = [
  {
    id: 'q1',
    question: 'Dalam dua minggu terakhir, seberapa sering kamu merasa gelisah atau pikiran susah diam?',
  },
  {
    id: 'q2',
    question: 'Seberapa sering kamu merasa khawatir berlebihan tentang banyak hal sekaligus?',
  },
  {
    id: 'q3',
    question: 'Seberapa sering kamu susah tidur atau terbangun di malam hari karena kepikiran sesuatu?',
  },
  {
    id: 'q4',
    question: 'Seberapa sering kamu merasa badan tegang, bahu kaku, atau jantung berdebar tanpa sebab jelas?',
  },
  {
    id: 'q5',
    question: 'Seberapa sering kamu jadi gampang capek atau susah fokus saat kuliah atau bekerja?',
  },
  {
    id: 'q6',
    question: 'Seberapa sering kamu menghindari pertemuan atau menunda tugas karena takut hasilnya jelek?',
  },
  {
    id: 'q7',
    question: 'Seberapa sering kamu merasa seolah sesuatu yang buruk bakal terjadi sebentar lagi?',
  },
];

export const SCREENING_OPTIONS = [
  { value: 0, label: 'Tidak pernah', subtitle: 'Nggak terasa dalam 2 minggu terakhir' },
  { value: 1, label: 'Beberapa hari', subtitle: 'Sesekali muncul tapi masih bisa lewat' },
  { value: 2, label: 'Sering banget', subtitle: 'Hampir separuh minggu kepikiran' },
  { value: 3, label: 'Hampir setiap hari', subtitle: 'Terasa hampir sepanjang waktu' },
];

export const LOCAL_HOSPITALS: HospitalItem[] = [
  {
    id: 'rscm',
    name: 'RSUPN Dr. Cipto Mangunkusumo (RSCM)',
    distanceKm: 2.4,
    address: 'Jl. Diponegoro No. 71, Salemba, Jakarta Pusat',
    phone: '(021) 1500-135',
    emergencyUnit: 'IGD 24 Jam · Gedung CMU',
    travelMinutes: 9,
    directions: [
      'Keluar menuju Jl. Cikini Raya ke arah selatan (900 m).',
      'Belok kiri di perempatan Megaria menuju Jl. Pangeran Diponegoro.',
      'Masuk gerbang utama IGD RSCM di sisi kiri jalan.',
    ],
  },
  {
    id: 'rspi',
    name: 'RS Pondok Indah — Pondok Indah',
    distanceKm: 4.8,
    address: 'Jl. Metro Pondok Indah Kav. UE, Jakarta Selatan',
    phone: '(021) 765-7525',
    emergencyUnit: 'IGD 24 Jam · Pintu Barat',
    travelMinutes: 16,
    directions: [
      'Ambil jalur Jl. Sudirman ke arah Blok M.',
      'Lanjut ke Jl. Iskandar Muda hingga bundaran Pondok Indah.',
      'Masuk area IGD RS Pondok Indah di sebelah kiri.',
    ],
  },
  {
    id: 'rsj-soeharto',
    name: 'RSJ Dr. Soeharto Heerdjan',
    distanceKm: 5.3,
    address: 'Jl. Prof. Dr. Latumenten No. 1, Grogol, Jakarta Barat',
    phone: '(021) 568-2841',
    emergencyUnit: 'Unit Krisis & IGD Jiwa 24 Jam',
    travelMinutes: 18,
    directions: [
      'Ambil Jl. Letjen S. Parman menuju arah Grogol.',
      'Naik flyover Grogol lalu ambil jalur kiri ke Jl. Latumenten.',
      'Pintu masuk Unit Krisis berada tepat setelah halte Latumenten.',
    ],
  },
  {
    id: 'siloam',
    name: 'Siloam Hospitals Semanggi',
    distanceKm: 3.1,
    address: 'Jl. Garnisun Dalam No. 2-3, Karet Semanggi, Jakarta Selatan',
    phone: '(021) 2996-2888',
    emergencyUnit: 'IGD 24 Jam · Lobby Utama',
    travelMinutes: 12,
    directions: [
      'Masuk ke Jl. Jenderal Sudirman arah Semanggi.',
      'Ambil jalur lambat sebelum Jembatan Semanggi menuju Jl. Garnisun.',
      'Ikuti penunjuk arah Emergency / IGD di lobby dasar.',
    ],
  },
];

export function buildSeedGardenElements(baseDate: Date = new Date()): GardenElement[] {
  const presets: Array<{ offset: number; mood: MoodType; kind: GardenElement['kind']; x: number; z: number; rot: number; scale: number }> = [
    { offset: -24, mood: 'tenang', kind: 'bunga_mint', x: -1.15, z: -0.65, rot: 0.4, scale: 0.92 },
    { offset: -20, mood: 'biasa', kind: 'daun_teal', x: 1.05, z: -0.82, rot: 1.1, scale: 0.96 },
    { offset: -17, mood: 'cemas', kind: 'batu_peach', x: -1.35, z: 0.35, rot: 2.0, scale: 0.9 },
    { offset: -14, mood: 'sedih', kind: 'embun_lilac', x: 1.28, z: 0.42, rot: 0.8, scale: 0.95 },
    { offset: -10, mood: 'kewalahan', kind: 'kelopak_peach', x: -0.55, z: 1.25, rot: 1.5, scale: 0.88 },
    { offset: -6, mood: 'tenang', kind: 'bunga_mint', x: 0.72, z: 1.15, rot: 2.5, scale: 1.04 },
    { offset: -5, mood: 'biasa', kind: 'daun_teal', x: -0.92, z: 0.92, rot: 0.2, scale: 0.98 },
    { offset: -4, mood: 'cemas', kind: 'batu_peach', x: 0.15, z: -1.32, rot: 1.9, scale: 0.95 },
    { offset: -3, mood: 'tenang', kind: 'bunga_mint', x: 1.38, z: -0.18, rot: 2.9, scale: 1.0 },
    { offset: -2, mood: 'sedih', kind: 'embun_lilac', x: -1.02, z: -1.08, rot: 0.6, scale: 0.92 },
    { offset: -1, mood: 'cemas', kind: 'batu_peach', x: 0.56, z: -1.02, rot: 1.4, scale: 1.02 },
  ];

  return presets.map((p, idx) => ({
    id: `seed-garden-${idx + 1}`,
    date: formatIsoDateOffset(p.offset, baseDate),
    createdAt: `${formatIsoDateOffset(p.offset, baseDate)}T20:00:00.000Z`,
    mood: p.mood,
    kind: p.kind,
    x: p.x,
    z: p.z,
    rotation: p.rot,
    scale: p.scale,
  }));
}

export function buildSeedMoodHistory(baseDate: Date = new Date()): MoodCheckIn[] {
  const moods: Array<{ offset: number; mood: MoodType }> = [
    { offset: -6, mood: 'tenang' },
    { offset: -5, mood: 'biasa' },
    { offset: -4, mood: 'cemas' },
    { offset: -3, mood: 'tenang' },
    { offset: -2, mood: 'sedih' },
    { offset: -1, mood: 'cemas' },
  ];
  return moods.map((item, index) => ({
    id: `seed-mood-${index + 1}`,
    date: formatIsoDateOffset(item.offset, baseDate),
    mood: item.mood,
  }));
}

export function buildInitialState(baseDate: Date = new Date()): SehatJiwaState {
  const today = formatIsoDateOffset(0, baseDate);
  const tomorrow = formatIsoDateOffset(1, baseDate);
  const yesterday = formatIsoDateOffset(-1, baseDate);

  const initialBookings: Booking[] = [
    {
      id: 'bk-1',
      psychologistId: 'nadia',
      date: today,
      timeSlot: '19:30',
      period: 'malam',
      mode: 'video',
      status: 'akan_datang',
      shareSummary: true,
    },
    {
      id: 'bk-2',
      psychologistId: 'sinta',
      date: tomorrow,
      timeSlot: '10:00',
      period: 'pagi',
      mode: 'chat',
      status: 'akan_datang',
      shareSummary: true,
    },
    {
      id: 'bk-3',
      psychologistId: 'raka',
      date: yesterday,
      timeSlot: '20:00',
      period: 'malam',
      mode: 'video',
      status: 'selesai',
      shareSummary: true,
    },
  ];

  const initialJournal: JournalMessage[] = [
    {
      id: 'jm-welcome',
      role: 'assistant',
      text: 'Hai Dina, selamat malam. Hari ini ada hal yang lagi memenuhi pikiranmu? Nggak harus rapi kok, tulis aja pelan-pelan.',
      timestamp: '20:10',
      chips: [
        'Lagi kepikiran kerjaan',
        'Susah tidur semalam',
        'Presentasi bikin deg-degan',
      ],
    },
  ];

  const initialInbox: InboxConversation[] = [
    {
      id: 'conv-nadia',
      psychologistId: 'nadia',
      unreadCount: 1,
      messages: [
        {
          id: 'm1',
          sender: 'psychologist',
          text: 'Halo Dina, aku Nadia. Sesi kita malam ini jam 19:30 sudah terjadwal ya. Kalau mau cerita singkat duluan di sini, silakan banget.',
          time: '18:45',
        },
      ],
    },
    {
      id: 'conv-raka',
      psychologistId: 'raka',
      unreadCount: 0,
      messages: [
        {
          id: 'm2',
          sender: 'psychologist',
          text: 'Terima kasih untuk sesi kemarin malam, Dina. Jangan lupa latihan napas 4-4-6 sebelum tidur kalau pikiran mulai ramai ya.',
          time: 'Kemarin',
        },
      ],
    },
  ];

  return {
    onboardingDone: false,
    todayMood: null,
    moodHistory: buildSeedMoodHistory(baseDate),
    gardenElements: buildSeedGardenElements(baseDate),
    bookings: initialBookings,
    shareSummaryToPsychologist: true,
    screeningResult: null,
    journalMessages: initialJournal,
    inbox: initialInbox,
    anonymousMode: false,
    aliasName: 'Senja #402',
    reduceMotionPref: false,
    reminderEnabled: true,
    subscription: {
      plan: 'free',
      trialUsed: false,
      startedAt: null,
      endsAt: null,
    },
    dailyJournalCount: 0,
    dailyJournalDate: today,
  };
}
