import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { careTemplateItems, careTemplates } from './schema.ts';

export interface CareTemplateItemSeed {
  activityName: string;
  description: string;
  category:
    | 'Pengembunan'
    | 'Pakan'
    | 'Air Minum'
    | 'Mandi'
    | 'Penjemuran'
    | 'Kebersihan'
    | 'Istirahat'
    | 'Pemasteran'
    | 'Observasi';
  durationMinutes: number;
  recommendedTime: string;
  suitableSpeciesSlugs: string[];
  notesAndWarnings: string;
  defaultRecurrence: 'daily' | 'every_2_days' | 'weekly' | 'custom_days' | 'once';
  defaultDaysOfWeek: number[];
  sortOrder: number;
}

export interface CareTemplateSeed {
  slug: string;
  title: string;
  description: string;
  speciesCategory: string;
  targetSpeciesSlugs: string[];
  items: CareTemplateItemSeed[];
}

export const INITIAL_CARE_TEMPLATES: CareTemplateSeed[] = [
  {
    slug: 'petarung-keramba-harian',
    title: 'Rawatan Harian Petarung Keramba (Murai Batu & Kacer)',
    description:
      'Ritme terstruktur pengembunan subuh, ekstra fooding jangkrik/kroto terukur, mandi keramba untuk stabilisasi emosi, jemur pagi, pemasteran, dan krodong malam.',
    speciesCategory: 'Petarung',
    targetSpeciesSlugs: ['murai-batu', 'kacer'],
    items: [
      {
        activityName: 'Pengembunan & Angin Pagi',
        description:
          'Buka krodong dan gantung sangkar di teras sejuk agar burung menghirup udara subuh segar.',
        category: 'Pengembunan',
        durationMinutes: 45,
        recommendedTime: '05:30',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Hindari angin kencang langsung; pastikan jarak aman agar burung fighter tidak saling melihat.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Bersih Sangkar & Ganti Air Minum',
        description:
          'Buang kotoran pada karpet/alas sangkar, bersihkan tangkringan, dan isi air minum matang bersih.',
        category: 'Air Minum',
        durationMinutes: 15,
        recommendedTime: '06:15',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Cuci cepuk minum dengan sikat halus agar lumut tidak menyebabkan serak.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Pemberian Voer & Ekstra Fooding Pagi',
        description:
          'Cek kecukupan voer protein 16-18% dan berikan jangkrik alam segar sesuai takaran individu.',
        category: 'Pakan',
        durationMinutes: 10,
        recommendedTime: '06:30',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Buang kaki belakang jangkrik yang tajam; sesuaikan porsi bila burung mulai over-birahi.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Mandi Keramba Pagi',
        description:
          'Masukkan burung ke bak keramba bersih untuk mandi sendiri agar bulu bersih dan emosi stabil.',
        category: 'Mandi',
        durationMinutes: 20,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Jangan memaksa menyemprot keras jika burung terbiasa keramba; tunda mandi bila cuaca hujan/dingin.',
        defaultRecurrence: 'every_2_days',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Penjemuran Matahari Pagi',
        description:
          'Jemur burung di bawah sinar matahari pagi langsung untuk menjaga metabolisme dan vitalitas.',
        category: 'Penjemuran',
        durationMinutes: 45,
        recommendedTime: '07:30',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Angkat pakan EF saat penjemuran dan hentikan lebih awal jika burung mulai membuka paruh terus-menerus.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 5,
      },
      {
        activityName: 'Sesi Pemasteran Siang',
        description:
          'Putar audio masteran (Cililin, Kapas Tembak, Gereja Tarung) dengan volume lembut saat burung santai.',
        category: 'Pemasteran',
        durationMinutes: 90,
        recommendedTime: '13:00',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Jaga jarak speaker minimal 1,5 meter dan hindari volume terlalu keras agar burung tidak stres.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
      {
        activityName: 'Ekstra Kroto Segar Berkala',
        description:
          'Berikan kroto bersih segar 1 sendok teh sebagai penunjang stamina dan kecerdasan vokal.',
        category: 'Pakan',
        durationMinutes: 10,
        recommendedTime: '15:30',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Pastikan kroto tidak berbau asam; buang sisa kroto yang tidak habis dalam 2 jam.',
        defaultRecurrence: 'custom_days',
        defaultDaysOfWeek: [2, 5],
        sortOrder: 7,
      },
      {
        activityName: 'Observasi Kotoran & Krodong Malam',
        description:
          'Periksa kondisi kotoran, bulu, dan napas lalu tutup krodong rapat untuk istirahat malam.',
        category: 'Istirahat',
        durationMinutes: 15,
        recommendedTime: '17:30',
        suitableSpeciesSlugs: ['murai-batu', 'kacer'],
        notesAndWarnings:
          'Kotoran encer berbau atau suara mengi perlu dicatat untuk evaluasi kesehatan segera.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 8,
      },
    ],
  },
  {
    slug: 'pemakan-buah-cucak-ijo',
    title: 'Rawatan Harian Pemakan Buah (Cucak Ijo)',
    description:
      'Jadwal khusus burung pemakan buah segar dengan kontrol kebersihan sisa buah, mandi semprot pagi, jemur singkat agar bulu hijau tetap cerah, dan pemasteran harian.',
    speciesCategory: 'Petarung',
    targetSpeciesSlugs: ['cucak-ijo'],
    items: [
      {
        activityName: 'Pengembunan & Cek Suhu Pagi',
        description: 'Keluarkan sangkar ke teras teduh pada pagi hari tanpa krodong.',
        category: 'Pengembunan',
        durationMinutes: 40,
        recommendedTime: '05:45',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings: 'Hindari paparan angin malam atau hujan gerimis secara langsung.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Pemberian Buah Segar & EF Pagi',
        description:
          'Ganti buah (pisang kepok putih/pepaya/apel) dengan potongan segar plus jangkrik pagi.',
        category: 'Pakan',
        durationMinutes: 15,
        recommendedTime: '06:30',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings:
          'Selalu buang sisa buah kemarin karena buah basi cepat memicu gangguan pencernaan dan serak.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Mandi Semprot Halus / Cepuk',
        description:
          'Berikan mandi semprot embun halus atau siapkan cepuk besar untuk mendinginkan suhu tubuh.',
        category: 'Mandi',
        durationMinutes: 15,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings: 'Pastikan semprotan mode kabut lembut, tidak diarahkan langsung ke mata.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Penjemuran Singkat Pagi',
        description:
          'Jemur singkat 25-30 menit agar burung hangat tanpa merusak pigmen hijau bulu.',
        category: 'Penjemuran',
        durationMinutes: 30,
        recommendedTime: '07:20',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings:
          'Jangan menjemur terlalu lama (>40 menit) karena bulu Cucak Ijo mudah kusam dan burung gelisah.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Bersih Sangkar & Ganti Air Minum',
        description:
          'Bersihkan noda buah pada tangkringan/jeruji dan ganti air minum bersih.',
        category: 'Kebersihan',
        durationMinutes: 15,
        recommendedTime: '08:15',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings: 'Sisa manis buah mengundang semut; lap tangkringan dengan kain lembap bersih.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 5,
      },
      {
        activityName: 'Pemasteran Suara Rapat',
        description:
          'Putar audio masteran Gereja Tarung, Tengkek Buto, atau Kapas Tembak di area teduh.',
        category: 'Pemasteran',
        durationMinutes: 60,
        recommendedTime: '11:30',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings: 'Cucak Ijo sangat cepat merekam suara; gunakan rekaman jernih.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
      {
        activityName: 'Observasi & Krodong Istirahat',
        description:
          'Cek sisa buah sore, tambah air bersih bila perlu, lalu krodong untuk istirahat malam.',
        category: 'Istirahat',
        durationMinutes: 15,
        recommendedTime: '17:30',
        suitableSpeciesSlugs: ['cucak-ijo'],
        notesAndWarnings: 'Pastikan burung sudah tenang di tangkringan sebelum lampu dimatikan.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 7,
      },
    ],
  },
  {
    slug: 'nektar-harian-kolibri',
    title: 'Rawatan Harian Pemakan Nektar (Kolibri)',
    description:
      'Fokus pada higienitas cepuk nektar setiap hari, ketersediaan air putih terpisah, mandi cepuk untuk membersihkan bulu dari noda manis, serta pencegahan nyilet.',
    speciesCategory: 'Nektar',
    targetSpeciesSlugs: ['kolibri'],
    items: [
      {
        activityName: 'Cuci Cepuk & Nektar Segar Pagi',
        description:
          'Cuci cepuk nektar dengan air hangat dan isi nektar higienis baru (jangan memakai sisa kemarin).',
        category: 'Pakan',
        durationMinutes: 15,
        recommendedTime: '06:00',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings:
          'Nektar fermentasi/basi adalah penyebab utama lidah bengkak dan nyilet pada Kolibri.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Isi Air Putih Bersih Terpisah',
        description:
          'Pastikan cepuk air putih matang selalu terpisah dari cepuk nektar dan bersih dari lengket.',
        category: 'Air Minum',
        durationMinutes: 10,
        recommendedTime: '06:15',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings: 'Kolibri tetap membutuhkan air tawar bersih untuk membilas paruhnya.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Mandi Cepuk / Embun Halus',
        description:
          'Sediakan cepuk mandi kecil atau semprot embun lembut agar bulu metalik bebas lengket nektar.',
        category: 'Mandi',
        durationMinutes: 15,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings: 'Gunakan air bersih tanpa campuran apa pun agar bulu tidak berminyak.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Penjemuran Lembut Pagi',
        description: 'Jemur 20-25 menit di matahari pagi yang lembut.',
        category: 'Penjemuran',
        durationMinutes: 25,
        recommendedTime: '07:20',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings:
          'Jangan tinggalkan cepuk nektar berjam-jam di terik panas karena cepat rusak.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Pemberian Kroto Bersih Berkala',
        description: 'Berikan sedikit kroto segar bersih untuk protein tambahan Kolibri.',
        category: 'Pakan',
        durationMinutes: 10,
        recommendedTime: '09:00',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings: 'Pilih kroto kering bersih tanpa semut hidup.',
        defaultRecurrence: 'custom_days',
        defaultDaysOfWeek: [1, 3, 6],
        sortOrder: 5,
      },
      {
        activityName: 'Observasi Dada & Kebersihan Sangkar',
        description:
          'Pantau kelincahan, keutuhan nafsu makan, serta kebersihan jeruji/tangkringan dari tetesan nektar.',
        category: 'Observasi',
        durationMinutes: 15,
        recommendedTime: '16:30',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings:
          'Segera evaluasi pola pakan bila burung tampak murung atau dada mulai terlihat kurus.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
      {
        activityName: 'Krodong Hangat Malam Hari',
        description:
          'Tutup sangkar dengan krodong hangat untuk menjaga metabolisme burung berukuran mungil.',
        category: 'Istirahat',
        durationMinutes: 10,
        recommendedTime: '17:45',
        suitableSpeciesSlugs: ['kolibri'],
        notesAndWarnings: 'Simpan di dalam ruangan bebas angin malam.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 7,
      },
    ],
  },
  {
    slug: 'pemakan-biji-kenari-lovebird',
    title: 'Rawatan Harian Pemakan Biji (Kenari & Lovebird)',
    description:
      'Ritme perawatan burung pemakan biji-bijian dengan pembersihan kulit biji di cepuk, sayuran/jagung berkala, mandi cepuk pagi, dan penjemuran penguat napas.',
    speciesCategory: 'Ocehan',
    targetSpeciesSlugs: ['kenari', 'lovebird'],
    items: [
      {
        activityName: 'Tiup Kulit Biji & Tambah Pakan Biji',
        description:
          'Bersihkan kulit biji kosong di cepuk lalu tambah campuran biji-bijian/milet berkualitas.',
        category: 'Pakan',
        durationMinutes: 10,
        recommendedTime: '06:30',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings:
          'Cepuk yang tampak penuh sering kali hanya berisi kulit biji kosong; selalu cek dengan meniup perlahan.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Ganti Air Minum & Cuci Cepuk',
        description: 'Ganti air minum baru dan bilas cepuk minum dari sisa serbuk biji.',
        category: 'Air Minum',
        durationMinutes: 10,
        recommendedTime: '06:45',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Air bersih mencegah snot/gangguan pernapasan.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Mandi Cepuk / Semprot Pagi',
        description:
          'Sediakan bak mandi dangkal atau semprot halus agar burung mandi sebelum dijemur.',
        category: 'Mandi',
        durationMinutes: 20,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Angkat cepuk mandi setelah selesai agar alas sangkar tidak lembap seharian.',
        defaultRecurrence: 'every_2_days',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Penjemuran Pagi Penguat Napas',
        description: 'Jemur 45-55 menit di pagi hari untuk membakar lemak dan menjaga durasi lagu.',
        category: 'Penjemuran',
        durationMinutes: 50,
        recommendedTime: '07:30',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Sediakan air minum selama penjemuran dan hindari posisi tanpa angin sama sekali.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Sayuran Segar / Jagung Muda',
        description:
          'Berikan sawi putih/apel (Kenari) atau jagung muda/kangkung secukupnya (Lovebird).',
        category: 'Pakan',
        durationMinutes: 15,
        recommendedTime: '10:00',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Cuci bersih sayuran dan keringkan dulu; angkat sisa sore hari.',
        defaultRecurrence: 'custom_days',
        defaultDaysOfWeek: [1, 4],
        sortOrder: 5,
      },
      {
        activityName: 'Bersih Alas Sangkar & Cek Kaki/Mata',
        description:
          'Bersihkan kotoran alas sangkar dan periksa area mata serta jari kaki dari pembengkakan.',
        category: 'Kebersihan',
        durationMinutes: 15,
        recommendedTime: '16:30',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Pastikan dasar sangkar kering untuk mencegah jamur kaki dan snot.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
      {
        activityName: 'Krodong Malam Bebas Angin',
        description: 'Tutup sangkar di ruangan tenang untuk istirahat malam.',
        category: 'Istirahat',
        durationMinutes: 10,
        recommendedTime: '18:00',
        suitableSpeciesSlugs: ['kenari', 'lovebird'],
        notesAndWarnings: 'Pastikan kunci pintu sangkar Lovebird tertutup rapat.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 7,
      },
    ],
  },
  {
    slug: 'ocehan-kecil-ciblek-pleci-prenjak',
    title: 'Rawatan Harian Burung Kecil (Ciblek, Pleci & Prenjak)',
    description:
      'Ritme perawatan burung ocehan bertubuh kecil yang membutuhkan konsistensi pakan berprotein, semprot embun halus, jemur terukur, serta kehangatan malam.',
    speciesCategory: 'Ocehan',
    targetSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
    items: [
      {
        activityName: 'Pengembunan & Cek Vitalitas Pagi',
        description:
          'Buka krodong pagi dan pantau kelincahan burung melompat serta suara pagi hari.',
        category: 'Pengembunan',
        durationMinutes: 35,
        recommendedTime: '05:45',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings: 'Perhatikan tanda burung mengembang bulu karena kedinginan.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Voer Halus, Ulat Kandang & Air Minum',
        description:
          'Pastikan voer halus penuh, tambahkan ulat kandang/buah manis (Pleci), dan ganti air minum.',
        category: 'Pakan',
        durationMinutes: 15,
        recommendedTime: '06:30',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings:
          'Burung kecil bermetabolisme cepat; jangan biarkan cepuk pakan atau air kosong.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Semprot Embun / Cepuk Dangkal',
        description: 'Semprot kabut halus atau sediakan cepuk dangkal untuk mandi pagi.',
        category: 'Mandi',
        durationMinutes: 15,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings: 'Gunakan air dangkal untuk mencegah burung kecil tenggelam atau kedinginan.',
        defaultRecurrence: 'every_2_days',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Penjemuran Terukur Pagi',
        description: 'Jemur 30-35 menit pada pagi hari di posisi tenang sejajar mata.',
        category: 'Penjemuran',
        durationMinutes: 30,
        recommendedTime: '07:20',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings: 'Jangan menjemur terlalu terik karena burung kecil cepat dehidrasi.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Bersih Tangkringan & Alas Sangkar',
        description: 'Bersihkan karpet alas dan sisa serangga/buah pada tangkringan.',
        category: 'Kebersihan',
        durationMinutes: 15,
        recommendedTime: '16:00',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings: 'Jaga jarak jeruji aman tanpa celah longgar.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 5,
      },
      {
        activityName: 'Krodong Rapat Istirahat Malam',
        description: 'Tutup sangkar di tempat hangat terlindung dari angin dan nyamuk.',
        category: 'Istirahat',
        durationMinutes: 10,
        recommendedTime: '17:30',
        suitableSpeciesSlugs: ['ciblek', 'pleci', 'prenjak'],
        notesAndWarnings: 'Gunakan krodong lebih rapat saat malam hujan atau dingin.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
    ],
  },
  {
    slug: 'rawatan-stabil-anis-merah',
    title: 'Rawatan Konsisten & Tenang (Anis Merah)',
    description:
      'Program perawatan stabil berintensitas jemur rendah, pemberian cacing tanah berkala, mandi keramba teratur, dan penjagaan ketenangan lingkungan untuk Anis Merah.',
    speciesCategory: 'Petarung',
    targetSpeciesSlugs: ['anis-merah'],
    items: [
      {
        activityName: 'Pengembunan di Lokasi Konsisten',
        description:
          'Buka krodong dan gantung di titik pengembunan favorit tanpa suara gaduh mendadak.',
        category: 'Pengembunan',
        durationMinutes: 45,
        recommendedTime: '05:30',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings:
          'Anis Merah sangat sensitif pada perubahan titik gantang; hindari memindahkan tempat secara mendadak.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 1,
      },
      {
        activityName: 'Voer, Buah Segar & Air Minum',
        description:
          'Berikan voer, potongan pepaya/apel segar, serta air minum bersih di cepuk besar.',
        category: 'Pakan',
        durationMinutes: 15,
        recommendedTime: '06:30',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings: 'Buang sisa buah sore agar sangkar tetap higienis.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 2,
      },
      {
        activityName: 'Penjemuran Singkat Pagi',
        description: 'Jemur sangat singkat 15-20 menit di sinar matahari pagi awal.',
        category: 'Penjemuran',
        durationMinutes: 20,
        recommendedTime: '07:00',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings:
          'Hindari matahari terik di atas pukul 08.00; Anis Merah lebih menyukai suasana teduh sejuk.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 3,
      },
      {
        activityName: 'Mandi Keramba Penstabil Birahi',
        description: 'Mandikan melalui keramba agar burung rileks dan terpancing kondisi teler.',
        category: 'Mandi',
        durationMinutes: 20,
        recommendedTime: '07:30',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings: 'Sesuaikan waktu mandi pagi atau sore sesuai kebiasaan individu burung.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 4,
      },
      {
        activityName: 'Pemberian Cacing Tanah Bersih',
        description: 'Berikan 2-3 ekor cacing tanah bersih setiap 2 hari sebagai protein alami.',
        category: 'Pakan',
        durationMinutes: 10,
        recommendedTime: '08:15',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings: 'Cuci bersih cacing tanah dengan air mengalir sebelum diberikan.',
        defaultRecurrence: 'every_2_days',
        defaultDaysOfWeek: [],
        sortOrder: 5,
      },
      {
        activityName: 'Observasi Ketenangan & Krodong Tebal',
        description:
          'Evaluasi respon suara/kotoran lalu krodong tebal untuk istirahat tenang bebas gangguan.',
        category: 'Istirahat',
        durationMinutes: 15,
        recommendedTime: '17:30',
        suitableSpeciesSlugs: ['anis-merah'],
        notesAndWarnings: 'Jauhkan dari lalu-lalang kendaraan atau suara mengejutkan.',
        defaultRecurrence: 'daily',
        defaultDaysOfWeek: [],
        sortOrder: 6,
      },
    ],
  },
];

export async function ensureCareTemplatesSeeded() {
  const [{ value }] = await db.select({ value: count() }).from(careTemplates);
  if (Number(value) > 0) {
    return;
  }

  for (const tpl of INITIAL_CARE_TEMPLATES) {
    const [inserted] = await db
      .insert(careTemplates)
      .values({
        slug: tpl.slug,
        title: tpl.title,
        description: tpl.description,
        speciesCategory: tpl.speciesCategory,
        targetSpeciesSlugs: tpl.targetSpeciesSlugs,
        isActive: true,
      })
      .onConflictDoNothing({ target: careTemplates.slug })
      .returning();

    if (inserted && tpl.items.length > 0) {
      await db.insert(careTemplateItems).values(
        tpl.items.map((item) => ({
          templateId: inserted.id,
          activityName: item.activityName,
          description: item.description,
          category: item.category,
          durationMinutes: item.durationMinutes,
          recommendedTime: item.recommendedTime,
          suitableSpeciesSlugs: item.suitableSpeciesSlugs,
          notesAndWarnings: item.notesAndWarnings,
          defaultRecurrence: item.defaultRecurrence,
          defaultDaysOfWeek: item.defaultDaysOfWeek,
          sortOrder: item.sortOrder,
        }))
      );
    }
  }
}
