// CPU 모델별 제조사 최대 작동 온도(섭씨). 제조사 공식 사양 페이지 값만 넣는다(확인일: CHECKED).
// AMD: https://www.amd.com/en/products/specifications/processors.html 의 "Max. Operating Temperature (Tjmax)" 열
// Intel: 제품별 사양 페이지(Package Specifications)의 TJUNCTION 또는 Max Operating Temperature
// t가 null이면 공식 표가 비어 있거나 칩 온도와 비교할 수 없는 값(6세대 데스크톱의 TCASE)만 있는 모델이다. 추정값을 넣지 않는다.
// k: d=데스크톱, m=노트북·모바일. 임베디드(E·TE·HE 등)와 PRO·제온·에픽 제품은 수록하지 않았다.
// 표를 고친 뒤에는 node scripts/build-cpu-temps-page.mjs 로 cpu-temperature-limits.html의 표를 다시 만든다.
(function (root) {
  "use strict";
  var CHECKED = "2026-12-13";
  var GROUPS = [
    { v: "AMD", k: "d", s: "라이젠 AI 400 (AM5)", t: 95, m: "Ryzen AI 7 450G|Ryzen AI 7 450GE|Ryzen AI 5 440G|Ryzen AI 5 440GE|Ryzen AI 5 435G|Ryzen AI 5 435GE" },
    { v: "AMD", k: "d", s: "라이젠 9000 (AM5)", t: 95, m: "Ryzen 9 9950X|Ryzen 9 9950X3D|Ryzen 9 9950X3D2|Ryzen 9 9900X|Ryzen 9 9900X3D|Ryzen 7 9850X3D|Ryzen 7 9800X3D|Ryzen 7 9700F|Ryzen 7 9700X|Ryzen 5 9600|Ryzen 5 9600X|Ryzen 5 9500F" },
    { v: "AMD", k: "d", s: "라이젠 8000 (AM5)", t: 95, m: "Ryzen 7 8705G|Ryzen 7 8700F|Ryzen 7 8700G|Ryzen 7 8695F|Ryzen 7 8695G|Ryzen 5 8605G|Ryzen 5 8600G|Ryzen 5 8595G|Ryzen 5 8505G|Ryzen 5 8505GE|Ryzen 5 8500G|Ryzen 5 8500GE|Ryzen 5 8495G|Ryzen 5 8495GE|Ryzen 5 8400F|Ryzen 5 8395F|Ryzen 3 8305G|Ryzen 3 8305GE|Ryzen 3 8300G|Ryzen 3 8300GE|Ryzen 3 8295GE" },
    { v: "AMD", k: "d", s: "라이젠 7000 (AM5)", t: 95, m: "Ryzen 9 7950X|Ryzen 9 7900|Ryzen 9 7900X|Ryzen 7 7700|Ryzen 7 7700X|Ryzen 5 7600|Ryzen 5 7600X|Ryzen 5 7500|Ryzen 5 7500F|Ryzen 5 7400|Ryzen 5 7400F" },
    { v: "AMD", k: "d", s: "라이젠 7000 (AM5)", t: 89, m: "Ryzen 9 7950X3D|Ryzen 9 7900X3D|Ryzen 7 7800X3D|Ryzen 7 7700X3D|Ryzen 5 7600X3D|Ryzen 5 7500X3D" },
    { v: "AMD", k: "d", s: "라이젠 5000 (AM4)", t: 95, m: "Ryzen 9 5900|Ryzen 7 5800|Ryzen 7 5705G|Ryzen 7 5705GE|Ryzen 7 5700|Ryzen 7 5700G|Ryzen 7 5700GE|Ryzen 5 5605G|Ryzen 5 5605GE|Ryzen 5 5600F|Ryzen 5 5600G|Ryzen 5 5600GE|Ryzen 5 5600GT|Ryzen 5 5600T|Ryzen 5 5600X|Ryzen 5 5600XT|Ryzen 5 5500F|Ryzen 5 5500GT|Ryzen 3 5305G|Ryzen 3 5305GE|Ryzen 3 5300G|Ryzen 3 5300GE" },
    { v: "AMD", k: "d", s: "라이젠 5000 (AM4)", t: 90, m: "Ryzen 9 5950X|Ryzen 9 5900X|Ryzen 9 5900XT|Ryzen 7 5800X|Ryzen 7 5800X3D|Ryzen 7 5800XT|Ryzen 7 5700X|Ryzen 7 5700X3D|Ryzen 5 5600|Ryzen 5 5600X3D|Ryzen 5 5500|Ryzen 5 5500X3D" },
    { v: "AMD", k: "d", s: "라이젠 4000 (AM4)", t: 95, m: "Ryzen 7 4700G|Ryzen 7 4700GE|Ryzen 7 4700LE|Ryzen 5 4600G|Ryzen 5 4600GE|Ryzen 5 4500|Ryzen 3 4300G|Ryzen 3 4300GE|Ryzen 3 4100" },
    { v: "AMD", k: "d", s: "라이젠 3000 (AM4)", t: 95, m: "Ryzen 9 3950X|Ryzen 9 3900|Ryzen 9 3900X|Ryzen 9 3900XT|Ryzen 7 3800X|Ryzen 7 3800XT|Ryzen 7 3700X|Ryzen 5 3600|Ryzen 5 3600X|Ryzen 5 3600XT|Ryzen 5 3500|Ryzen 5 3400G|Ryzen 5 3400GE|Ryzen 3 3200G|Ryzen 3 3200GE" },
    { v: "AMD", k: "d", s: "라이젠 3000 (AM4)", t: null, m: "Ryzen 3 3300X|Ryzen 3 3100" },
    { v: "AMD", k: "d", s: "라이젠 2000 (AM4)", t: 95, m: "Ryzen 7 2700|Ryzen 7 2700E|Ryzen 5 2600|Ryzen 5 2600E|Ryzen 5 2600X|Ryzen 5 2500X|Ryzen 5 2400G|Ryzen 5 2400GE|Ryzen 3 2300X|Ryzen 3 2200G|Ryzen 3 2200GE" },
    { v: "AMD", k: "d", s: "라이젠 2000 (AM4)", t: 85, m: "Ryzen 7 2700X" },
    { v: "AMD", k: "d", s: "라이젠 1000 (AM4)", t: 95, m: "Ryzen 7 1800X|Ryzen 7 1700|Ryzen 7 1700X|Ryzen 5 1600|Ryzen 5 1600X|Ryzen 5 1500X|Ryzen 5 1400|Ryzen 3 1300X|Ryzen 3 1200" },
    { v: "AMD", k: "d", s: "라이젠 스레드리퍼 9000 (sTR5)", t: 95, m: "Ryzen Threadripper 9980X|Ryzen Threadripper 9970X|Ryzen Threadripper 9960X" },
    { v: "AMD", k: "d", s: "라이젠 스레드리퍼 7000 (sTR5)", t: 95, m: "Ryzen Threadripper 7980X|Ryzen Threadripper 7970X|Ryzen Threadripper 7960X" },
    { v: "AMD", k: "d", s: "라이젠 스레드리퍼 3000 (sTRX4)", t: 95, m: "Ryzen Threadripper 3990X|Ryzen Threadripper 3970X|Ryzen Threadripper 3960X" },
    { v: "AMD", k: "d", s: "라이젠 스레드리퍼 2000 (sTR4)", t: 68, m: "Ryzen Threadripper 2990WX|Ryzen Threadripper 2970WX|Ryzen Threadripper 2950X|Ryzen Threadripper 2920X" },
    { v: "AMD", k: "d", s: "라이젠 스레드리퍼 1000 (sTR4)", t: 68, m: "Ryzen Threadripper 1950X|Ryzen Threadripper 1920X|Ryzen Threadripper 1900X" },
    { v: "AMD", k: "d", s: "애슬론 300 (AM4)", t: 95, m: "Athlon 320GE|Athlon 300GE" },
    { v: "AMD", k: "d", s: "애슬론 200 (AM4)", t: 95, m: "Athlon 240GE|Athlon 220GE|Athlon 200GE" },
    { v: "AMD", k: "d", s: "애슬론 3000 (AM4)", t: 95, m: "Athlon Gold 3150G|Athlon Gold 3150GE|Athlon Silver 3050GE|Athlon 3000G" },
    { v: "AMD", k: "m", s: "라이젠 400", t: 100, m: "Ryzen 7 449|Ryzen 5 439" },
    { v: "AMD", k: "m", s: "라이젠 AI 400", t: 100, m: "Ryzen AI 9 HX 475|Ryzen AI 9 HX 470|Ryzen AI 9 465|Ryzen AI 7 450|Ryzen AI 7 445|Ryzen AI 5 435|Ryzen AI 5 430" },
    { v: "AMD", k: "m", s: "라이젠 AI 300", t: 100, m: "Ryzen AI 9 HX 375|Ryzen AI 9 HX 370|Ryzen AI 9 365|Ryzen AI 7 350|Ryzen AI 7 345|Ryzen AI 5 340|Ryzen AI 5 330" },
    { v: "AMD", k: "m", s: "라이젠 AI Max 300", t: 100, m: "Ryzen AI Max+ 395|Ryzen AI Max+ 392|Ryzen AI Max 390|Ryzen AI Max+ 388|Ryzen AI Max 385" },
    { v: "AMD", k: "m", s: "라이젠 200", t: 100, m: "Ryzen 9 270|Ryzen 7 260|Ryzen 7 253|Ryzen 7 250|Ryzen 7 249|Ryzen 7 217|Ryzen 5 240|Ryzen 5 230|Ryzen 5 225|Ryzen 5 224|Ryzen 5 220|Ryzen 5 216|Ryzen 3 210|Ryzen 3 205" },
    { v: "AMD", k: "m", s: "라이젠 100", t: 100, m: "Ryzen 7 156|Ryzen 5 126" },
    { v: "AMD", k: "m", s: "라이젠 100", t: 95, m: "Ryzen 7 170|Ryzen 7 160|Ryzen 5 150|Ryzen 5 130|Ryzen 3 110" },
    { v: "AMD", k: "m", s: "라이젠 100", t: null, m: "Ryzen 9 180|Ryzen 7 165|Ryzen 7 155|Ryzen 5 125" },
    { v: "AMD", k: "m", s: "라이젠 10", t: null, m: "Ryzen 5 40|Ryzen 3 30" },
    { v: "AMD", k: "m", s: "라이젠 Z2", t: null, m: "Ryzen AI Z2 Extreme|Ryzen Z2|Ryzen Z2 A|Ryzen Z2 Extreme|Ryzen Z2 Go" },
    { v: "AMD", k: "m", s: "라이젠 Z1", t: null, m: "Ryzen Z1|Ryzen Z1 Extreme" },
    { v: "AMD", k: "m", s: "라이젠 9000", t: 100, m: "Ryzen 9 9955HX|Ryzen 9 9955HX3D|Ryzen 9 9850HX" },
    { v: "AMD", k: "m", s: "라이젠 8000", t: 100, m: "Ryzen 9 8945HS|Ryzen 9 8945HX|Ryzen 9 8940HX|Ryzen 7 8845HS|Ryzen 7 8840HS|Ryzen 7 8840HX|Ryzen 7 8840U|Ryzen 7 8745HS|Ryzen 7 8745HX|Ryzen 5 8645HS|Ryzen 5 8640HS|Ryzen 5 8640U|Ryzen 5 8540U|Ryzen 3 8440U" },
    { v: "AMD", k: "m", s: "라이젠 7000", t: 100, m: "Ryzen 9 7945HX|Ryzen 9 7940HS|Ryzen 9 7940HX|Ryzen 9 7845HX|Ryzen 7 7840HS|Ryzen 7 7840HX|Ryzen 7 7840U|Ryzen 7 7745HX|Ryzen Ryzen 7 7445HS|Ryzen 5 7645HX|Ryzen 5 7640HS|Ryzen 5 7640U|Ryzen 5 7545U|Ryzen 5 7540U|Ryzen 3 7440U" },
    { v: "AMD", k: "m", s: "라이젠 7000", t: 95, m: "Ryzen 7 7736U|Ryzen 7 7735HS|Ryzen 7 7735U|Ryzen 7 7730U|Ryzen 7 7435HS|Ryzen 5 7535HS|Ryzen 5 7535U|Ryzen 5 7533HS|Ryzen 5 7530U|Ryzen 5 7430U|Ryzen 5 7235HS|Ryzen 3 7335U|Ryzen 3 7330U" },
    { v: "AMD", k: "m", s: "라이젠 7000", t: 89, m: "Ryzen 9 7945HX3D" },
    { v: "AMD", k: "m", s: "라이젠 7000", t: null, m: "Ryzen 5 7525U|Ryzen 5 7520C|Ryzen 5 7520U|Ryzen 3 7320C|Ryzen 3 7320U" },
    { v: "AMD", k: "m", s: "라이젠 6000", t: 95, m: "Ryzen 9 6980HS|Ryzen 9 6980HX|Ryzen 9 6900HS|Ryzen 9 6900HX|Ryzen 7 6800H|Ryzen 7 6800HS|Ryzen 7 6800U|Ryzen 5 6600H|Ryzen 5 6600HS|Ryzen 5 6600U" },
    { v: "AMD", k: "m", s: "라이젠 5000", t: 105, m: "Ryzen 9 5980HS|Ryzen 9 5980HX|Ryzen 9 5900HS|Ryzen 9 5900HX|Ryzen 7 5800H|Ryzen 7 5800HS|Ryzen 7 5800U|Ryzen 7 5700U|Ryzen 5 5600H|Ryzen 5 5600HS|Ryzen 5 5600U|Ryzen 5 5560U|Ryzen 5 5500H|Ryzen 5 5500U|Ryzen 3 5400U|Ryzen 3 5300U" },
    { v: "AMD", k: "m", s: "라이젠 5000", t: 95, m: "Ryzen 7 5825C|Ryzen 7 5825U|Ryzen 5 5625C|Ryzen 5 5625U|Ryzen 3 5425C|Ryzen 3 5425U|Ryzen 3 5125C" },
    { v: "AMD", k: "m", s: "라이젠 4000", t: 105, m: "Ryzen 9 4900H|Ryzen 9 4900HS|Ryzen 7 4980U|Ryzen 7 4800H|Ryzen 7 4800HS|Ryzen 7 4800U|Ryzen 7 4700U|Ryzen 5 4680U|Ryzen 5 4600H|Ryzen 5 4600U|Ryzen 5 4500U|Ryzen 3 4300U" },
    { v: "AMD", k: "m", s: "라이젠 3000", t: 105, m: "Ryzen 7 3780U|Ryzen 7 3750H|Ryzen 7 3700C|Ryzen 7 3700U|Ryzen 5 3580U|Ryzen 5 3550H|Ryzen 5 3501U|Ryzen 5 3500C|Ryzen 5 3500U|Ryzen 5 3450U|Ryzen 3 3350U|Ryzen 3 3300U|Ryzen 3 3250C|Ryzen 3 3200U|Ryzen 3 3100U" },
    { v: "AMD", k: "m", s: "라이젠 3000", t: 95, m: "Ryzen 3 3250U" },
    { v: "AMD", k: "m", s: "라이젠 2000", t: 95, m: "Ryzen 7 2800H|Ryzen 7 2700U|Ryzen 5 2600H|Ryzen 5 2500U|Ryzen 3 2300U|Ryzen 3 2200U" },
    { v: "AMD", k: "m", s: "애슬론 300", t: 105, m: "Athlon 300U" },
    { v: "AMD", k: "m", s: "애슬론 10 시리즈", t: null, m: "Athlon Gold 20|Athlon Silver 10" },
    { v: "AMD", k: "m", s: "애슬론 7000", t: null, m: "Athlon Gold 7220C|Athlon Gold 7220U|Athlon Silver 7120C|Athlon Silver 7120U" },
    { v: "AMD", k: "m", s: "애슬론 3000", t: 95, m: "Athlon Gold 3150C|Athlon Gold 3150U|Athlon Silver 3050C|Athlon Silver 3050U" },
    { v: "AMD", k: "m", s: "애슬론 3000", t: null, m: "Athlon Silver 3050e" },
    { v: "Intel", k: "d", s: "Core Ultra 시리즈 2(Core Ultra 200)", t: 105, m: "Core Ultra 9 285|Core Ultra 9 285K|Core Ultra 9 285T|Core Ultra 7 270K Plus|Core Ultra 7 265|Core Ultra 7 265F|Core Ultra 7 265K|Core Ultra 7 265KF|Core Ultra 7 265T|Core Ultra 7 260K|Core Ultra 5 250K Plus|Core Ultra 5 250KF Plus|Core Ultra 5 245|Core Ultra 5 245K|Core Ultra 5 245KF|Core Ultra 5 245T|Core Ultra 5 235|Core Ultra 5 235A|Core Ultra 5 235T|Core Ultra 5 235TA|Core Ultra 5 225|Core Ultra 5 225F|Core Ultra 5 225T" },
    { v: "Intel", k: "d", s: "14세대 코어", t: 100, m: "Core i9-14900|Core i9-14900F|Core i9-14900K|Core i9-14900KF|Core i9-14900KS|Core i9-14900T|Core i7-14700|Core i7-14700F|Core i7-14700K|Core i7-14700KF|Core i7-14700T|Core i5-14600|Core i5-14600K|Core i5-14600KF|Core i5-14600T|Core i5-14500|Core i5-14500T|Core i5-14400|Core i5-14400F|Core i5-14400T|Core i3-14100|Core i3-14100F|Core i3-14100T" },
    { v: "Intel", k: "d", s: "13세대 코어", t: 100, m: "Core i9-13900|Core i9-13900F|Core i9-13900K|Core i9-13900KF|Core i9-13900KS|Core i9-13900T|Core i7-13700|Core i7-13700F|Core i7-13700K|Core i7-13700KF|Core i7-13700T|Core i5-13600|Core i5-13600K|Core i5-13600KF|Core i5-13600T|Core i5-13500|Core i5-13500T|Core i5-13400|Core i5-13400F|Core i5-13400T|Core i3-13100|Core i3-13100F|Core i3-13100T" },
    { v: "Intel", k: "d", s: "12세대 코어", t: 100, m: "Core i9-12900|Core i9-12900F|Core i9-12900K|Core i9-12900KF|Core i9-12900T|Core i7-12700|Core i7-12700F|Core i7-12700K|Core i7-12700KF|Core i7-12700T|Core i5-12600|Core i5-12600K|Core i5-12600KF|Core i5-12600T|Core i5-12500|Core i5-12500T|Core i5-12400|Core i5-12400F|Core i5-12400T|Core i3-12300|Core i3-12300T|Core i3-12100|Core i3-12100F|Core i3-12100T" },
    { v: "Intel", k: "d", s: "12세대 코어", t: 90, m: "Core i9-12900KS" },
    { v: "Intel", k: "d", s: "11세대 코어", t: 100, m: "Core i9-11900|Core i9-11900F|Core i9-11900K|Core i9-11900KF|Core i9-11900T|Core i7-11700|Core i7-11700F|Core i7-11700K|Core i7-11700KF|Core i7-11700T|Core i5-11600|Core i5-11600K|Core i5-11600KF|Core i5-11600T|Core i5-11500|Core i5-11500T|Core i5-11400|Core i5-11400F|Core i5-11400T" },
    { v: "Intel", k: "d", s: "10세대 코어", t: 100, m: "Core i9-10900|Core i9-10900F|Core i9-10900K|Core i9-10900KF|Core i9-10900T|Core i9-10850K|Core i7-10700|Core i7-10700F|Core i7-10700K|Core i7-10700KF|Core i7-10700T|Core i5-10600|Core i5-10600K|Core i5-10600KF|Core i5-10600T|Core i5-10505|Core i5-10500|Core i5-10500T|Core i5-10400|Core i5-10400F|Core i5-10400T|Core i3-10325|Core i3-10320|Core i3-10305|Core i3-10305T|Core i3-10300|Core i3-10300T|Core i3-10105|Core i3-10105F|Core i3-10105T|Core i3-10100|Core i3-10100F|Core i3-10100T" },
    { v: "Intel", k: "d", s: "9세대 코어", t: 100, m: "Core i9-9900|Core i9-9900K|Core i9-9900KF|Core i9-9900KS|Core i9-9900T|Core i7-9700|Core i7-9700F|Core i7-9700K|Core i7-9700KF|Core i7-9700T|Core i5-9600|Core i5-9600K|Core i5-9600KF|Core i5-9600T|Core i5-9500|Core i5-9500F|Core i5-9500T|Core i5-9400|Core i5-9400F|Core i5-9400T|Core i3-9350K|Core i3-9350KF|Core i3-9320|Core i3-9300|Core i3-9100|Core i3-9100F" },
    { v: "Intel", k: "d", s: "9세대 코어", t: 82, m: "Core i3-9300T|Core i3-9100T" },
    { v: "Intel", k: "d", s: "8세대 코어", t: 100, m: "Core i7-8700|Core i7-8700K|Core i7-8700T|Core i7-8086K|Core i5-8600|Core i5-8600K|Core i5-8600T|Core i5-8500|Core i5-8500T|Core i5-8400|Core i5-8400T|Core i3-8350K|Core i3-8300|Core i3-8100" },
    { v: "Intel", k: "d", s: "8세대 코어", t: 82, m: "Core i3-8300T|Core i3-8100T" },
    { v: "Intel", k: "d", s: "7세대 코어", t: 100, m: "Core i7-7700|Core i7-7700K|Core i5-7600|Core i5-7600K|Core i5-7500|Core i5-7400|Core i3-7350K|Core i3-7320|Core i3-7300|Core i3-7100" },
    { v: "Intel", k: "d", s: "7세대 코어", t: 92, m: "Core i3-7300T|Core i3-7100T" },
    { v: "Intel", k: "d", s: "7세대 코어", t: 80, m: "Core i7-7700T|Core i5-7600T|Core i5-7500T|Core i5-7400T" },
    { v: "Intel", k: "d", s: "6세대 코어", t: null, m: "Core i7-6785R|Core i7-6700|Core i7-6700K|Core i7-6700T|Core i5-6685R|Core i5-6600|Core i5-6600K|Core i5-6600T|Core i5-6585R|Core i5-6500|Core i5-6500T|Core i5-6402P|Core i5-6400|Core i5-6400T|Core i3-6320|Core i3-6300|Core i3-6300T|Core i3-6100|Core i3-6100T|Core i3-6098P" },
    { v: "Intel", k: "d", s: "인텔 프로세서 300·U300", t: 100, m: "Processor 300|Processor 300T" },
    { v: "Intel", k: "m", s: "Core Ultra 시리즈 3", t: 100, m: "Core Ultra X9 388H|Core Ultra 9 386H|Core Ultra X9 378H|Core Ultra X7 368H|Core Ultra 7 366H|Core Ultra 7 365|Core Ultra X7 358H|Core Ultra X7 358HR|Core Ultra 7 356H|Core Ultra 7 355|Core Ultra 5 338H|Core Ultra 5 336H|Core Ultra 5 335|Core Ultra 5 332|Core Ultra 5 325|Core Ultra 5 322" },
    { v: "Intel", k: "m", s: "Core Ultra 시리즈 2(Core Ultra 200)", t: 110, m: "Core Ultra 9 285H|Core Ultra 7 265H|Core Ultra 7 265U|Core Ultra 7 255H|Core Ultra 7 255U|Core Ultra 5 235H|Core Ultra 5 235U|Core Ultra 5 235UA|Core Ultra 5 225H|Core Ultra 5 225U" },
    { v: "Intel", k: "m", s: "Core Ultra 시리즈 2(Core Ultra 200)", t: 105, m: "Core Ultra 9 290HX Plus|Core Ultra 9 285HX|Core Ultra 9 275HX|Core Ultra 7 270HX Plus|Core Ultra 7 265HX|Core Ultra 7 255HX|Core Ultra 7 251HX|Core Ultra 5 245HX|Core Ultra 5 235HX" },
    { v: "Intel", k: "m", s: "Core Ultra 시리즈 2(Core Ultra 200)", t: 100, m: "Core Ultra 9 288V|Core Ultra 7 268V|Core Ultra 7 266V|Core Ultra 7 258V|Core Ultra 7 256V|Core Ultra 5 238V|Core Ultra 5 236V|Core Ultra 5 228V|Core Ultra 5 226V" },
    { v: "Intel", k: "m", s: "Core Ultra 시리즈 1", t: 110, m: "Core Ultra 9 185H|Core Ultra 7 165H|Core Ultra 7 165U|Core Ultra 7 164U|Core Ultra 7 155H|Core Ultra 7 155U|Core Ultra 5 135H|Core Ultra 5 135U|Core Ultra 5 134U|Core Ultra 5 125H|Core Ultra 5 125U" },
    { v: "Intel", k: "m", s: "Core(Ultra 없음) 시리즈 3", t: 100, m: "Core 7 360|Core 7 350|Core 5 330|Core 5 320|Core 5 315|Core 3 304" },
    { v: "Intel", k: "m", s: "Core(Ultra 없음) 시리즈 2", t: 100, m: "Core 7 250H|Core 7 250U|Core 7 240H|Core 5 220H|Core 5 220U|Core 5 210H|Core 9 270H" },
    { v: "Intel", k: "m", s: "Core(Ultra 없음) 시리즈 1", t: 100, m: "Core 7 150U|Core 5 120U|Core 3 100U" },
    { v: "Intel", k: "m", s: "14세대 코어", t: 100, m: "Core i9-14900HX|Core i7-14700HX|Core i7-14650HX|Core i5-14500HX|Core i5-14450HX" },
    { v: "Intel", k: "m", s: "13세대 코어", t: 100, m: "Core i9-13980HX|Core i9-13950HX|Core i9-13905H|Core i9-13900H|Core i9-13900HK|Core i9-13900HX|Core i7-13850HX|Core i7-13800H|Core i7-13705H|Core i7-13700H|Core i7-13700HX|Core i7-13650HX|Core i7-13620H|Core i7-1370P|Core i7-1365U|Core i7-1360P|Core i7-1355U|Core i5-13600H|Core i5-13600HX|Core i5-13505H|Core i5-13500H|Core i5-13500HX|Core i5-13450HX|Core i5-13420H|Core i5-1350P|Core i5-1345U|Core i5-1340P|Core i5-1335U|Core i5-1334U|Core i3-1315U|Core i3-1305U" },
    { v: "Intel", k: "m", s: "12세대 코어", t: 100, m: "Core i9-12950HX|Core i9-12900H|Core i9-12900HK|Core i9-12900HX|Core i7-12850HX|Core i7-12800H|Core i7-12800HX|Core i7-12700H|Core i7-12650H|Core i7-12650HX|Core i7-1280P|Core i7-1270P|Core i7-1265U|Core i7-1260P|Core i7-1260U|Core i7-1255U|Core i7-1250U|Core i5-12600H|Core i5-12600HX|Core i5-12500H|Core i5-12450H|Core i5-12450HX|Core i5-1250P|Core i5-1245U|Core i5-1240P|Core i5-1240U|Core i5-1235U|Core i5-1230U|Core i3-1220P|Core i3-1215U|Core i3-1210U" },
    { v: "Intel", k: "m", s: "11세대 코어", t: 100, m: "Core i9-11980HK|Core i9-11950H|Core i9-11900H|Core i7-11800H|Core i7-11600H|Core i7-11390H|Core i7-11375H|Core i7-11370H|Core i7-1195G7|Core i7-1185G7|Core i7-1180G7|Core i7-1165G7|Core i7-1160G7|Core i5-11500H|Core i5-11400H|Core i5-11320H|Core i5-11300H|Core i5-11260H|Core i5-1155G7|Core i5-1145G7|Core i5-1140G7|Core i5-1135G7|Core i5-1130G7|Core i3-1125G4|Core i3-1120G4|Core i3-1115G4|Core i3-1110G4" },
    { v: "Intel", k: "m", s: "11세대 코어", t: null, m: "Core i7-11850H" },
    { v: "Intel", k: "m", s: "10세대 코어", t: 100, m: "Core i9-10980HK|Core i9-10885H|Core i7-10875H|Core i7-10870H|Core i7-10850H|Core i7-10810U|Core i7-10750H|Core i7-10710U|Core i7-10610U|Core i7-10510U|Core i7-1065G7|Core i5-10500H|Core i5-10400H|Core i5-10310U|Core i5-10300H|Core i5-10210U|Core i5-10200H|Core i5-1035G1|Core i5-1035G4|Core i5-1035G7|Core i3-10110U|Core i3-10100Y|Core i3-1005G1" },
    { v: "Intel", k: "m", s: "10세대 코어", t: null, m: "Core i7-10510Y|Core i5-10310Y|Core i5-10210Y|Core i3-10110Y" },
    { v: "Intel", k: "m", s: "9세대 코어", t: 100, m: "Core i9-9980HK|Core i9-9880H|Core i7-9850H|Core i7-9750H|Core i7-9750HF|Core i5-9400H|Core i5-9300H|Core i5-9300HF" },
    { v: "Intel", k: "m", s: "8세대 코어", t: 100, m: "Core i9-8950HK|Core i7-8850H|Core i7-8809G|Core i7-8750H|Core i7-8709G|Core i7-8706G|Core i7-8705G|Core i7-8700B|Core i7-8665U|Core i7-8650U|Core i7-8569U|Core i7-8565U|Core i7-8559U|Core i7-8557U|Core i7-8550U|Core i5-8500B|Core i5-8400B|Core i5-8400H|Core i5-8365U|Core i5-8350U|Core i5-8305G|Core i5-8300H|Core i5-8279U|Core i5-8269U|Core i5-8265U|Core i5-8260U|Core i5-8259U|Core i5-8257U|Core i5-8250U|Core i5-8200Y|Core i3-8145U|Core i3-8140U|Core i3-8130U|Core i3-8109U|Core i3-8100B|Core i3-8100H" },
    { v: "Intel", k: "m", s: "8세대 코어", t: null, m: "Core i7-8500Y|Core i5-8210Y" },
    { v: "Intel", k: "m", s: "7세대 코어", t: 100, m: "Core i7-7920HQ|Core i7-7820HK|Core i7-7820HQ|Core i7-7700HQ|Core i7-7660U|Core i7-7600U|Core i7-7567U|Core i7-7560U|Core i7-7500U|Core i7-7Y75|Core i5-7440HQ|Core i5-7360U|Core i5-7300HQ|Core i5-7300U|Core i5-7287U|Core i5-7267U|Core i5-7260U|Core i5-7200U|Core i5-7Y54|Core i5-7Y57|Core i3-7167U|Core i3-7130U|Core i3-7100H|Core i3-7100U|Core i3-7020U" },
    { v: "Intel", k: "m", s: "6세대 코어", t: 100, m: "Core i7-6970HQ|Core i7-6920HQ|Core i7-6870HQ|Core i7-6820HK|Core i7-6820HQ|Core i7-6770HQ|Core i7-6700HQ|Core i7-6660U|Core i7-6650U|Core i7-6600U|Core i7-6567U|Core i7-6560U|Core i7-6500U|Core i5-6440HQ|Core i5-6360U|Core i5-6350HQ|Core i5-6300HQ|Core i5-6300U|Core i5-6287U|Core i5-6267U|Core i5-6260U|Core i5-6200U|Core i3-6167U|Core i3-6157U|Core i3-6100H|Core i3-6100U|Core i3-6006U" },
    { v: "Intel", k: "m", s: "인텔 프로세서 300·U300", t: 100, m: "Processor U303L|Processor U302L|Processor U301L|Processor U300|Processor U300L" },
    { v: "Intel", k: "m", s: "인텔 N 시리즈", t: 105, m: "Core 3 N355|Core 3 N350|Core i3-N305|Core i3-N300|Processor N250|Processor N200|Processor N150|Processor N100|Processor N97" }
  ].map(function (g) { return { maker: g.v, kind: g.k, series: g.s, t: g.t, models: g.m.split("|") }; });

  // 6세대 데스크톱: 공식 페이지에 케이스 표면 온도(TCASE)만 있어 센서의 코어 온도와 직접 비교할 수 없다.
  var TCASE_SERIES = "6세대 코어";

  var norm = function (value) {
    return String(value || "").toLowerCase()
      .replace(/\((?:r|tm|c)\)|[®™]/g, " ")
      .replace(/\b(?:processor|cpu|amd)\b/g, " ")
      .replace(/(i[3579])\s+(?=[\dn])/g, "$1-")
      .replace(/\s+/g, " ").trim();
  };
  var MODELS = [];
  GROUPS.forEach(function (g) {
    g.models.forEach(function (name) {
      var key = norm(name);
      if (/^Processor /.test(name)) key = "intel " + key;
      MODELS.push({ name: g.maker + " " + name, key: key, t: g.t, maker: g.maker, kind: g.kind, series: g.series, tcaseOnly: g.t === null && g.maker === "Intel" && g.series === TCASE_SERIES && g.kind === "d" });
    });
  });
  var BY_LENGTH = MODELS.slice().sort(function (a, b) { return b.key.length - a.key.length; });

  // 로그·작업 관리자에 나온 전체 이름("AMD Ryzen 7 7800X3D 8-Core Processor", "Intel(R) Core(TM) i7-14700K")에서 모델을 찾는다.
  // 글자가 하나라도 다른 모델(7800X3D와 7800X 등)은 다른 제품이므로 비슷한 이름으로 대신하지 않는다.
  var find = function (value) {
    var text = " " + norm(value) + " ";
    for (var i = 0; i < BY_LENGTH.length; i++) {
      var at = text.indexOf(" " + BY_LENGTH[i].key);
      if (at < 0) continue;
      var next = text.charAt(at + 1 + BY_LENGTH[i].key.length);
      var rest = text.slice(at + 1 + BY_LENGTH[i].key.length);
      if (/[a-z0-9+-]/.test(next) || /^ plus\b/.test(rest)) continue;
      return BY_LENGTH[i];
    }
    return null;
  };
  // 공식값이 있는 모델만 돌려준다(로그 분석용).
  var lookup = function (value) { var hit = value ? find(value) : null; return hit && hit.t ? hit : null; };
  var squash = function (value) { return norm(value).replace(/[\s-]/g, ""); };
  var search = function (query, limit) {
    var q = squash(query);
    if (q.length < 2) return [];
    var hits = MODELS.filter(function (m) { return squash(m.name).indexOf(q) >= 0; });
    hits.sort(function (a, b) { return (squash(a.name).slice(-q.length) === q ? 0 : 1) - (squash(b.name).slice(-q.length) === q ? 0 : 1) || a.name.length - b.name.length; });
    return hits.slice(0, limit || 12);
  };
  root.ITSVC_CpuTemps = { checked: CHECKED, groups: GROUPS, models: MODELS, find: find, lookup: lookup, search: search };
})(typeof window !== "undefined" ? window : globalThis);
