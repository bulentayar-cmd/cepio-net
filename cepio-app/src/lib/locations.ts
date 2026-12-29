export const LOCATIONS: Record<string, string[]> = {
  "İstanbul": ["Kadıköy", "Üsküdar", "Şişli", "Beşiktaş", "Kartal", "Maltepe", "Fatih", "Ataşehir"],
  "Ankara": ["Çankaya", "Yenimahalle", "Keçiören", "Etimesgut"],
  "İzmir": ["Konak", "Karşıyaka", "Bornova", "Buca"],
  "Bursa": ["Nilüfer", "Osmangazi", "Yıldırım"],
  "Antalya": ["Muratpaşa", "Kepez", "Konyaaltı"],
  "Adana": ["Seyhan", "Çukurova"],
  "Gaziantep": ["Şehitkamil", "Şahinbey"],
  "Konya": ["Selçuklu", "Meram"],
  "Eskişehir": ["Tepebaşı", "Odunpazarı"],
  "Trabzon": ["Ortahisar"],
  "Kocaeli": ["İzmit", "Gebze"],
  "Mersin": ["Yenişehir", "Mezitli"],
};

const EXTRA_CITIES = [
  "Adıyaman","Afyonkarahisar","Ağrı","Aksaray","Amasya","Ardahan","Artvin","Aydın","Balıkesir","Bartın","Batman","Bayburt","Bilecik","Bingöl","Bitlis","Bolu","Burdur","Çanakkale","Çankırı","Çorum","Denizli","Diyarbakır","Düzce","Edirne","Elazığ","Erzincan","Erzurum","Giresun","Gümüşhane","Hakkari","Hatay","Iğdır","Isparta","Kahramanmaraş","Karabük","Karaman","Kars","Kastamonu","Kayseri","Kırıkkale","Kırklareli","Kırşehir","Kilis","Kütahya","Malatya","Manisa","Mardin","Muğla","Muş","Nevşehir","Niğde","Ordu","Osmaniye","Rize","Sakarya","Samsun","Şanlıurfa","Siirt","Sinop","Şırnak","Sivas","Tekirdağ","Tokat","Tunceli","Uşak","Van","Yalova","Yozgat","Zonguldak",
];

for (const city of EXTRA_CITIES) {
  if (!LOCATIONS[city]) LOCATIONS[city] = ["Merkez"];
}

export const CITIES = Object.keys(LOCATIONS);