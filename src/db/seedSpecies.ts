import { db } from './index.ts';
import { birdSpecies } from './schema.ts';
import { count } from 'drizzle-orm';

export interface SpeciesSeedInput {
  slug: string;
  commonName: string;
  scientificName: string;
  aliases: string[];
  category: string;
  difficultyLevel: string;
  imageUrl: string | null;
  accentTone: string;
  characteristics: string;
  careGuide: string;
  feedingGuide: string;
  healthGuide: string;
  sunbathingGuide: string;
  bathingGuide: string;
  restGuide: string;
  masteringGuide: string;
  competitionGuide: string;
  recommendedSunMinutes: number;
  recommendedBathFrequency: string;
}

export const INITIAL_SPECIES_SEED: SpeciesSeedInput[] = [
  {
    slug: 'murai-batu',
    commonName: 'Murai Batu',
    scientificName: 'Copsychus malabaricus',
    aliases: ['Kucica Hutan', 'White-rumped Shama', 'MB'],
    category: 'Petarung',
    difficultyLevel: 'Menengah',
    imageUrl: '/src/assets/images/bird_murai_batu_1795871731948.jpg',
    accentTone: '#1B4332',
    characteristics:
      'Burung petarung berkarakter teritorial dengan ekor panjang menjuntai, suara mengkristal, serta kemampuan meniru puluhan isian burung lain secara agresif.',
    careGuide:
      'Jaga konsistensi jam pengembunan pukul 05.30 WIB, bersihkan sangkar setiap pagi dan sore, serta hindari melihat sesama Murai Batu saat tidak sedang ditrek.',
    feedingGuide:
      'Berikan voer protein sedang-tinggi (16-18%) sebagai pakan dasar. Tambahkan jangkrik alam 5-7 ekor pagi dan sore, kroto segar 2-3 kali seminggu, serta ulat hongkong secukupnya saat cuaca dingin.',
    healthGuide:
      'Waspadai gejala serak akibat dehidrasi atau tungau tenggorokan, pembengkakan kaki (bubul), dan stres saat fase mabung. Pastikan air minum diganti setiap pagi.',
    sunbathingGuide:
      'Jemur rutin pukul 07.00-08.30 selama 45-60 menit tanpa pakan berlebih di dalam sangkar. Segera teduhkan jika burung mulai membuka paruh terus-menerus.',
    bathingGuide:
      'Gunakan keramba mandi setiap hari atau dua hari sekali pada pagi hari sebelum penjemuran untuk menjaga kilau bulu dan meredam birahi berlebih.',
    restGuide:
      'Lakukan full krodong pada malam hari mulai pukul 17.30 hingga subuh di ruangan tenang bebas nyamuk dan cahaya lampu berlebih.',
    masteringGuide:
      'Putar suara masteran seperti Cililin, Kapas Tembak, Lovebird, dan Kenari pada volume lembut saat burung dikrodong siang atau masa mabung.',
    competitionGuide:
      'H-3 lomba naikkan porsi jangkrik dan kroto bertahap, kurangi durasi jemur pada H-1, dan pastikan burung mendapat istirahat krodong total sebelum digantang.',
    recommendedSunMinutes: 50,
    recommendedBathFrequency: 'Setiap pagi via keramba',
  },
  {
    slug: 'kacer',
    commonName: 'Kacer',
    scientificName: 'Copsychus saularis',
    aliases: ['Kucica Kampung', 'Oriental Magpie-Robin'],
    category: 'Petarung',
    difficultyLevel: 'Menengah',
    imageUrl: null,
    accentTone: '#264653',
    characteristics:
      'Burung fighter monokrom hitam-putih dengan gaya tarung ngobra (membuka ekor dan sayap) serta volume tembakan tajam.',
    careGuide:
      'Kacer sensitif terhadap perubahan birahi yang memicu mbagong (ngembang bulu). Kunci perawatannya adalah keseimbangan mandi, jemur, dan penakaran ekstra fooding.',
    feedingGuide:
      'Voer harian berkualitas, jangkrik 4-6 ekor pagi dan sore, serta ulat kandang atau kroto sekali seminggu untuk menjaga stamina tanpa membuat birahi melonjak.',
    healthGuide:
      'Perhatikan kebersihan tangkringan dan karpet sangkar agar terhindar dari jamur kaki. Cek nafsu makan apabila burung terlihat lesu di pojok sangkar.',
    sunbathingGuide:
      'Penjemuran dilakukan pukul 07.30-08.30 selama 45-60 menit; sesuaikan durasi jika karakter burung cenderung panas atau mudah mbagong.',
    bathingGuide:
      'Mandi keramba sangat efektif menstabilkan emosi Kacer, ideal dilakukan setiap pagi atau sore terutama setelah sesi umbaran.',
    restGuide:
      'Wajib krodong penuh saat malam hari dan sediakan ruang istirahat tenang jauh dari suara burung predator atau lalu-lalang kendaraan.',
    masteringGuide:
      'Gunakan masteran bernada rapat dan tajam seperti Gereja Tarung, Siri-siri, dan Pelatuk Sampit untuk memperkuat variasi roll-tembak.',
    competitionGuide:
      'Berikan umbaran seminggu dua kali untuk memperpanjang napas, turunkan jemur H-2, dan siapkan mandi pagi sebelum berangkat ke lapangan.',
    recommendedSunMinutes: 45,
    recommendedBathFrequency: 'Setiap hari via keramba',
  },
  {
    slug: 'cucak-ijo',
    commonName: 'Cucak Ijo',
    scientificName: 'Chloropsis sonnerati',
    aliases: ['Cica Daun Besar', 'Greater Green Leafbird', 'CI'],
    category: 'Petarung',
    difficultyLevel: 'Menengah',
    imageUrl: '/src/assets/images/bird_cucak_ijo_1795871730886.jpg',
    accentTone: '#2D6A4F',
    characteristics:
      'Burung cerdas berwarna hijau zamrud dengan gaya tarung jamtrok (jambul dan ngentrok) serta kemampuan memori suara yang sangat cepat.',
    careGuide:
      'Cucak Ijo bukan pemakan voer murni; prioritaskan buah segar setiap hari dan jaga kebersihan sisa buah agar tidak mengundang semut maupun bakteri.',
    feedingGuide:
      'Pisang kepok putih, pepaya matang, atau apel merah setiap hari. Tambahkan jangkrik 3-5 ekor pagi dan sore serta ulat hongkong hanya menjelang lomba bila diperlukan.',
    healthGuide:
      'Hindari buah yang terlalu berair atau mulai busuk karena dapat menyebabkan diare. Jika suara serak, berikan air rebusan daun saga atau madu tipis pada buah.',
    sunbathingGuide:
      'Cukup jemur 20-35 menit pada pagi hari (07.00-08.00). Penjemuran berlebihan membuat bulu hijau mengusam dan burung menjadi terlalu liar.',
    bathingGuide:
      'Semprot halus atau sediakan cepuk besar setiap pagi karena Cucak Ijo sangat menyukai air untuk menjaga kestabilan suhu tubuh.',
    restGuide:
      'Krodong tipis atau separuh di sore hari, lalu tutup penuh saat malam agar burung tidur nyenyak tanpa stres akibat cahaya.',
    masteringGuide:
      'Tempel burung masteran hidup atau audio Gereja, Tengkek Buto, dan Kapas Tembak saat siang hari ketika Cucak Ijo sedang santai.',
    competitionGuide:
      'Kunci setelan Cucak Ijo ada pada penguncian tenaga H-1 menggunakan buah segar dan mandi pagi hari-H agar jamtrok keluar maksimal di gantangan.',
    recommendedSunMinutes: 30,
    recommendedBathFrequency: 'Setiap pagi semprot/cepuk',
  },
  {
    slug: 'kenari',
    commonName: 'Kenari',
    scientificName: 'Serinus canaria',
    aliases: ['Canary', 'Kenari Lokal / Yorkshire / F1'],
    category: 'Ocehan',
    difficultyLevel: 'Pemula',
    imageUrl: '/src/assets/images/bird_kenari_1795871732635.jpg',
    accentTone: '#B58328',
    characteristics:
      'Burung pemakan biji-bijian dengan cengkok ngerol panjang, warna bulu cerah keemasan hingga putih, dan pembawaan ramah bagi pemula.',
    careGuide:
      'Pastikan sirkulasi udara sangkar baik namun tidak terkena angin kencang langsung. Bersihkan kulit biji sisa makan dari cepuk setiap pagi.',
    feedingGuide:
      'Campuran biji canary seed, millet, niger seed, dan sawi. Lengkapi sayuran segar seperti sawi putih, selada, atau daun mengkudu 3 kali seminggu plus telur puyuh rebus.',
    healthGuide:
      'Cegah snot (infeksi mata) dan tungau pernapasan dengan menjaga kekeringan sangkar serta rutin mencuci cepuk pakan dan minum.',
    sunbathingGuide:
      'Jemur pagi pukul 07.00-08.30 selama 45-60 menit untuk merangsang produksi vitamin D dan memperkuat volume cengkok.',
    bathingGuide:
      'Sediakan cepuk mandi dangkal di dasar sangkar agar Kenari mandi sendiri di pagi hari sebelum dijemur.',
    restGuide:
      'Kenari tidak wajib dikrodong siang hari, namun pengkrodongan malam hari sangat dianjurkan untuk melindungi dari angin malam dan nyamuk.',
    masteringGuide:
      'Master dengan suara Blackthroat, Sanger, Mozambik, atau sesama Kenari durasi panjang agar irama lagunya semakin bervariasi.',
    competitionGuide:
      'Berikan telur puyuh atau apel manis H-2 untuk mendongkrak stamina, serta jauhkan dari Kenari betina agar fokus membawakan lagu panjang.',
    recommendedSunMinutes: 55,
    recommendedBathFrequency: 'Setiap pagi via cepuk',
  },
  {
    slug: 'ciblek',
    commonName: 'Ciblek',
    scientificName: 'Prinia familiaris',
    aliases: ['Perenjak Jawa', 'Bar-winged Prinia', 'Ciblek Kristal'],
    category: 'Ocehan',
    difficultyLevel: 'Menengah',
    imageUrl: null,
    accentTone: '#52796F',
    characteristics:
      'Burung bertubuh mungil namun memiliki tembakan bren rapat berfrekuensi tinggi yang sangat digemari sebagai isian sekaligus kelas lomba tersendiri.',
    careGuide:
      'Ciblek membutuhkan asupan protein konsisten dan interaksi rutin agar tidak giras. Biasakan menggantung sangkar di area yang cukup tenang pada ketinggian sejajar mata.',
    feedingGuide:
      'Voer halus bernutrisi tinggi, ulat kandang segar setiap hari, kroto bersih 3 kali seminggu, dan jangkrik kecil (alam) 2-3 ekor.',
    healthGuide:
      'Tubuh kecil membuat Ciblek cepat drop jika kekurangan pakan atau kedinginan. Selalu pastikan voer dan air bersih tersedia tanpa putus.',
    sunbathingGuide:
      'Jemur singkat 25-40 menit pagi hari sambil dipantau agar burung tidak mengalami dehidrasi.',
    bathingGuide:
      'Semprot embun sangat halus pada pukul 07.00 atau sediakan cepuk kecil yang dangkal.',
    restGuide:
      'Krodong malam hari wajib rapat untuk menjaga suhu tubuh tetap hangat, khususnya di musim penghujan.',
    masteringGuide:
      'Perkaya materi tembakan dengan audio Ciblek gunung, Prenjak tamu, atau Jalak Rio dengan jarak speaker minimal 1,5 meter.',
    competitionGuide:
      'Jaga ritme pemberian ulat kandang dan kroto dari H-2 hingga hari-H agar burung rajin ngebren rapat sejak awal penilaian.',
    recommendedSunMinutes: 35,
    recommendedBathFrequency: '2 hari sekali semprot embun',
  },
  {
    slug: 'pleci',
    commonName: 'Pleci',
    scientificName: 'Zosterops',
    aliases: ['Burung Kacamata', 'White-eye', 'Pleci Dakun'],
    category: 'Ocehan',
    difficultyLevel: 'Pemula',
    imageUrl: null,
    accentTone: '#3A5A40',
    characteristics:
      'Burung koloni mungil dengan lingkar mata putih khas, suara ngalas dan buka paruh nyaring saat berkumpul dengan koloni.',
    careGuide:
      'Pleci hidup berkoloni di alam, sehingga merawat lebih dari satu ekor (atau menempel dengan koloni) sering membantu memancing mental buka paruh.',
    feedingGuide:
      'Voer halus khusus Pleci, nektar atau air gula aren tipis di cepuk kecil, buah manis (pisang/jeruk/apel), serta ulat hongkong putih 2-3 ekor.',
    healthGuide:
      'Jaga kebersihan cepuk nektar agar tidak lengket dan berjamur di paruh. Bersihkan kotoran bawah sangkar tiap hari.',
    sunbathingGuide:
      'Jemur koloni atau individu selama 30-45 menit di pagi hari pukul 07.00-08.00 untuk memicu birahi tarung yang sehat.',
    bathingGuide:
      'Semprot embun pagi atau sediakan cepuk mandi kecil yang sering digunakan Pleci untuk mandi beramai-ramai.',
    restGuide:
      'Pisahkan antar sangkar saat malam dan tutup dengan krodong tipis agar istirahatnya nyenyak.',
    masteringGuide:
      'Master dengan suara Kenari, Blackthroat, dan Prenjak untuk mengisi materi ngalas serta tembakan buka paruh.',
    competitionGuide:
      'Gunakan sistem cas (tempel dengan pleci lain atau betina) beberapa saat sebelum naik gantangan sesuai karakter masing-masing individu.',
    recommendedSunMinutes: 40,
    recommendedBathFrequency: 'Setiap pagi semprot embun',
  },
  {
    slug: 'prenjak',
    commonName: 'Prenjak',
    scientificName: 'Orthotomus sutorius',
    aliases: ['Cinenen Pisang', 'Common Tailorbird', 'Prenjak Lumut'],
    category: 'Ocehan',
    difficultyLevel: 'Pemula',
    imageUrl: null,
    accentTone: '#40916C',
    characteristics:
      'Burung lincah berukuran kecil dengan suara cetrekan tajam bersahut-sahutan yang sangat efektif untuk memancing semangat burung lain di rumah.',
    careGuide:
      'Gunakan sangkar berjeruji rapat agar burung aman dan nyaman melompat. Rawat kebersihan tangkringan secara berkala.',
    feedingGuide:
      'Voer halus, ulat kandang sebagai pakan favorit harian, kroto bersih, dan serangga kecil seperti semut rangrang.',
    healthGuide:
      'Pastikan sangkar tidak terkena angin malam secara langsung. Perhatikan keaktifan melompat sebagai indikator utama vitalitasnya.',
    sunbathingGuide:
      'Jemur 25-35 menit pada pukul 07.00-08.00 di lokasi yang tenang.',
    bathingGuide:
      'Semprot kabut halus 2-3 kali seminggu saat cuaca cerah dan hangat.',
    restGuide:
      'Tutup sangkar dengan krodong tipis di malam hari agar burung terlindung dari serangga pengganggu.',
    masteringGuide:
      'Prenjak umumnya menjadi burung masteran alami, namun bisa diperkaya variasinya dengan suara Ciblek dan Gelatik.',
    competitionGuide:
      'Meskipun lebih sering menjadi masteran rumahan, penjemuran teratur dan ulat kandang segar menjaga volumenya tetap tajam.',
    recommendedSunMinutes: 30,
    recommendedBathFrequency: '3x seminggu semprot halus',
  },
  {
    slug: 'lovebird',
    commonName: 'Lovebird',
    scientificName: 'Agapornis',
    aliases: ['Burung Cinta', 'LB Kekek', 'Agapornis fischeri'],
    category: 'Ocehan',
    difficultyLevel: 'Pemula',
    imageUrl: '/src/assets/images/bird_lovebird_1795871732138.jpg',
    accentTone: '#C87D32',
    characteristics:
      'Burung paruh bengkok penuh warna dengan karakter suara kekekan panjang berulang dan daya tahan tubuh yang kuat.',
    careGuide:
      'Gunakan sangkar besi kokoh dengan pintu terkunci rapat karena paruhnya sangat kuat. Berikan tangkringan kayu asem atau amplas halus.',
    feedingGuide:
      'Milet putih dan milet merah seimbang, jagung muda manis 2 kali seminggu, kangkung segar secukupnya, dan tulang sotong untuk kalsium.',
    healthGuide:
      'Waspadai infeksi snot (mata bengkak) dan berak kapur jika kandang lembap. Jaga jarak aman dari burung sakit dengan karantina ketat.',
    sunbathingGuide:
      'Jemur pagi 45-60 menit mulai pukul 07.00 untuk membakar lemak berlebih dan meningkatkan durasi kekekan.',
    bathingGuide:
      'Semprot halus hingga agak basah atau sediakan wadah mandi besar 3-4 kali seminggu di pagi hari.',
    restGuide:
      'Krodong malam hari membantu Lovebird lebih tenang dan terbiasa dengan suasana ruangan saat dibawa ke lokasi gantangan.',
    masteringGuide:
      'Putar suara Lovebird durasi panjang, Kenari, atau Cililin secara konsisten saat burung berada di ruang tenang.',
    competitionGuide:
      'Tentukan setelan single atau untulan (pasangan) yang paling cocok bagi burung, lalu atur porsi kangkung dan penjemuran menjelang hari lomba.',
    recommendedSunMinutes: 50,
    recommendedBathFrequency: '3-4x seminggu semprot/cepuk',
  },
  {
    slug: 'anis-merah',
    commonName: 'Anis Merah',
    scientificName: 'Geokichla citrina',
    aliases: ['Punglor Merah', 'Orange-headed Thrush', 'AM'],
    category: 'Petarung',
    difficultyLevel: 'Mahir',
    imageUrl: null,
    accentTone: '#9B4D2B',
    characteristics:
      'Burung elegan berkepala oranye-karat dengan gaya berkicau teler (menggeleng-gelengkan kepala dan sayap bergetar) yang memukau.',
    careGuide:
      'Anis Merah terkenal manja dan mudah macet bunyi jika kaget atau pola rawatnya berubah mendadak. Konsistensi lokasi gantang dan perawatan mutlak diperlukan.',
    feedingGuide:
      'Voer berkualitas, cacing tanah bersih 2-3 ekor setiap 2 hari, buah pepaya atau apel segar, serta jangkrik kecil 2-3 ekor sesuai karakter.',
    healthGuide:
      'Perhatikan kondisi pencernaan dan sensitivitas stres. Hindari suara bising mendadak dan jaga kebersihan dasar sangkar dari sisa buah.',
    sunbathingGuide:
      'Jemur sangat singkat 15-25 menit pada pukul 07.00-07.30. Anis Merah menyukai suasana teduh dan lembap seperti habitat aslinya.',
    bathingGuide:
      'Mandi keramba di pagi atau sore hari (tergantung setelan individu) sangat membantu memancing kondisi teler stabil.',
    restGuide:
      'Gunakan krodong tebal saat malam hari dan biasakan lingkungan rumah yang tenang dan tidak berangin.',
    masteringGuide:
      'Master dengan suara burung bernada merdu dan mengalun seperti Cucak Jenggot, Sikatan Londo, dan Pancawarna.',
    competitionGuide:
      'Jaga ketenangan burung sejak perjalanan ke lomba, tutup krodong rapat sampai sesi mendekati naik gantangan agar teler langsung keluar.',
    recommendedSunMinutes: 20,
    recommendedBathFrequency: 'Setiap hari via keramba',
  },
  {
    slug: 'kolibri',
    commonName: 'Kolibri',
    scientificName: 'Nectariniidae',
    aliases: ['Burung Madu', 'Kolibri Ninja', 'Konin', 'Sogon'],
    category: 'Nektar',
    difficultyLevel: 'Menengah',
    imageUrl: null,
    accentTone: '#1E6091',
    characteristics:
      'Burung pemakan nektar berukuran mungil dengan warna bulu metalik berkilau serta materi suara tembakan tajam berkecepatan tinggi.',
    careGuide:
      'Tidak seperti burung pemakan voer, Kolibri memerlukan cairan nektar bersih yang diganti rutin setiap hari agar tidak fermentasi.',
    feedingGuide:
      'Sediakan nektar buatan higienis (madu murni, kuning telur, sirup/susu formula secukupnya atau nektar pabrikan terpercaya), air putih bersih di cepuk terpisah, dan kroto segar 2-3 kali seminggu.',
    healthGuide:
      'Risiko terbesar adalah nyilet (kurus tajam di dada) atau lidah bengkak akibat nektar basi. Cuci cepuk nektar dengan air hangat setiap hari.',
    sunbathingGuide:
      'Jemur lembut 20-30 menit pagi hari dengan memastikan air minum selalu tersedia.',
    bathingGuide:
      'Sediakan cepuk mandi kecil atau semprot embun halus agar bulu metaliknya tetap bersih dan tidak lengket oleh sisa nektar.',
    restGuide:
      'Krodong pada malam hari di tempat hangat agar metabolisme burung kecil ini tetap terjaga stabil.',
    masteringGuide:
      'Sangat bagus dimaster dengan suara Cililin, Gereja Tarung, Lovebird, dan Tengkek untuk memperkaya roll tembak.',
    competitionGuide:
      'Pastikan kroto bersih tersedia H-1 untuk energi ekstra dan jaga kebersihan bulu dada dari noda nektar sebelum masuk gantangan.',
    recommendedSunMinutes: 25,
    recommendedBathFrequency: 'Setiap pagi cepuk/embun',
  },
];

export async function ensureSpeciesSeeded() {
  const [{ value }] = await db.select({ value: count() }).from(birdSpecies);
  if (Number(value) > 0) {
    return;
  }

  await db
    .insert(birdSpecies)
    .values(
      INITIAL_SPECIES_SEED.map((item) => ({
        ...item,
        isActive: true,
      }))
    )
    .onConflictDoNothing({ target: birdSpecies.slug });
}
