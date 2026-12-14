/* The Taipei Metro: the six lines the six ACICC books ride, their stations, and which station each lesson is.
   Our own schematic redraw (plan/design/gen/metro/metro_data.py): x and y are map units (y down), never traced from the
   official map. Names and codes are Taipei Metro's own. METRO_LINES[i] is line --l(i+1) and ACICC Book i+1.
   Lesson word counts are not kept here: the app counts them from the installed deck, so they always match it. */

interface MetroLine {
  /** Taipei Metro's line code: R, G, BL, O, Y, BR */
  code: string;
  /** 淡水信義線 */
  zh: string;
  /** Tamsui-Xinyi Line */
  en: string;
  /** the line's Hanzi in the square at each end of the line: 紅 */
  short: string;
  /** fill and text on paper, light mode; the same in css/base.css (--lN, --lN-tx) */
  fill: string;
  text: string;
  /** fill and text on paper, dark mode */
  fillDark: string;
  textDark: string;
  /** text on the fill is ink, not white, in light mode (the light fills: orange, yellow, brown) */
  inkOn: boolean;
}

interface MetroStation {
  zh: string;
  en: string;
  /** every code the station has, one per line through it: ["R10", "BL12"] */
  codes: string[];
  /** place on our schematic map, map units, y down */
  x: number;
  y: number;
  /** where its name goes: n s e w ne nw se sw */
  side: string;
}

/** a route point: a station id, or a bend [x, y] between stations */
type MetroPoint = string | [number, number];

interface MetroBook {
  /** the line's code */
  line: string;
  /** one station id per lesson, in lesson order (strict line order) */
  stations: string[];
  /** the book's lesson titles, one per lesson */
  titles: string[];
}

const METRO_LINES: MetroLine[] = [
  { code: "R", zh: "淡水信義線", en: "Tamsui-Xinyi Line", short: "紅", fill: "#E3002C", text: "#C8102E", fillDark: "#F0324B", textDark: "#FF5468", inkOn: false },
  { code: "G", zh: "松山新店線", en: "Songshan-Xindian Line", short: "綠", fill: "#008659", text: "#007A50", fillDark: "#16A673", textDark: "#2BB583", inkOn: false },
  { code: "BL", zh: "板南線", en: "Bannan Line", short: "藍", fill: "#0070BD", text: "#005FA3", fillDark: "#2F8FDB", textDark: "#4DA3E8", inkOn: false },
  { code: "O", zh: "中和新蘆線", en: "Zhonghe-Xinlu Line", short: "橘", fill: "#F8B61C", text: "#8F5F00", fillDark: "#F8B61C", textDark: "#F8B61C", inkOn: true },
  { code: "Y", zh: "環狀線", en: "Circular Line", short: "黃", fill: "#FFDB00", text: "#7A5E00", fillDark: "#FFDB00", textDark: "#FFDB00", inkOn: true },
  { code: "BR", zh: "文湖線", en: "Wenhu Line", short: "棕", fill: "#C48C31", text: "#8A5E10", fillDark: "#D29C45", textDark: "#E0B060", inkOn: true },
];

const METRO_STATIONS: Record<string, MetroStation> = {
  tamsui: { zh: "淡水", en: "Tamsui", codes: ["R28"], x: 230, y: 0, side: "w" },
  hongshulin: { zh: "紅樹林", en: "Hongshulin", codes: ["R27"], x: 265, y: 35, side: "w" },
  zhuwei: { zh: "竹圍", en: "Zhuwei", codes: ["R26"], x: 300, y: 70, side: "w" },
  guandu: { zh: "關渡", en: "Guandu", codes: ["R25"], x: 335, y: 105, side: "w" },
  zhongyi: { zh: "忠義", en: "Zhongyi", codes: ["R24"], x: 370, y: 140, side: "w" },
  fuxinggang: { zh: "復興崗", en: "Fuxinggang", codes: ["R23"], x: 405, y: 175, side: "w" },
  beitou: { zh: "北投", en: "Beitou", codes: ["R22"], x: 440, y: 210, side: "w" },
  xinbeitou: { zh: "新北投", en: "Xinbeitou", codes: ["R22A"], x: 480, y: 170, side: "e" },
  qiyan: { zh: "奇岩", en: "Qiyan", codes: ["R21"], x: 440, y: 250, side: "w" },
  qilian: { zh: "唭哩岸", en: "Qilian", codes: ["R20"], x: 440, y: 290, side: "w" },
  shipai: { zh: "石牌", en: "Shipai", codes: ["R19"], x: 440, y: 330, side: "w" },
  mingde: { zh: "明德", en: "Mingde", codes: ["R18"], x: 440, y: 370, side: "w" },
  zhishan: { zh: "芝山", en: "Zhishan", codes: ["R17"], x: 440, y: 410, side: "w" },
  shilin: { zh: "士林", en: "Shilin", codes: ["R16"], x: 440, y: 450, side: "w" },
  jiantan: { zh: "劍潭", en: "Jiantan", codes: ["R15"], x: 440, y: 490, side: "e" },
  yuanshan: { zh: "圓山", en: "Yuanshan", codes: ["R14"], x: 440, y: 530, side: "e" },
  minquanw: { zh: "民權西路", en: "Minquan W. Rd.", codes: ["R13", "O11"], x: 440, y: 575, side: "nw" },
  shuanglian: { zh: "雙連", en: "Shuanglian", codes: ["R12"], x: 440, y: 615, side: "w" },
  zhongshan: { zh: "中山", en: "Zhongshan", codes: ["R11", "G14"], x: 440, y: 660, side: "ne" },
  taipeimain: { zh: "台北車站", en: "Taipei Main Station", codes: ["R10", "BL12"], x: 440, y: 710, side: "sw" },
  ntuh: { zh: "台大醫院", en: "NTU Hospital", codes: ["R09"], x: 440, y: 755, side: "e" },
  cks: { zh: "中正紀念堂", en: "Chiang Kai-shek Memorial Hall", codes: ["R08", "G10"], x: 440, y: 805, side: "sw" },
  dongmen: { zh: "東門", en: "Dongmen", codes: ["R07", "O06"], x: 510, y: 805, side: "ne" },
  daanpark: { zh: "大安森林公園", en: "Daan Park", codes: ["R06"], x: 590, y: 805, side: "s" },
  daan: { zh: "大安", en: "Daan", codes: ["R05", "BR09"], x: 670, y: 805, side: "ne" },
  xinyianhe: { zh: "信義安和", en: "Xinyi Anhe", codes: ["R04"], x: 750, y: 805, side: "s" },
  taipei101: { zh: "台北101/世貿", en: "Taipei 101/World Trade Center", codes: ["R03"], x: 830, y: 805, side: "n" },
  xiangshan: { zh: "象山", en: "Xiangshan", codes: ["R02"], x: 910, y: 805, side: "s" },
  guangci: { zh: "廣慈/奉天宮", en: "Guangci/Fengtian Temple", codes: ["R01"], x: 975, y: 805, side: "n" },
  xindian: { zh: "新店", en: "Xindian", codes: ["G01"], x: 590, y: 1235, side: "e" },
  xindiando: { zh: "新店區公所", en: "Xindian District Office", codes: ["G02"], x: 590, y: 1190, side: "e" },
  qizhang: { zh: "七張", en: "Qizhang", codes: ["G03"], x: 590, y: 1145, side: "e" },
  xiaobitan: { zh: "小碧潭", en: "Xiaobitan", codes: ["G03A"], x: 535, y: 1145, side: "w" },
  dapinglin: { zh: "大坪林", en: "Dapinglin", codes: ["G04", "Y07"], x: 590, y: 1090, side: "e" },
  jingmei: { zh: "景美", en: "Jingmei", codes: ["G05"], x: 590, y: 1045, side: "e" },
  wanlong: { zh: "萬隆", en: "Wanlong", codes: ["G06"], x: 550, y: 985, side: "e" },
  gongguan: { zh: "公館", en: "Gongguan", codes: ["G07"], x: 515, y: 950, side: "e" },
  taipower: { zh: "台電大樓", en: "Taipower Building", codes: ["G08"], x: 480, y: 915, side: "e" },
  guting: { zh: "古亭", en: "Guting", codes: ["G09", "O05"], x: 440, y: 875, side: "w" },
  xiaonanmen: { zh: "小南門", en: "Xiaonanmen", codes: ["G11"], x: 405, y: 770, side: "w" },
  ximen: { zh: "西門", en: "Ximen", codes: ["G12", "BL11"], x: 370, y: 710, side: "sw" },
  beimen: { zh: "北門", en: "Beimen", codes: ["G13"], x: 370, y: 660, side: "nw" },
  songjiang: { zh: "松江南京", en: "Songjiang Nanjing", codes: ["G15", "O08"], x: 510, y: 660, side: "ne" },
  nanjingfx: { zh: "南京復興", en: "Nanjing Fuxing", codes: ["G16", "BR11"], x: 610, y: 660, side: "se" },
  arena: { zh: "台北小巨蛋", en: "Taipei Arena", codes: ["G17"], x: 690, y: 660, side: "n" },
  nanjingsm: { zh: "南京三民", en: "Nanjing Sanmin", codes: ["G18"], x: 770, y: 660, side: "s" },
  songshan: { zh: "松山", en: "Songshan", codes: ["G19"], x: 850, y: 660, side: "n" },
  nanshijiao: { zh: "南勢角", en: "Nanshijiao", codes: ["O01"], x: 290, y: 1025, side: "w" },
  jingan: { zh: "景安", en: "Jingan", codes: ["O02", "Y11"], x: 320, y: 995, side: "sw" },
  yongan: { zh: "永安市場", en: "Yongan Market", codes: ["O03"], x: 360, y: 955, side: "w" },
  dingxi: { zh: "頂溪", en: "Dingxi", codes: ["O04"], x: 400, y: 915, side: "w" },
  zxxinsheng: { zh: "忠孝新生", en: "Zhongxiao Xinsheng", codes: ["BL14", "O07"], x: 510, y: 710, side: "ne" },
  xingtian: { zh: "行天宮", en: "Xingtian Temple", codes: ["O09"], x: 510, y: 620, side: "w" },
  zhongshanes: { zh: "中山國小", en: "Zhongshan Elementary School", codes: ["O10"], x: 510, y: 575, side: "n" },
  daqiaotou: { zh: "大橋頭", en: "Daqiaotou", codes: ["O12"], x: 370, y: 575, side: "n" },
  taipeibridge: { zh: "台北橋", en: "Taipei Bridge", codes: ["O13"], x: 335, y: 610, side: "s" },
  cailiao: { zh: "菜寮", en: "Cailiao", codes: ["O14"], x: 285, y: 610, side: "n" },
  sanchong: { zh: "三重", en: "Sanchong", codes: ["O15"], x: 235, y: 610, side: "s" },
  xianse: { zh: "先嗇宮", en: "Xianse Temple", codes: ["O16"], x: 185, y: 610, side: "n" },
  touqianzhuang: { zh: "頭前庄", en: "Touqianzhuang", codes: ["O17", "Y18"], x: 130, y: 610, side: "nw" },
  xinzhuang: { zh: "新莊", en: "Xinzhuang", codes: ["O18"], x: 80, y: 610, side: "s" },
  fujen: { zh: "輔大", en: "Fu Jen University", codes: ["O19"], x: 30, y: 610, side: "n" },
  danfeng: { zh: "丹鳳", en: "Danfeng", codes: ["O20"], x: -20, y: 610, side: "s" },
  huilong: { zh: "迴龍", en: "Huilong", codes: ["O21"], x: -70, y: 610, side: "n" },
  sanchonges: { zh: "三重國小", en: "Sanchong Elementary School", codes: ["O50"], x: 335, y: 540, side: "w" },
  sanhe: { zh: "三和國中", en: "Sanhe Junior High School", codes: ["O51"], x: 300, y: 505, side: "w" },
  stignatius: { zh: "徐匯中學", en: "St. Ignatius High School", codes: ["O52"], x: 265, y: 470, side: "w" },
  sanmin: { zh: "三民高中", en: "Sanmin Senior High School", codes: ["O53"], x: 230, y: 435, side: "w" },
  luzhou: { zh: "蘆洲", en: "Luzhou", codes: ["O54"], x: 195, y: 400, side: "w" },
  dingpu: { zh: "頂埔", en: "Dingpu", codes: ["BL01"], x: -80, y: 920, side: "w" },
  yongning: { zh: "永寧", en: "Yongning", codes: ["BL02"], x: -45, y: 885, side: "w" },
  tucheng: { zh: "土城", en: "Tucheng", codes: ["BL03"], x: -10, y: 850, side: "w" },
  haishan: { zh: "海山", en: "Haishan", codes: ["BL04"], x: 25, y: 815, side: "w" },
  fareastern: { zh: "亞東醫院", en: "Far Eastern Hospital", codes: ["BL05"], x: 60, y: 780, side: "w" },
  fuzhong: { zh: "府中", en: "Fuzhong", codes: ["BL06"], x: 95, y: 745, side: "w" },
  banqiao: { zh: "板橋", en: "Banqiao", codes: ["BL07", "Y16"], x: 130, y: 710, side: "sw" },
  xinpu: { zh: "新埔", en: "Xinpu", codes: ["BL08"], x: 190, y: 710, side: "s" },
  jiangzicui: { zh: "江子翠", en: "Jiangzicui", codes: ["BL09"], x: 250, y: 710, side: "n" },
  longshan: { zh: "龍山寺", en: "Longshan Temple", codes: ["BL10"], x: 310, y: 710, side: "s" },
  shandao: { zh: "善導寺", en: "Shandao Temple", codes: ["BL13"], x: 475, y: 710, side: "s" },
  zxfuxing: { zh: "忠孝復興", en: "Zhongxiao Fuxing", codes: ["BL15", "BR10"], x: 610, y: 710, side: "sw" },
  zxdunhua: { zh: "忠孝敦化", en: "Zhongxiao Dunhua", codes: ["BL16"], x: 680, y: 710, side: "s" },
  sysmemorial: { zh: "國父紀念館", en: "Sun Yat-sen Memorial Hall", codes: ["BL17"], x: 750, y: 710, side: "n" },
  cityhall: { zh: "市政府", en: "Taipei City Hall", codes: ["BL18"], x: 820, y: 710, side: "s" },
  yongchun: { zh: "永春", en: "Yongchun", codes: ["BL19"], x: 890, y: 710, side: "n" },
  houshanpi: { zh: "後山埤", en: "Houshanpi", codes: ["BL20"], x: 960, y: 710, side: "s" },
  kunyang: { zh: "昆陽", en: "Kunyang", codes: ["BL21"], x: 1030, y: 710, side: "n" },
  nangang: { zh: "南港", en: "Nangang", codes: ["BL22"], x: 1100, y: 710, side: "s" },
  nangangex: { zh: "南港展覽館", en: "Nangang Exhibition Center", codes: ["BL23", "BR24"], x: 1170, y: 710, side: "se" },
  zoo: { zh: "動物園", en: "Taipei Zoo", codes: ["BR01"], x: 870, y: 1145, side: "e" },
  muzha: { zh: "木柵", en: "Muzha", codes: ["BR02"], x: 830, y: 1105, side: "e" },
  wanfangc: { zh: "萬芳社區", en: "Wanfang Community", codes: ["BR03"], x: 790, y: 1065, side: "e" },
  wanfangh: { zh: "萬芳醫院", en: "Wanfang Hospital", codes: ["BR04"], x: 750, y: 1025, side: "e" },
  xinhai: { zh: "辛亥", en: "Xinhai", codes: ["BR05"], x: 710, y: 985, side: "e" },
  linguang: { zh: "麟光", en: "Linguang", codes: ["BR06"], x: 670, y: 945, side: "e" },
  liuzhangli: { zh: "六張犁", en: "Liuzhangli", codes: ["BR07"], x: 670, y: 900, side: "e" },
  techbldg: { zh: "科技大樓", en: "Technology Building", codes: ["BR08"], x: 670, y: 855, side: "e" },
  zhongshanjh: { zh: "中山國中", en: "Zhongshan Junior High School", codes: ["BR12"], x: 610, y: 615, side: "e" },
  songshanair: { zh: "松山機場", en: "Songshan Airport", codes: ["BR13"], x: 610, y: 570, side: "e" },
  dazhi: { zh: "大直", en: "Dazhi", codes: ["BR14"], x: 610, y: 525, side: "w" },
  jiannan: { zh: "劍南路", en: "Jiannan Rd.", codes: ["BR15"], x: 690, y: 460, side: "n" },
  xihu: { zh: "西湖", en: "Xihu", codes: ["BR16"], x: 760, y: 460, side: "s" },
  gangqian: { zh: "港墘", en: "Gangqian", codes: ["BR17"], x: 830, y: 460, side: "n" },
  wende: { zh: "文德", en: "Wende", codes: ["BR18"], x: 900, y: 460, side: "s" },
  neihu: { zh: "內湖", en: "Neihu", codes: ["BR19"], x: 970, y: 460, side: "n" },
  dahu: { zh: "大湖公園", en: "Dahu Park", codes: ["BR20"], x: 1040, y: 460, side: "s" },
  huzhou: { zh: "葫洲", en: "Huzhou", codes: ["BR21"], x: 1110, y: 460, side: "n" },
  donghu: { zh: "東湖", en: "Donghu", codes: ["BR22"], x: 1170, y: 520, side: "e" },
  nangangsp: { zh: "南港軟體園區", en: "Nangang Software Park", codes: ["BR23"], x: 1170, y: 600, side: "e" },
  shisizhang: { zh: "十四張", en: "Shisizhang", codes: ["Y08"], x: 525, y: 1090, side: "s" },
  xiulang: { zh: "秀朗橋", en: "Xiulang Bridge", codes: ["Y09"], x: 460, y: 1090, side: "s" },
  jingping: { zh: "景平", en: "Jingping", codes: ["Y10"], x: 367, y: 1042, side: "w" },
  zhonghe: { zh: "中和", en: "Zhonghe", codes: ["Y12"], x: 257, y: 932, side: "e" },
  qiaohe: { zh: "橋和", en: "Qiaohe", codes: ["Y13"], x: 193, y: 868, side: "e" },
  zhongyuan: { zh: "中原", en: "Zhongyuan", codes: ["Y14"], x: 130, y: 805, side: "e" },
  banxin: { zh: "板新", en: "Banxin", codes: ["Y15"], x: 130, y: 757, side: "e" },
  xinpuminsheng: { zh: "新埔民生", en: "Xinpu Minsheng", codes: ["Y17"], x: 130, y: 660, side: "w" },
  xingfu: { zh: "幸福", en: "Xingfu", codes: ["Y19"], x: 130, y: 565, side: "w" },
  ntip: { zh: "新北產業園區", en: "New Taipei Industrial Park", codes: ["Y20"], x: 130, y: 520, side: "n" },
};

/** each line's paths: the main line first, then any branch, which starts at the station it leaves from */
const METRO_ROUTES: Record<string, MetroPoint[][]> = {
  R: [
    ["tamsui", "hongshulin", "zhuwei", "guandu", "zhongyi", "fuxinggang", "beitou", "qiyan", "qilian", "shipai", "mingde", "zhishan", "shilin", "jiantan", "yuanshan", "minquanw", "shuanglian", "zhongshan", "taipeimain", "ntuh", "cks", "dongmen", "daanpark", "daan", "xinyianhe", "taipei101", "xiangshan", "guangci"],
    ["beitou", "xinbeitou"],
  ],
  G: [
    ["xindian", "xindiando", "qizhang", "dapinglin", "jingmei", [590, 1025], "wanlong", "gongguan", "taipower", "guting", "cks", "xiaonanmen", [370, 735], "ximen", "beimen", "zhongshan", "songjiang", "nanjingfx", "arena", "nanjingsm", "songshan"],
    ["qizhang", "xiaobitan"],
  ],
  BL: [
    ["dingpu", "yongning", "tucheng", "haishan", "fareastern", "fuzhong", "banqiao", "xinpu", "jiangzicui", "longshan", "ximen", "taipeimain", "shandao", "zxxinsheng", "zxfuxing", "zxdunhua", "sysmemorial", "cityhall", "yongchun", "houshanpi", "kunyang", "nangang", "nangangex"],
  ],
  O: [
    ["nanshijiao", "jingan", "yongan", "dingxi", "guting", "dongmen", "zxxinsheng", "songjiang", "xingtian", "zhongshanes", "minquanw", "daqiaotou", "taipeibridge", "cailiao", "sanchong", "xianse", "touqianzhuang", "xinzhuang", "fujen", "danfeng", "huilong"],
    ["daqiaotou", "sanchonges", "sanhe", "stignatius", "sanmin", "luzhou"],
  ],
  Y: [
    ["dapinglin", "shisizhang", "xiulang", [415, 1090], "jingping", "jingan", "zhonghe", "qiaohe", "zhongyuan", "banxin", "banqiao", "xinpuminsheng", "touqianzhuang", "xingfu", "ntip"],
  ],
  BR: [
    ["zoo", "muzha", "wanfangc", "wanfangh", "xinhai", "linguang", "liuzhangli", "techbldg", "daan", [610, 745], "zxfuxing", "nanjingfx", "zhongshanjh", "songshanair", "dazhi", [610, 520], [670, 460], "jiannan", "xihu", "gangqian", "wende", "neihu", "dahu", "huzhou", [1170, 460], "donghu", "nangangsp", "nangangex"],
  ],
};

/** ACICC Book N is METRO_BOOKS[N - 1] (metro-stations-draft.md, kleo OK'd) */
const METRO_BOOKS: MetroBook[] = [
  {
    line: "R",
    stations: ["tamsui", "hongshulin", "beitou", "shilin", "jiantan", "yuanshan", "zhongshan", "taipeimain", "cks", "dongmen", "daanpark", "daan", "taipei101", "xiangshan", "guangci"],
    titles: ["歡迎你來臺灣！", "我的家人", "週末做什麼？", "請問一共多少錢？", "牛肉麵真好吃", "他們學校在山上", "早上九點去KTV", "坐火車去臺南", "放假去哪裡玩？", "臺灣的水果很好吃", "我要租房子", "你在臺灣學多久的中文？", "生日快樂", "天氣這麼冷！", "我很不舒服"],
  },
  {
    line: "G",
    stations: ["xindian", "qizhang", "dapinglin", "jingmei", "wanlong", "gongguan", "taipower", "guting", "cks", "ximen", "beimen", "zhongshan", "songjiang", "arena", "songshan"],
    titles: ["請問，到師大怎麼走？", "還是坐捷運吧！", "你的中文進步了！", "我打工，我教法文", "吃喜酒", "我打算搬到學校附近", "垃圾車來了！", "學功夫", "那個城市好漂亮", "歡迎到我家來包餃子", "台灣好玩的地方真多", "怎麼吃才健康？", "我的手機掉了", "我要開始找工作了", "過春節"],
  },
  {
    line: "BL",
    stations: ["nangangex", "cityhall", "sysmemorial", "zxdunhua", "zxfuxing", "taipeimain", "ximen", "longshan", "banqiao", "fareastern", "tucheng", "dingpu"],
    titles: ["開學了", "八折起", "外套帶了沒有？", "我愛台灣的人情味", "現在流行什麼？", "到鄉下住一晚！", "我最親的家「人」", "我想做自己", "網購時代", "我住院了", "台灣故事", "我要去投票"],
  },
  {
    line: "O",
    stations: ["huilong", "fujen", "xinzhuang", "xianse", "sanchong", "taipeibridge", "daqiaotou", "xingtian", "zxxinsheng", "dongmen", "guting", "nanshijiao"],
    titles: ["十七歲還是二十五歲？", "眼睛、耳朵的饗宴", "雲端科技", "床該擺哪裡？", "有夢最美", "天搖地動", "大學生的事", "他們的選擇", "再談台灣故事", "應徵", "文化、種族的大熔爐", "期待美好的未來"],
  },
  {
    line: "Y",
    stations: ["dapinglin", "shisizhang", "jingan", "zhonghe", "zhongyuan", "banxin", "banqiao", "xinpuminsheng", "touqianzhuang", "ntip"],
    titles: ["言論自由的界線", "關於基改食品", "整型好不好", "傳統與現代", "代理孕母", "死刑的存廢", "增富人稅", "難民問題", "有核到底可不可？", "同性婚姻合法化"],
  },
  {
    line: "BR",
    stations: ["nangangex", "nangangsp", "dahu", "neihu", "songshanair", "zxfuxing", "daan", "techbldg", "muzha", "zoo"],
    titles: ["職校教育", "科技與生活", "舞蹈藝術", "做人心法", "國際語言", "貓熊角色", "感情世界", "奧運黑洞", "鄉關何處", "智慧與能力"],
  },
];

/** a lesson as a station: what the ticket, the route, the practice header and the stamps show */
interface MetroStop {
  /** station id in METRO_STATIONS */
  id: string;
  zh: string;
  en: string;
  /** the station's real code on this line: R15 */
  code: string;
  /** the code split for the tag: R over 15 */
  head: string;
  num: string;
  /** the app's own number: 紅05 (line Hanzi and the lesson number) */
  no: string;
  /** the lesson's title, 歡迎你來臺灣！ */
  title: string;
  /** the station at the end of the line in the direction you ride */
  to: MetroStation;
  /** the book's line, 0-5 */
  li: number;
  /** lesson number, 1-based */
  n: number;
}

/** "B1L05" (a lesson group of an ACICC book) → its station, or null for other decks and lessons past the line */
function metroStop(g: string | undefined): MetroStop | null {
  const m = /^B(\d+)L(\d+)/i.exec(g || "");
  if (!m) {
    return null;
  }
  return metroStopAt(+m[1] - 1, +m[2]);
}

function metroStopAt(li: number, n: number): MetroStop | null {
  const b = METRO_BOOKS[li];
  const id = b ? b.stations[n - 1] : undefined;
  if (!b || !id) {
    return null;
  }
  const l = METRO_LINES[li];
  const s = METRO_STATIONS[id];
  // the code on this line: "BL15", not the "BR10" of the same station; R must not match "BR"
  const code = s.codes.find(c => new RegExp("^" + l.code + "\\d").test(c)) || s.codes[0];
  return {
    id,
    zh: s.zh,
    en: s.en,
    code,
    head: l.code,
    num: code.slice(l.code.length),
    no: l.short + String(n).padStart(2, "0"),
    title: b.titles[n - 1] || "",
    to: METRO_STATIONS[b.stations[b.stations.length - 1]],
    li,
    n,
  };
}

/** how big a station's Chinese name may be, as a factor for --sz: it never breaks over two lines (no 忠孝復 / 興), so
    long names shrink a step instead (5 characters: 88%, 6 or more: 76%); the English goes on its own line when it
    doesn't fit beside */
function stopSize(zh: string): string {
  const n = [...zh].length;
  return n <= 4 ? "1" : n === 5 ? ".88" : ".76";
}

/* a station's code tag, as on the map: the line's letters over the number, in a box with the line colour */
const stopTag = (s: MetroStop, cls = "") => '<span class="tag' + (cls ? " " + cls : "") + '" aria-hidden="true"><i>' + s.head + "</i><b>" + s.num + "</b></span>";
/* the Chinese name at a size that keeps it on one line (stopSize), with its English beside or under it */
function stopName(el: Element, s: MetroStop | null, fallback: string) {
  el.textContent = "";
  const zh = document.createElement("b");
  zh.lang = "zh-TW";
  zh.className = "st-zh";
  zh.textContent = s ? s.zh : fallback;
  if (s) {
    zh.style.setProperty("--sz", stopSize(s.zh));
  }
  el.append(zh);
  if (s) {
    const en = document.createElement("span");
    en.className = "st-en";
    en.textContent = s.en;
    el.append(" ", en);
  }
}
