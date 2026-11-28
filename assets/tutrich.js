/* ============ 教程富内容：工具清单 / 编号步骤 / 注意事项 / 配图 / 视频 ============ */
/* 视频均来自哔哩哔哩公开内容，BV 号经官方搜索接口核实存在，点击可页内播放；
   若原作者删除，把该条的 videos 删掉即可，教程主体不受影响。 */

/* 难度 / 预计耗时 / 关联题库关键词（kw：学完测一测的抽题范围） */
const TUT_META = {
  "手持台调频入门":                          { stars: 1, time: "约 10 分钟",  kw: ["亚音","中继","频偏"] },
  "首次 CQ 通联全流程":                      { stars: 1, time: "约 15 分钟",  kw: ["CQ","信号报告","73","呼号"] },
  "中继入网与礼仪":                          { stars: 1, time: "约 10 分钟",  kw: ["中继","礼仪","守听"] },
  "设备开机自检三步":                        { stars: 1, time: "约 5 分钟",   kw: ["驻波","功率","电压"] },
  "写频软件全流程（以常见国产双段手台为例）":  { stars: 2, time: "约 30 分钟",  kw: ["亚音","中继","频偏"] },
  "双段天线选型与更换":                      { stars: 1, time: "约 15 分钟",  kw: ["驻波","天线","增益"] },
  "短波天线架设":                            { stars: 3, time: "约 2 小时",   kw: ["偶极","驻波","电离层"] },
  "驻波检测与调试":                          { stars: 2, time: "约 30 分钟",  kw: ["驻波"] },
  "车台安装全流程（供电/走线/吸盘/驻波实测）": { stars: 3, time: "约 2 小时",   kw: ["驻波","馈线","天线"] },
  "HF 电台首台架设与天调操作":               { stars: 3, time: "约 3 小时",   kw: ["偶极","驻波","天线"] },
  "FT8 首次出联全流程（WSJT-X 配置）":       { stars: 3, time: "约 1 小时",   kw: ["FT8","数字"] },
  "APRS 信标配置与接收":                     { stars: 3, time: "约 1.5 小时", kw: ["APRS","信标"] },
  "OpenWebRX + RTL-SDR 全套搭建":            { stars: 3, time: "约 1.5 小时", kw: ["SDR","软件定义"] },
  "ISS SSTV 图像接收实操":                   { stars: 2, time: "约 30 分钟",  kw: ["SSTV","卫星"] },
  "UFO-10 / IGSO 长期守听方案":              { stars: 3, time: "约 1 小时",   kw: ["卫星","多普勒","轨道"] },
  "自制高增益卫星天线":                      { stars: 3, time: "约 3 小时",   kw: ["八木","天线","偶极"] },
  "KeepTrack 卫星轨迹软件":                  { stars: 1, time: "约 20 分钟",  kw: ["卫星","轨道","过境"] },
  "SDR# 保姆级设置":                         { stars: 2, time: "约 20 分钟",  kw: ["SDR","软件定义","采样"] },
  "日志软件推荐":                            { stars: 1, time: "约 10 分钟" },
  "RTL-SDR 开箱到第一次收卫星云图":          { stars: 2, time: "约 45 分钟",  kw: ["SDR","卫星","接收"] },
  "SatDump 安装与 Meteor LRPT 云图解码":     { stars: 3, time: "约 1 小时",   kw: ["SDR","卫星","LRPT","解码"] },
  "GPredict 安装与多普勒自动追频":           { stars: 2, time: "约 40 分钟",  kw: ["卫星","多普勒","过境","CAT"] },
  "MMSSTV 安装与 ISS SSTV 解码（Windows）":  { stars: 2, time: "约 30 分钟",  kw: ["SSTV","卫星","解码"] },
  "FUNcube Dashboard 安装与 AO-73 遥测解析": { stars: 3, time: "约 45 分钟",  kw: ["遥测","卫星","BPSK"] },
  "广播 DX 与频率扫描技巧":                  { stars: 1, time: "约 30 分钟",  kw: ["DX","短波","电离层"] },
};
function tutStars(n){ return "★".repeat(n) + "☆".repeat(3 - n); }

/* 涉及软件的教程附官方下载链接（2026-11 逐条实测可访问；失效链接请直接更新本表） */
const TUT_DL = {
  "写频软件全流程（以常见国产双段手台为例）": [
    { n: "CH340/CH341 驱动", u: "https://www.wch.cn/downloads/CH341SER_ZIP.html", d: "沁恒官网 · 写频线认不出 COM 口时手动安装" },
  ],
  "FT8 首次出联全流程（WSJT-X 配置）": [
    { n: "WSJT-X 官网", u: "https://wsjtx.github.io/wsjtx/index.html", d: "Win/Mac/Linux · 最新 3.0.1" },
    { n: "WSJT-X 历史版本", u: "https://sourceforge.net/projects/wsjt/files/wsjtx/", d: "SourceForge 官方镜像" },
    { n: "Meinberg NTP", u: "https://www.meinbergglobal.com/english/sw/ntp.htm", d: "Windows 高精度校时（可选）" },
  ],
  "APRS 信标配置与接收": [
    { n: "Direwolf", u: "https://github.com/wb2osz/direwolf/releases", d: "软件 TNC · Win/Linux · GitHub Releases" },
    { n: "APRSdroid", u: "https://aprsdroid.org/download/", d: "安卓 APRS 客户端 · 官网" },
  ],
  "OpenWebRX + RTL-SDR 全套搭建": [
    { n: "OpenWebRX", u: "https://www.openwebrx.de", d: "项目主页与文档" },
    { n: "OpenWebRX 源码", u: "https://github.com/ha7ilm/openwebrx", d: "GitHub · Linux/树莓派部署" },
  ],
  "ISS SSTV 图像接收实操": [
    { n: "Robot36", u: "https://play.google.com/store/apps/details?id=xdsopl.robot36", d: "安卓 SSTV 解码 · Google Play" },
    { n: "SDR++", u: "https://www.sdrpp.org", d: "跨平台 SDR 软件 · 官网" },
  ],
  "UFO-10 / IGSO 长期守听方案": [
    { n: "SDR#", u: "https://airspy.com/download/", d: "Windows SDR 软件 · Airspy 官网" },
    { n: "KeepTrack", u: "https://www.keeptrack.space", d: "网页版 3D 卫星轨迹，浏览器即开即用" },
  ],
  "KeepTrack 卫星轨迹软件": [
    { n: "KeepTrack", u: "https://www.keeptrack.space", d: "网页版，无需安装，浏览器即开即用" },
  ],
  "SDR# 保姆级设置": [
    { n: "SDR#", u: "https://airspy.com/download/", d: "Windows · Airspy 官网下载页" },
    { n: "SDR# x64 直链", u: "https://airspy.com/downloads/sdrsharp-x64.zip", d: "免安装 zip · 64 位" },
  ],
  "日志软件推荐": [
    { n: "Cloudlog", u: "https://www.magicbug.co.uk/cloudlog/", d: "网页云日志 · 开源官方站" },
    { n: "Cloudlog 部署包", u: "https://github.com/magicbug/Cloudlog/releases", d: "自建安装包 · GitHub Releases" },
    { n: "JTDX", u: "https://jtdx.tech/en/", d: "FT8/FT4 自动记日志 · 官网" },
    { n: "QRZ Logbook", u: "https://logbook.qrz.com", d: "QRZ 云日志（需 QRZ 账号）" },
  ],
  "RTL-SDR 开箱到第一次收卫星云图": [
    { n: "SDR#", u: "https://airspy.com/download/", d: "Windows · Airspy 官网" },
    { n: "Zadig", u: "https://zadig.akeo.ie", d: "Windows USB 驱动替换工具" },
    { n: "GQRX", u: "https://gqrx.dk/download", d: "Linux/macOS SDR 软件" },
    { n: "WXtrack", u: "https://www.satsignal.eu/software/wxtrack.htm", d: "Windows 过境预报 + 云图处理" },
    { n: "noaa-apt", u: "https://github.com/martinber/noaa-apt", d: "开源 APT 解码 · WXtoImg 已停更官网失效，推荐此替代" },
  ],
  "SatDump 安装与 Meteor LRPT 云图解码": [
    { n: "SatDump", u: "https://github.com/SatDump/SatDump/releases", d: "Win/Linux/macOS · 最新 1.2.2（satdump.org 暂不稳定，以 GitHub 为准）" },
  ],
  "GPredict 安装与多普勒自动追频": [
    { n: "GPredict 官网", u: "https://gpredict.oz9aec.net/download.php", d: "作者官网 · 源码与文档" },
    { n: "GPredict Windows 版", u: "https://sourceforge.net/projects/gpredict/", d: "SourceForge · Win 安装包（Linux 用 apt install gpredict）" },
  ],
  "MMSSTV 安装与 ISS SSTV 解码（Windows）": [
    { n: "MMSSTV", u: "https://hamsoft.ca/pages/mmsstv.php", d: "v1.13A · HamSoft 官方分发页" },
    { n: "MMSSTV 作者官网", u: "http://je3hht.g1.xrea.com/mmsstv/index.html", d: "JE3HHT · 免安装 zip" },
  ],
  "FUNcube Dashboard 安装与 AO-73 遥测解析": [
    { n: "FUNcube Dashboard", u: "https://download.funcube.org.uk/FUNcube_Dashboard_v1044.msi", d: "AO-73/FUNcube-1 · Windows MSI 官方直链 v1044" },
    { n: "全部型号下载页", u: "https://funcube.org.uk/working-documents/funcube-telemetry-dashboard/", d: "各型号安装器 + 官方指南 PDF" },
  ],
  "广播 DX 与频率扫描技巧": [
    { n: "short-wave.info", u: "https://www.short-wave.info", d: "在线短波广播时间表反查 · 网页工具免安装" },
  ],
};

const TUT_RICH = {  "写频软件全流程（以常见国产双段手台为例）": {
    fig: "writefreq",
    videos: [
      { bv: "BV1YDxX6uE7u", t: "手把手教你电脑写频", a: "LWG老网管", dur: "2:40" },
      { bv: "BV17J41127EV", t: "写频线驱动安装方法", a: "科技小汪", dur: "7:52" },
      { bv: "BV1MpSuBAEzY", t: "泉盛 UV-K1 写频演示", a: "流BD8FOM", dur: "3:46" },
    ],
    notes: [
      "写频线有「假线」：只有电源没有数据线，买回来先用「读取」验证能否读出内容",
      "读不出串口先查驱动（CH340 最常见），再查线材，最后才怀疑机器",
      "差频方向写反是「打不开中继」的头号原因，写完务必按中继表核对",
    ],
    verify: "每个新信道都能正常收发，备份文件可回读",
  },
  "双段天线选型与更换": {
    fig: "sma",
    videos: [
      { bv: "BV1q34y1t7ew", t: "自制单 U 段五单元八木（最简结构）", a: "麦叔星球", dur: "13:34" },
    ],
    notes: [
      "SMA-F 与 SMA-M 买错就白买，拿不准就拍原天线问卖家",
      "拧天线是「顺时针拧下」，与常见螺丝相反，别硬拧",
      "几十块标称「超长高增益」的山寨天线，驻波往往很糟",
    ],
    verify: "驻波 <1.5，收发信号不明显变差，天线拧紧无晃动",
  },
  "车台安装全流程（供电/走线/吸盘/驻波实测）": {
    fig: "carmount",
    videos: [
      { bv: "BV1ee4y1x7Nq", t: "车载电台分体安装走线装车", a: "棒棒的大河", dur: "4:57" },
      { bv: "BV1vW411G7c2", t: "车载电台的选位与安装", a: "老司机出品", dur: "6:06" },
    ],
    notes: [
      "别插点烟器：大功率发射电流大，压降大还容易烧保险",
      "多余馈线绕 20cm 线圈当扼流圈，抑制共模电流",
      "驻波 >2 坚决不发射，先查吸盘位置与鞭杆长度",
    ],
    verify: "常用频段驻波 <1.5，各功率档发射正常，行车无异响",
  },
  "HF 电台首台架设与天调操作": {
    fig: "dipole",
    videos: [
      { bv: "BV1dr4y1b7oU", t: "短波端馈天线安装/科学架设", a: "BI8FFH", dur: "3:06" },
      { bv: "BV1mC411475E", t: "可快速部署的短波临时天线", a: "电波系山猫", dur: "2:54" },
    ],
    notes: [
      "电源功率不够会导致满功率时电压跌落、功放保护",
      "天调只在「该频点」有效，换频率要重新调谐",
      "天线高度 >5m 是关键，天调治不了天线太低",
    ],
    verify: "50W 功率下驻波 <1.5，小功率呼叫能收到回应",
  },
  "FT8 首次出联全流程（WSJT-X 配置）": {
    fig: "ft8",
    videos: [
      { bv: "BV1Wy4y1k7JE", t: "业余无线电 FT8 数据通信入门", a: "成都M哥", dur: "27:23" },
      { bv: "BV1ez411e7qb", t: "跟着台长设置 FT8 通联软件", a: "宅台长", dur: "9:24" },
    ],
    notes: [
      "时间误差 >2 秒基本联不上，先校时再谈其他",
      "FT8 占空比高，功率控制在 30W 以内防烧功放",
      "FT8 用 USB 边带，别选成 LSB 或 FM",
    ],
    verify: "能稳定解码出呼号列表，完成一次 RR73 交换",
  },
  "APRS 信标配置与接收": {
    fig: "aprs",
    videos: [
      { bv: "BV1ru7pz4E2A", t: "APRS 自动位置报告系统详解", a: "里下河玩家0513", dur: "32:56" },
      { bv: "BV13fQVYaESH", t: "搭最简单的 APRS 网关 + 发送信标", a: "BI4TAW的业余无线电", dur: "18:53" },
    ],
    notes: [
      "GPS 没锁定就发信标，位置会在图上乱跳",
      "路径设太长会被网关丢弃，中国区用 WIDE1-1,WIDE2-1",
      "信标间隔别太密，首站 30 分钟一次即可",
    ],
    verify: "aprs.fi 上能看到自己的位置点与状态文本",
  },
  "RTL-SDR 开箱到第一次收卫星云图": {
    fig: "sdrsat",
    videos: [
      { bv: "BV1zb4y1X7qT", t: "如何接收 NOAA 气象卫星云图", a: "成都M哥", dur: "9:53" },
      { bv: "BV1M5NWeJE2Y", t: "RTL-SDR 使用入门（SDR++）", a: "Radio_Bear", dur: "10:11" },
    ],
    notes: [
      "Windows 需用 Zadig 把驱动替换成 WinUSB，否则 SDR# 认不到设备",
      "N 型/SMA 转接头别买错，是新手最常见的卡点",
      "手动 ±3kHz 追多普勒完全够用，先跑通再上自动",
    ],
    verify: "WXtoImg 解出带地图叠加的云图，能看到云系轮廓",
  },
  "广播 DX 与频率扫描技巧": {
    fig: "bandscan",
    videos: [],
    notes: [
      "国际广播停播/迁移频繁，时间表要现查现用",
      "夜间（日落前后到深夜）短波 DX 最佳，白天中波更干净",
      "记录用 SINPO 评级，方便日后对比传播变化",
    ],
    verify: "听到的节目与时间表节目单吻合，或听到台名关键词",
  },
};

/* 教程配图（纯 SVG） */
const TUT_FIGS = {
  writefreq: () => {
    const W = 480, H = 150;
    let s = "";
    const step = (x, t, sub, c) => `<rect x="${x}" y="42" width="96" height="44" rx="8" fill="${c}" stroke="${VZ.grid}"/>` + vzText(x+48, 61, t, 10, "#eef3fa", "middle", "700") + vzText(x+48, 77, sub, 8.5, VZ.axis, "middle");
    s += step(14, "①装驱动", "CH340/COM 口", "rgba(56,182,255,.12)");
    s += step(126, "②读备份", "先读再改", "rgba(56,182,255,.12)");
    s += step(238, "③改信道", "频率/亚音/差频", "rgba(255,176,32,.12)");
    s += step(350, "④写回验证", "PTT 试通", "rgba(46,230,168,.12)");
    [110,222,334].forEach(x => s += `<line x1="${x}" y1="64" x2="${x+14}" y2="64" stroke="#2ee6a8" stroke-width="2"/>`);
    s += vzText(240, 24, "写频四步：驱动 → 备份 → 改参数 → 写回验证", 10.5, "#9fdcff", "middle", "700");
    s += vzText(240, 112, "读不出来 = 线或驱动问题（不是机器坏了）；差频方向写反 = 打不开中继", 9.5, "#ffb020", "middle");
    s += vzText(240, 134, "V 段常见 144–146MHz，U 段常见 430–440MHz；中继频率 = 下行 ± 差频", 9.5, VZ.axis, "middle");
    return vzSvg(W, H, s);
  },
  sma: () => {
    const W = 480, H = 160;
    let s = vzText(240, 22, "SMA 接口两种：买之前先看清" , 10.5, "#9fdcff", "middle", "700");
    // 左：插针（公）
    s += `<circle cx="120" cy="72" r="30" fill="rgba(56,182,255,.10)" stroke="#38b6ff"/>`;
    s += `<circle cx="120" cy="72" r="10" fill="none" stroke="#9fdcff"/>`;
    s += `<line x1="120" y1="72" x2="120" y2="52" stroke="#ffb020" stroke-width="3"/>`;
    s += vzText(120, 118, "SMA-M（内螺纹+插针）", 9.5, "#cfe0f0", "middle", "700");
    s += vzText(120, 134, "常见于手台机身", 8.5, VZ.axis, "middle");
    // 右：孔
    s += `<circle cx="330" cy="72" r="30" fill="rgba(46,230,168,.10)" stroke="#2ee6a8"/>`;
    s += `<circle cx="330" cy="72" r="10" fill="none" stroke="#9fdcff"/>`;
    s += `<circle cx="330" cy="66" r="3" fill="#ff5d7d"/>`;
    s += vzText(330, 118, "SMA-F（外螺纹+插孔）", 9.5, "#cfe0f0", "middle", "700");
    s += vzText(330, 134, "常见于天线端", 8.5, VZ.axis, "middle");
    s += vzText(240, 152, "分清公母再下单；拧天线是顺时针拧下（与螺丝相反）", 9.5, "#ffb020", "middle");
    return vzSvg(W, H, s);
  },
  carmount: () => {
    const W = 480, H = 170;
    let s = `<rect x="40" y="60" width="400" height="70" rx="14" fill="rgba(56,182,255,.07)" stroke="${VZ.grid}"/>`;
    s += `<rect x="70" y="76" width="90" height="38" rx="6" fill="rgba(124,92,255,.15)" stroke="#7c5cff"/>` + vzText(115, 100, "车台主机", 10, "#cfe0f0", "middle", "700");
    s += `<circle cx="240" cy="50" r="9" fill="rgba(255,176,32,.3)" stroke="#ffb020"/>` + vzText(240, 54, "①", 9, "#ffb020", "middle", "700");
    s += vzText(240, 34, "吸盘吸车顶正中（地网最大）", 9, "#ffb020", "middle");
    s += `<line x1="240" y1="59" x2="200" y2="76" stroke="#ffb020" stroke-width="1.4"/>`;
    s += `<line x1="200" y1="60" x2="200" y2="60" stroke="#ffb020"/>`;
    s += `<rect x="180" y="76" width="40" height="38" rx="6" fill="rgba(46,230,168,.14)" stroke="#2ee6a8"/>` + vzText(200, 100, "②", 10, "#2ee6a8", "middle", "700");
    s += `<rect x="230" y="76" width="40" height="38" rx="6" fill="rgba(56,182,255,.14)" stroke="#38b6ff"/>` + vzText(250, 100, "③", 10, "#38b6ff", "middle", "700");
    s += `<rect x="290" y="76" width="70" height="38" rx="6" fill="rgba(255,93,125,.12)" stroke="#ff5d7d"/>` + vzText(325, 100, "④ 驻波表", 9.5, "#cfe0f0", "middle", "700");
    s += [`吸盘天线`, "馈线绕扼流圈", "主机藏座椅下", "测驻波 <1.5"].map((t, i) =>
      vzText(200 + i * 78 - (i > 1 ? 8 : 6), 148, t, 8.5, VZ.axis, "middle")).join("");
    s += vzText(240, 22, "车台安装四步：天线 → 走线 → 主机 → 驻波实测", 10.5, "#9fdcff", "middle", "700");
    s += vzText(240, 166, "别插点烟器：大功率发射电流大，压降大还容易烧保险", 9, "#ffb020", "middle");
    return vzSvg(W, H, s);
  },
  dipole: () => {
    const W = 480, H = 170, y = 70;
    let s = vzText(240, 22, "新手第一副短波天线：偶极（总长 143 ÷ 频率 MHz 米）", 10.5, "#9fdcff", "middle", "700");
    s += `<rect x="76" y="${y-4}" width="120" height="8" rx="3" fill="rgba(255,176,32,.3)" stroke="#ffb020"/>`;
    s += `<rect x="284" y="${y-4}" width="120" height="8" rx="3" fill="rgba(255,176,32,.3)" stroke="#ffb020"/>`;
    s += `<circle cx="240" cy="${y}" r="9" fill="rgba(56,182,255,.2)" stroke="#38b6ff"/>`;
    s += vzText(150, y - 16, "40m 段 ≈ 10 米/臂", 9.5, "#ffb020", "middle") + vzText(344, y - 16, "≈ 10 米/臂", 9.5, "#ffb020", "middle");
    s += vzText(240, y - 18, "中心馈电", 9, "#38b6ff", "middle");
    s += `<line x1="240" y1="${y+9}" x2="240" y2="140" stroke="${VZ.axis}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    s += vzText(252, 152, "50Ω 同轴 → 天调 → 电台", 9, VZ.axis, "start");
    s += `<line x1="60" y1="120" x2="420" y2="120" stroke="${VZ.grid}" stroke-dasharray="3 4"/>`;
    s += vzText(440, 124, "地面", 8.5, VZ.axis, "end");
    s += vzText(240, 160, "架子高度至少离地 5 米，越高越好；天调只能治匹配，治不了天线太低", 9, "#ffb020", "middle");
    return vzSvg(W, H, s);
  },
  ft8: () => {
    const W = 480, H = 150;
    let s = vzText(240, 22, "FT8：15 秒一周期，13 秒发 + 2 秒空", 10.5, "#9fdcff", "middle", "700");
    for (let i = 0; i < 3; i++) {
      const x = 30 + i * 145;
      s += `<rect x="${x}" y="44" width="118" height="26" rx="5" fill="rgba(46,230,168,.18)" stroke="#2ee6a8"/>`;
      s += `<rect x="${x+118}" y="44" width="18" height="26" rx="3" fill="rgba(90,110,140,.25)" stroke="${VZ.grid}"/>`;
      s += vzText(x + 59, 61, i % 2 ? "B 发" : "A 发", 9.5, "#cfe0f0", "middle", "700");
    }
    s += `<line x1="30" y1="86" x2="450" y2="86" stroke="${VZ.axis}"/>`;
    [[30,"0s"],[175,"15s"],[320,"30s"],[450,"45s"]].forEach(([x, t]) => s += `<line x1="${x}" y1="82" x2="${x}" y2="90" stroke="${VZ.axis}"/>` + vzText(x, 100, t, 8.5, VZ.axis));
    s += vzText(240, 122, "对时误差 >2 秒就联不上；功率 30W 以内；用 USB 边带", 9.5, "#ffb020", "middle");
    s += vzText(240, 142, "常用频率 14.074 / 7.074 / 50.313 MHz", 9, VZ.axis, "middle");
    return vzSvg(W, H, s);
  },
  bandscan: () => {
    const W = 480, H = 150;
    let s = vzText(240, 22, "短波广播频段扫描：白天听高频、夜里听低频", 10.5, "#9fdcff", "middle", "700");
    const rows = [["白天", "13m–20m（21–15MHz）", "跨洲远距", "rgba(255,176,32,.14)", "#ffb020"], ["傍晚", "25m–31m（12–9MHz）", "过渡时段最热闹", "rgba(46,230,168,.14)", "#2ee6a8"], ["夜间", "41m–49m（7–6MHz）", "反射强、信号稳", "rgba(56,182,255,.14)", "#38b6ff"]];
    rows.forEach(([k, band, note, c, col], i) => {
      const y = 40 + i * 32;
      s += `<rect x="26" y="${y}" width="428" height="26" rx="6" fill="${c}" stroke="${col}" opacity=".9"/>`;
      s += vzText(46, y + 17, k, 9.5, "#eef3fa", "middle", "700");
      s += vzText(90, y + 17, band, 9.5, col, "start", "700");
      s += vzText(300, y + 17, note, 9, "#cfe0f0", "start");
    });
    s += vzText(240, 142, "记录：UTC 时间 / 频率 / SINPO 评级（如 55444） / 台名与语种", 9, VZ.axis, "middle");
    return vzSvg(W, H, s);
  },
};

/* 富文本渲染：把纯文本教程拆成 工具清单 / 步骤卡片 / 注意事项 / 验证标准 */
function tutRichHTML(title, text){
  const meta = Object.assign({}, TUT_RICH[title] || {}, (typeof TUT_META !== "undefined" && TUT_META[title]) || {},
    (typeof TUT_DL !== "undefined" && TUT_DL[title]) ? { dl: TUT_DL[title] } : {});
  const m = text.match(/^工具清单[：:]([^。]+)。/);
  const tools = m ? m[1].split(/、|,/).map(s => s.trim()).filter(Boolean) : [];
  let rest = m ? text.slice(m[0].length) : text;
  // 拆分「常见坑 / 验证标准」
  const pitM = rest.split(/常见坑[：:]/);
  rest = pitM[0];
  const pit = pitM[1] || "";
  const verM = pit.split(/验证标准[：:]/);
  const pitfalls = (verM[0] || "").split(/[；;]/).map(s => s.replace(/^[，,、\s]+/, "").trim()).filter(s => s.length > 4);
  const verify = (verM[1] || "").trim();

  const steps = [];
  const re = /([①②③④⑤⑥⑦⑧⑨])\s*/g;
  const parts = [];
  let last = 0, mm;
  while ((mm = re.exec(rest)) !== null) {
    if (last < mm.index) parts.push({ type: "text", v: rest.slice(last, mm.index) });
    parts.push({ type: "step", n: mm[1] });
    last = mm.index + mm[0].length;
  }
  if (last < rest.length) parts.push({ type: "text", v: rest.slice(last) });
  let cur = null;
  parts.forEach(p => {
    if (p.type === "step") { cur = { n: p.n, v: "" }; steps.push(cur); }
    else if (cur) cur.v += p.v;
    else if (p.v.trim()) steps.push({ n: "", v: p.v });
  });
  steps.forEach(s => {
    s.v = s.v.trim();
    // 步骤首段做小标题：「装驱动：」→ 标题 + 正文
    // 注意：小标题里不能含圈号（①②…⑧⑨）——正文常引用「工具⑧」「本站工具⑦」，
    // 旧正则会把「工具⑧的『自动定位』拿坐标」当成标题，正文被截成半句。
    const sm = s.v.match(/^([^：:，,。①②③④⑤⑥⑦⑧⑨]{2,10})[：:]\s*/);
    if (sm) { s.head = sm[1]; s.v = s.v.slice(sm[0].length); }
  });

  let html = "";
  if (tools.length) {
    html += `<div class="tut-tools"><span class="tut-tools-lb">工具清单</span>${tools.map(t => `<span class="tool-chip">${t}</span>`).join("")}</div>`;
  }
  if (meta && meta.dl && meta.dl.length) {
    html += `<div class="tut-dl"><b>⬇ 软件下载</b><div class="tut-dl-links">${
      meta.dl.map(x => `<a href="${x.u}" target="_blank" rel="noopener" title="${x.d}">${x.n}</a>`).join("")
    }</div><span class="tut-dl-tip">官方渠道 · 2026-11 实测可访问</span></div>`;
  }
  if (meta && meta.fig && TUT_FIGS[meta.fig]) {
    html += `<div class="tut-fig">${TUT_FIGS[meta.fig]()}</div>`;
  }
  if (steps.length) {
    html += `<div class="tut-steps">${steps.map(s => `
      <div class="tut-step">
        <div class="tut-step-no">${s.n || "·"}</div>
        <div class="tut-step-bd">${s.head ? `<b class="tut-step-h">${s.head}</b>` : ""}<p>${s.v}</p></div>
      </div>`).join("")}</div>`;
  }
  const notesAll = [...(meta && meta.notes ? meta.notes : []), ...pitfalls];
  if (notesAll.length) {
    html += `<div class="tut-notes"><b>⚠ 常见坑</b><ul>${notesAll.map(n => `<li>${n}</li>`).join("")}</ul></div>`;
  }
  if (verify || (meta && meta.verify)) {
    html += `<div class="tut-verify"><b>✓ 验证标准</b><span>${verify || meta.verify}</span></div>`;
  }
  if (meta && meta.videos && meta.videos.length) {
    html += `<div class="tut-videos"><b>▶ 视频跟着做（B 站，点击页内播放）</b><div class="tut-video-list">${
      meta.videos.map(v => `<a class="tut-video" data-bv="${v.bv}" href="https://www.bilibili.com/video/${v.bv}" target="_blank" rel="noopener">
        <span class="tv-play">▶</span><span class="tv-bd"><span class="tv-t">${v.t}</span><span class="tv-m">${v.a} · ${v.dur || ""}</span></span></a>`).join("")
    }</div></div>`;
  }
  if (meta && meta.kw) {
    html += `<div class="tut-goquiz"><button class="btn small tut-quiz-btn" data-kw="${meta.kw.join("|")}">📝 学完测一测 · 相关题专项练习</button><span class="tut-goquiz-tip">按本篇知识点从题库抽题</span></div>`;
  }
  return html;
}

/* 页内播放：点击视频卡片 → 换成 iframe；测一测 → 跳题库抽相关题 */
function tutBindVideos(scope){
  scope.querySelectorAll(".tut-video").forEach(a => {
    a.addEventListener("click", e => {
      e.preventDefault();
      if (a.classList.contains("playing")) return;
      const bv = a.dataset.bv;
      a.classList.add("playing");
      a.innerHTML = `<iframe src="https://player.bilibili.com/player.html?bvid=${bv}&page=1&high_quality=1&danmaku=0&autoplay=0" scrolling="no" frameborder="0" allowfullscreen="true" style="width:100%;aspect-ratio:16/9;border:0;border-radius:8px"></iframe>`;
    });
  });
  scope.querySelectorAll(".tut-quiz-btn").forEach(b => {
    b.addEventListener("click", () => {
      const kw = (b.dataset.kw || "").split("|").filter(Boolean);
      location.hash = "#exam";
      setTimeout(() => { if (typeof window.quizStartKw === "function") window.quizStartKw(kw); }, 60);
    });
  });
}
