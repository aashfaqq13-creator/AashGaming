# Rough gaming performance scores. GPUs: GTX 1060 6GB ~ 100. CPUs: Core i5-8400 ~ 100.
GPUS = """
Intel HD Graphics 3000:3|Intel HD Graphics 4000:5|Intel HD Graphics 4600:7|Intel HD Graphics 520:8|Intel HD Graphics 530:9|Intel HD Graphics 620:9
Intel UHD Graphics 620:12|Intel UHD Graphics 630:12|Intel UHD Graphics 730:13|Intel UHD Graphics 770:15|Intel Iris Xe Graphics:28|Intel Iris Plus Graphics:14
AMD Radeon Vega 8:25|AMD Radeon Vega 11:30|AMD Radeon 680M:55|AMD Radeon 780M:70
GeForce 8800 GT:6|GeForce 9800 GT:7|GeForce GT 240:5|GeForce GT 430:4|GeForce GT 440:5|GeForce GT 520:3|GeForce GT 630:8|GeForce GT 640:10|GeForce GT 710:5|GeForce GT 730:8|GeForce GT 1030:25
GeForce GTS 450:12|GeForce GTX 260:9|GeForce GTX 275:11|GeForce GTX 280:11|GeForce GTX 285:12|GeForce GTX 460:18|GeForce GTX 470:22|GeForce GTX 480:25|GeForce GTX 550 Ti:15|GeForce GTX 560:20|GeForce GTX 560 Ti:22|GeForce GTX 570:28|GeForce GTX 580:32
GeForce GTX 650:20|GeForce GTX 650 Ti:28|GeForce GTX 650 Ti Boost:33|GeForce GTX 660:38|GeForce GTX 660 Ti:42|GeForce GTX 670:47|GeForce GTX 680:52|GeForce GTX 690:70
GeForce GTX 750:26|GeForce GTX 750 Ti:30|GeForce GTX 760:45|GeForce GTX 770:55|GeForce GTX 780:60|GeForce GTX 780 Ti:70|GeForce GTX Titan:62
GeForce GTX 950:45|GeForce GTX 960:55|GeForce GTX 970:85|GeForce GTX 980:100|GeForce GTX 980 Ti:130|GeForce GTX Titan X:132
GeForce GTX 1050:38|GeForce GTX 1050 Ti:48|GeForce GTX 1060:95|GeForce GTX 1060 3GB:90|GeForce GTX 1060 6GB:100|GeForce GTX 1070:135|GeForce GTX 1070 Ti:150|GeForce GTX 1080:165|GeForce GTX 1080 Ti:210
GeForce GTX 1630:40|GeForce GTX 1650:72|GeForce GTX 1650 Super:95|GeForce GTX 1660:110|GeForce GTX 1660 Super:125|GeForce GTX 1660 Ti:127
GeForce RTX 2060:160|GeForce RTX 2060 Super:180|GeForce RTX 2070:185|GeForce RTX 2070 Super:205|GeForce RTX 2080:220|GeForce RTX 2080 Super:230|GeForce RTX 2080 Ti:270
GeForce RTX 3050:135|GeForce RTX 3060:190|GeForce RTX 3060 Ti:240|GeForce RTX 3070:270|GeForce RTX 3070 Ti:285|GeForce RTX 3080:330|GeForce RTX 3080 Ti:360|GeForce RTX 3090:370|GeForce RTX 3090 Ti:395
GeForce RTX 4060:225|GeForce RTX 4060 Ti:265|GeForce RTX 4070:330|GeForce RTX 4070 Super:380|GeForce RTX 4070 Ti:400|GeForce RTX 4070 Ti Super:430|GeForce RTX 4080:470|GeForce RTX 4080 Super:480|GeForce RTX 4090:600
GeForce RTX 5050:200|GeForce RTX 5060:270|GeForce RTX 5060 Ti:320|GeForce RTX 5070:400|GeForce RTX 5070 Ti:480|GeForce RTX 5080:540|GeForce RTX 5090:720
Radeon HD 4850:7|Radeon HD 4870:8|Radeon HD 5670:7|Radeon HD 5750:12|Radeon HD 5770:14|Radeon HD 5850:18|Radeon HD 5870:21|Radeon HD 6670:9|Radeon HD 6770:14|Radeon HD 6850:16|Radeon HD 6870:19|Radeon HD 6950:24|Radeon HD 6970:27
Radeon HD 7750:18|Radeon HD 7770:22|Radeon HD 7790:26|Radeon HD 7850:34|Radeon HD 7870:40|Radeon HD 7950:48|Radeon HD 7970:55
Radeon R7 250:12|Radeon R7 260:20|Radeon R7 260X:26|Radeon R7 265:32|Radeon R7 360:24|Radeon R7 370:36|Radeon R9 270:38|Radeon R9 270X:42|Radeon R9 280:48|Radeon R9 280X:55|Radeon R9 285:50|Radeon R9 290:75|Radeon R9 290X:80
Radeon R9 380:55|Radeon R9 380X:60|Radeon R9 390:80|Radeon R9 390X:85|Radeon R9 Fury:95|Radeon R9 Fury X:105
Radeon RX 460:30|Radeon RX 470:80|Radeon RX 480:90|Radeon RX 550:22|Radeon RX 560:32|Radeon RX 570:85|Radeon RX 580:95|Radeon RX 590:100|Radeon RX Vega 56:140|Radeon RX Vega 64:155|Radeon VII:190
Radeon RX 5500 XT:105|Radeon RX 5600 XT:150|Radeon RX 5700:175|Radeon RX 5700 XT:195
Radeon RX 6400:55|Radeon RX 6500 XT:75|Radeon RX 6600:180|Radeon RX 6600 XT:205|Radeon RX 6650 XT:215|Radeon RX 6700:230|Radeon RX 6700 XT:260|Radeon RX 6750 XT:275|Radeon RX 6800:320|Radeon RX 6800 XT:360|Radeon RX 6900 XT:385|Radeon RX 6950 XT:400
Radeon RX 7600:215|Radeon RX 7600 XT:225|Radeon RX 7700 XT:300|Radeon RX 7800 XT:370|Radeon RX 7900 GRE:400|Radeon RX 7900 XT:440|Radeon RX 7900 XTX:500
Radeon RX 9060 XT:290|Radeon RX 9070:430|Radeon RX 9070 XT:480
Intel Arc A310:45|Intel Arc A380:70|Intel Arc A580:170|Intel Arc A750:180|Intel Arc A770:195|Intel Arc B570:205|Intel Arc B580:230
"""
CPUS = """
Intel Core 2 Duo E6600:10|Intel Core 2 Duo E6750:12|Intel Core 2 Duo E8400:14|Intel Core 2 Quad Q6600:18|Intel Core 2 Quad Q9550:24|Intel Pentium G4560:45|Intel Pentium G3258:30
Intel Core i3-530:14|Intel Core i5-750:30|Intel Core i7-920:34|Intel Core i7-950:36
Intel Core i3-2100:26|Intel Core i3-2120:27|Intel Core i5-2300:34|Intel Core i5-2400:36|Intel Core i5-2500:40|Intel Core i5-2500K:42|Intel Core i7-2600:46|Intel Core i7-2600K:48
Intel Core i3-3220:30|Intel Core i3-3240:35|Intel Core i5-3330:42|Intel Core i5-3470:50|Intel Core i5-3570:51|Intel Core i5-3570K:52|Intel Core i7-3770:58|Intel Core i7-3770K:60|Intel Core i7-3820:55|Intel Core i7-3930K:62
Intel Core i3-4130:36|Intel Core i3-4160:38|Intel Core i3-4170:39|Intel Core i5-4430:52|Intel Core i5-4440:53|Intel Core i5-4460:55|Intel Core i5-4570:56|Intel Core i5-4590:58|Intel Core i5-4670:59|Intel Core i5-4670K:60|Intel Core i5-4690:62|Intel Core i5-4690K:64|Intel Core i7-4770:70|Intel Core i7-4770K:72|Intel Core i7-4790:74|Intel Core i7-4790K:78|Intel Core i7-5820K:76
Intel Core i3-6100:55|Intel Core i5-6400:62|Intel Core i5-6500:68|Intel Core i5-6600:72|Intel Core i5-6600K:75|Intel Core i7-6700:80|Intel Core i7-6700K:85|Intel Core i7-6800K:84
Intel Core i3-7100:58|Intel Core i5-7400:72|Intel Core i5-7500:76|Intel Core i5-7600:80|Intel Core i5-7600K:82|Intel Core i7-7700:86|Intel Core i7-7700K:92|Intel Core i7-7800X:90
Intel Core i3-8100:72|Intel Core i3-8350K:80|Intel Core i5-8400:100|Intel Core i5-8500:104|Intel Core i5-8600:108|Intel Core i5-8600K:110|Intel Core i7-8700:118|Intel Core i7-8700K:125
Intel Core i3-9100:76|Intel Core i3-9100F:76|Intel Core i5-9400:103|Intel Core i5-9400F:103|Intel Core i5-9600K:115|Intel Core i7-9700:130|Intel Core i7-9700K:135|Intel Core i9-9900K:145
Intel Core i3-10100:88|Intel Core i3-10100F:88|Intel Core i5-10400:115|Intel Core i5-10400F:115|Intel Core i5-10600K:128|Intel Core i7-10700:140|Intel Core i7-10700K:145|Intel Core i9-10900K:155
Intel Core i5-11400:130|Intel Core i5-11400F:130|Intel Core i5-11600K:142|Intel Core i7-11700:150|Intel Core i7-11700K:155|Intel Core i9-11900K:160
Intel Core i3-12100:135|Intel Core i3-12100F:135|Intel Core i5-12400:150|Intel Core i5-12400F:150|Intel Core i5-12600K:175|Intel Core i7-12700:185|Intel Core i7-12700K:192|Intel Core i9-12900K:205
Intel Core i5-13400:160|Intel Core i5-13400F:160|Intel Core i5-13600K:200|Intel Core i7-13700:212|Intel Core i7-13700K:220|Intel Core i9-13900K:240
Intel Core i5-14400:165|Intel Core i5-14400F:165|Intel Core i5-14600K:210|Intel Core i7-14700:222|Intel Core i7-14700K:230|Intel Core i9-14900K:245
Intel Core Ultra 5 245K:205|Intel Core Ultra 7 265K:225|Intel Core Ultra 9 285K:235
AMD Athlon 64 X2 6000+:9|AMD Athlon II X2 250:12|AMD Athlon II X4 620:18|AMD Athlon II X4 640:20|AMD Athlon X4 860K:30|AMD Phenom II X2 550:14|AMD Phenom II X4 940:22|AMD Phenom II X4 955:23|AMD Phenom II X4 965:24|AMD Phenom II X6 1090T:28|AMD Phenom II X6 1100T:30
AMD FX-4100:24|AMD FX-4300:30|AMD FX-4350:31|AMD FX-6100:32|AMD FX-6300:38|AMD FX-6350:40|AMD FX-8120:40|AMD FX-8150:42|AMD FX-8300:45|AMD FX-8320:46|AMD FX-8350:50|AMD FX-8370:52|AMD FX-9370:55|AMD FX-9590:58
AMD A8-5600K:24|AMD A8-6600K:25|AMD A8-7600:26|AMD A10-5800K:26|AMD A10-6800K:28|AMD A10-7850K:30|AMD A10-7870K:31
AMD Ryzen 3 1200:50|AMD Ryzen 3 1300X:55|AMD Ryzen 3 2200G:55|AMD Ryzen 3 3100:80|AMD Ryzen 3 3200G:60|AMD Ryzen 3 3300X:95|AMD Ryzen 3 4100:85
AMD Ryzen 5 1400:58|AMD Ryzen 5 1500X:65|AMD Ryzen 5 1600:72|AMD Ryzen 5 1600X:75|AMD Ryzen 5 2400G:62|AMD Ryzen 5 2500X:80|AMD Ryzen 5 2600:82|AMD Ryzen 5 2600X:86|AMD Ryzen 5 3400G:72|AMD Ryzen 5 3500:95|AMD Ryzen 5 3500X:96|AMD Ryzen 5 3600:105|AMD Ryzen 5 3600X:108|AMD Ryzen 5 4500:110|AMD Ryzen 5 4600G:115|AMD Ryzen 5 5500:120|AMD Ryzen 5 5600:140|AMD Ryzen 5 5600G:128|AMD Ryzen 5 5600X:145|AMD Ryzen 5 7500F:175|AMD Ryzen 5 7600:180|AMD Ryzen 5 7600X:185|AMD Ryzen 5 9600X:200
AMD Ryzen 7 1700:75|AMD Ryzen 7 1700X:78|AMD Ryzen 7 1800X:80|AMD Ryzen 7 2700:86|AMD Ryzen 7 2700X:90|AMD Ryzen 7 3700X:112|AMD Ryzen 7 3800X:115|AMD Ryzen 7 5700G:135|AMD Ryzen 7 5700X:145|AMD Ryzen 7 5800X:150|AMD Ryzen 7 5700X3D:170|AMD Ryzen 7 5800X3D:180|AMD Ryzen 7 7700:190|AMD Ryzen 7 7700X:195|AMD Ryzen 7 7800X3D:230|AMD Ryzen 7 9700X:210|AMD Ryzen 7 9800X3D:260
AMD Ryzen 9 3900X:118|AMD Ryzen 9 3950X:120|AMD Ryzen 9 5900X:155|AMD Ryzen 9 5950X:158|AMD Ryzen 9 7900X:205|AMD Ryzen 9 7950X:215|AMD Ryzen 9 7950X3D:235|AMD Ryzen 9 9950X:225
"""
def parse(t): return [(a.strip(), int(b)) for line in t.strip().split('\n') for a,b in (x.rsplit(':',1) for x in line.split('|'))]
gpus, cpus = parse(GPUS), parse(CPUS)

# Older parts often named in requirements
gpus += [(n, s) for n, s in [("GeForce 7800 GT", 2), ("GeForce 8600 GT", 3), ("GeForce 9600 GT", 5), ("GeForce 9800 GTX", 8), ("GeForce GTS 250", 8),
  ("Radeon HD 2600", 2), ("Radeon HD 3600", 2), ("Radeon HD 3870", 5), ("Radeon HD 4670", 4), ("Intel HD Graphics 4400", 6), ("Intel HD Graphics 5000", 7), ("Intel HD Graphics 630", 11),
  ("GeForce GTX 600 series (any)", 20), ("GeForce GTX 700 series (any)", 26), ("GeForce GTX 900 series (any)", 42), ("Radeon HD 7000 series (any)", 18), ("Radeon HD 6000 series (any)", 9)]]
# General families, used only when a requirement names no exact model (scored like the oldest chip in the family)
cpus += [(n, s) for n, s in [("Intel Core i3 (any)", 26), ("Intel Core i5 (any)", 36), ("Intel Core i7 (any)", 46), ("Intel Core 2 Duo (any)", 10), ("Intel Core 2 Quad (any)", 18),
  ("AMD Ryzen 3 (any)", 50), ("AMD Ryzen 5 (any)", 58), ("AMD Ryzen 7 (any)", 75), ("AMD Athlon 64 X2 (any)", 9), ("AMD Phenom II (any)", 20), ("AMD FX (any)", 24),
  ("Dual-core processor (any)", 10), ("Quad-core processor (any)", 18)]]
cpus += [("Intel Core i3-13100", 140), ("Intel Core i3-13100F", 140), ("Intel Core i3-14100", 145), ("Intel Core i5-12500", 158), ("Intel Core i5-13500", 185), ("Intel Core i3-6300", 58), ("AMD Phenom II X4 945", 23), ("AMD Ryzen 5 8600G", 170), ("AMD Ryzen 5 3600XT", 110), ("AMD Ryzen 7 3700", 110)]
